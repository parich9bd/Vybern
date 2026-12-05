import { z } from 'zod';

const ticketStatuses = z.enum(['OPEN', 'PENDING', 'RESOLVED', 'CLOSED']);
const ticketPriorities = z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']);
export const ticketReferenceParamsSchema = z.object({ reference: z.string().regex(/^VYB-SUP-[A-F0-9]{10}$/) });
export const ticketIdParamsSchema = z.object({ ticketId: z.string().min(1).max(32) });
export const ticketListQuerySchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) });
export const createTicketSchema = z.object({ subject: z.string().trim().min(3).max(180), body: z.string().trim().min(10).max(4_000), orderId: z.string().min(1).max(32).optional() }).strict();
export const customerReplySchema = z.object({ body: z.string().trim().min(1).max(4_000) }).strict();
export const adminTicketListQuerySchema = ticketListQuerySchema.extend({ status: ticketStatuses.optional(), priority: ticketPriorities.optional(), assignedStaffUserId: z.string().min(1).max(32).optional(), q: z.string().trim().min(1).max(180).optional() });
export const updateTicketSchema = z.object({ status: ticketStatuses.optional(), priority: ticketPriorities.optional(), assignedStaffUserId: z.string().min(1).max(32).nullable().optional() }).strict().refine((input) => Object.keys(input).length > 0, 'At least one field is required');
export const adminMessageSchema = z.object({ body: z.string().trim().min(1).max(4_000), isInternal: z.boolean().default(false) }).strict();
