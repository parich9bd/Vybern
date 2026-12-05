import { randomBytes } from 'node:crypto';
import { Prisma, PrismaClient, SupportTicketStatus, UserRole, UserStatus } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import type { AdminTicketListQuery, CreateTicketInput, TicketListQuery } from './support.types.js';

const messageSelect = { id: true, body: true, isInternal: true, createdAt: true, author: { select: { id: true, firstName: true, lastName: true, role: true } } } satisfies Prisma.SupportTicketMessageSelect;
const customerTicketInclude = { order: { select: { id: true } }, messages: { where: { isInternal: false }, orderBy: { createdAt: 'asc' as const }, select: messageSelect } } satisfies Prisma.SupportTicketInclude;
function reference() { return `VYB-SUP-${randomBytes(5).toString('hex').toUpperCase()}`; }
function serialiseMessage(message: Prisma.SupportTicketMessageGetPayload<{ select: typeof messageSelect }>) { return { ...message, createdAt: message.createdAt.toISOString(), author: { id: message.author.id, name: [message.author.firstName, message.author.lastName].filter(Boolean).join(' ') || null, role: message.author.role } }; }
function serialiseCustomerTicket(ticket: Prisma.SupportTicketGetPayload<{ include: typeof customerTicketInclude }>) { return { id: ticket.id, reference: ticket.reference, subject: ticket.subject, status: ticket.status, priority: ticket.priority, orderId: ticket.order?.id ?? null, createdAt: ticket.createdAt.toISOString(), updatedAt: ticket.updatedAt.toISOString(), messages: ticket.messages.map(serialiseMessage) }; }

export class SupportService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(customerUserId: string, input: CreateTicketInput) {
    if (input.orderId) {
      const order = await this.prisma.order.findFirst({ where: { id: input.orderId, userId: customerUserId }, select: { id: true } });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const ticket = await this.prisma.supportTicket.create({ data: { reference: reference(), customerUserId, orderId: input.orderId, subject: input.subject, messages: { create: { authorUserId: customerUserId, body: input.body } } }, include: customerTicketInclude });
        return { data: serialiseCustomerTicket(ticket) };
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      }
    }
    throw new AppError(503, 'TICKET_REFERENCE_UNAVAILABLE', 'Please try again');
  }

  async listForCustomer(customerUserId: string, query: TicketListQuery) {
    const where = { customerUserId };
    const [tickets, total] = await this.prisma.$transaction([
      this.prisma.supportTicket.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit, include: { order: { select: { id: true } } } }),
      this.prisma.supportTicket.count({ where }),
    ]);
    return { data: tickets.map((ticket) => ({ id: ticket.id, reference: ticket.reference, subject: ticket.subject, status: ticket.status, priority: ticket.priority, orderId: ticket.order?.id ?? null, createdAt: ticket.createdAt.toISOString(), updatedAt: ticket.updatedAt.toISOString() })), meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
  }

  async getForCustomer(customerUserId: string, reference: string) {
    const ticket = await this.prisma.supportTicket.findFirst({ where: { reference, customerUserId }, include: customerTicketInclude });
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
    return { data: serialiseCustomerTicket(ticket) };
  }

  async replyAsCustomer(customerUserId: string, reference: string, body: string) {
    const ticket = await this.prisma.supportTicket.findFirst({ where: { reference, customerUserId }, select: { id: true, status: true } });
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
    if (ticket.status === SupportTicketStatus.CLOSED) throw new AppError(409, 'TICKET_CLOSED', 'Closed tickets cannot receive replies');
    const message = await this.prisma.$transaction(async (tx) => {
      await tx.supportTicket.update({ where: { id: ticket.id }, data: { status: ticket.status === SupportTicketStatus.OPEN ? undefined : SupportTicketStatus.OPEN } });
      return tx.supportTicketMessage.create({ data: { ticketId: ticket.id, authorUserId: customerUserId, body }, select: messageSelect });
    });
    return { data: serialiseMessage(message) };
  }

  async listForAdmin(query: AdminTicketListQuery) {
    const where: Prisma.SupportTicketWhereInput = { ...(query.status ? { status: query.status } : {}), ...(query.priority ? { priority: query.priority } : {}), ...(query.assignedStaffUserId ? { assignedStaffUserId: query.assignedStaffUserId } : {}), ...(query.q ? { OR: [{ reference: { contains: query.q, mode: 'insensitive' } }, { subject: { contains: query.q, mode: 'insensitive' } }, { customer: { phone: { contains: query.q, mode: 'insensitive' } } }] } : {}) };
    const [tickets, total] = await this.prisma.$transaction([
      this.prisma.supportTicket.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit, include: { customer: { select: { id: true, phone: true, firstName: true, lastName: true } }, assignedStaff: { select: { id: true, firstName: true, lastName: true, role: true } }, order: { select: { id: true } }, _count: { select: { messages: true } } } }),
      this.prisma.supportTicket.count({ where }),
    ]);
    return { data: tickets.map((ticket) => ({ ...ticket, createdAt: ticket.createdAt.toISOString(), updatedAt: ticket.updatedAt.toISOString(), messageCount: ticket._count.messages })), meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
  }

  async getForAdmin(ticketId: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId }, include: { customer: { select: { id: true, phone: true, firstName: true, lastName: true } }, assignedStaff: { select: { id: true, firstName: true, lastName: true, role: true } }, order: { select: { id: true } }, messages: { orderBy: { createdAt: 'asc' }, select: messageSelect } } });
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
    return { data: { ...ticket, createdAt: ticket.createdAt.toISOString(), updatedAt: ticket.updatedAt.toISOString(), messages: ticket.messages.map(serialiseMessage) } };
  }

  async updateForAdmin(ticketId: string, input: { status?: SupportTicketStatus; priority?: Prisma.EnumSupportTicketPriorityFieldUpdateOperationsInput['set']; assignedStaffUserId?: string | null }) {
    if (input.assignedStaffUserId) {
      const assignee = await this.prisma.user.findFirst({ where: { id: input.assignedStaffUserId, status: UserStatus.ACTIVE, role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.SUPPORT] } }, select: { id: true } });
      if (!assignee) throw new AppError(400, 'SUPPORT_ASSIGNEE_INVALID', 'Assignee must be an active staff member');
    }
    try { const ticket = await this.prisma.supportTicket.update({ where: { id: ticketId }, data: input }); return { data: { id: ticket.id, status: ticket.status, priority: ticket.priority, assignedStaffUserId: ticket.assignedStaffUserId, updatedAt: ticket.updatedAt.toISOString() } }; }
    catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found'); throw error; }
  }

  async addAdminMessage(ticketId: string, authorUserId: string, body: string, isInternal: boolean) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, status: true } });
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
    const message = await this.prisma.$transaction(async (tx) => {
      if (!isInternal && ticket.status === SupportTicketStatus.CLOSED) throw new AppError(409, 'TICKET_CLOSED', 'Closed tickets cannot receive replies');
      if (!isInternal && ticket.status !== SupportTicketStatus.OPEN) await tx.supportTicket.update({ where: { id: ticketId }, data: { status: SupportTicketStatus.PENDING } });
      return tx.supportTicketMessage.create({ data: { ticketId, authorUserId, body, isInternal }, select: messageSelect });
    });
    return { data: serialiseMessage(message) };
  }

  async staff() { return { data: await this.prisma.user.findMany({ where: { status: UserStatus.ACTIVE, role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.SUPPORT] } }, select: { id: true, firstName: true, lastName: true, role: true }, orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }] }) }; }
}
