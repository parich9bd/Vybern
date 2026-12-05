import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { requireAdminPermission } from './admin.guard.js';
import { AuditService } from './audit.service.js';

const reportNames = ['orders', 'payments', 'inventory', 'customers', 'support', 'reviews', 'newsletter'] as const;
const query = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(500).default(100), q: z.string().trim().max(120).optional() });
const exportQuery = query.extend({ report: z.enum(reportNames) });

export function escapeCsv(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}

function range(input: z.infer<typeof query>) {
  const to = input.to ?? new Date(); const from = input.from ?? new Date(to.getTime() - 30 * 86_400_000);
  if (from > to) throw new AppError(400, 'VALIDATION_ERROR', '`from` must be before `to`');
  return { from, to, createdAt: { gte: from, lte: to } };
}
function csv(header: string[], rows: unknown[][]): string { return `${header.map(escapeCsv).join(',')}\n${rows.map((row) => row.map(escapeCsv).join(',')).join('\n')}\n`; }

export async function reportsAdminRoutes(app: FastifyInstance): Promise<void> {
  const audit = new AuditService(app.prisma);
  app.get('/admin/reports/summary', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (request) => {
    await requireAdminPermission(app, request, 'DASHBOARD_READ');
    const current = range(query.parse(request.query)); const previousFrom = new Date(current.from.getTime() - (current.to.getTime() - current.from.getTime()));
    const paidOrders = { createdAt: current.createdAt, payment: { status: 'SUCCEEDED' as const } };
    const [orders, previousOrders, paidRevenue, fulfilment, products, categories, payments, inventory, customers, support, reviews, newsletter] = await Promise.all([
      app.prisma.order.count({ where: { createdAt: current.createdAt } }), app.prisma.order.count({ where: { createdAt: { gte: previousFrom, lt: current.from } } }), app.prisma.order.aggregate({ where: paidOrders, _sum: { totalMinor: true } }),
      app.prisma.order.groupBy({ by: ['fulfillmentStatus'], where: { createdAt: current.createdAt }, _count: { _all: true }, orderBy: { fulfillmentStatus: 'asc' } }),
      app.prisma.orderItem.groupBy({ by: ['productName'], where: { order: paidOrders }, _sum: { quantity: true, lineTotalMinor: true }, orderBy: [{ _sum: { lineTotalMinor: 'desc' } }, { productName: 'asc' }], take: 10 }),
      app.prisma.orderItem.groupBy({ by: ['productSlug'], where: { order: paidOrders }, _sum: { lineTotalMinor: true }, orderBy: [{ _sum: { lineTotalMinor: 'desc' } }, { productSlug: 'asc' }], take: 10 }),
      app.prisma.payment.groupBy({ by: ['provider', 'status'], where: { createdAt: current.createdAt }, _count: { _all: true }, _sum: { amountMinor: true }, orderBy: [{ provider: 'asc' }, { status: 'asc' }] }),
      app.prisma.inventoryMovement.groupBy({ by: ['type'], where: { createdAt: current.createdAt }, _count: { _all: true }, _sum: { quantityDelta: true }, orderBy: { type: 'asc' } }),
      app.prisma.user.count({ where: { role: 'CUSTOMER', createdAt: current.createdAt } }), app.prisma.supportTicket.groupBy({ by: ['status'], where: { createdAt: current.createdAt }, _count: { _all: true }, orderBy: { status: 'asc' } }),
      app.prisma.review.groupBy({ by: ['status'], where: { createdAt: current.createdAt }, _count: { _all: true }, _avg: { rating: true }, orderBy: { status: 'asc' } }), app.prisma.newsletterSubscriber.groupBy({ by: ['status'], where: { createdAt: current.createdAt }, _count: { _all: true }, orderBy: { status: 'asc' } }),
    ]);
    return { data: { range: { from: current.from.toISOString(), to: current.to.toISOString() }, kpis: { orders, previousOrders, paidRevenueMinor: paidRevenue._sum.totalMinor ?? 0, averageOrderValueMinor: orders ? Math.round((paidRevenue._sum.totalMinor ?? 0) / orders) : 0, customers }, fulfilment: fulfilment.map((x) => ({ status: x.fulfillmentStatus, count: x._count._all })), products: products.map((x) => ({ name: x.productName, quantity: x._sum.quantity ?? 0, amountMinor: x._sum.lineTotalMinor ?? 0 })), categories: categories.map((x) => ({ name: x.productSlug, amountMinor: x._sum.lineTotalMinor ?? 0 })), payments: payments.map((x) => ({ provider: x.provider, status: x.status, count: x._count._all, amountMinor: x._sum.amountMinor ?? 0 })), inventory: inventory.map((x) => ({ type: x.type, count: x._count._all, quantityDelta: x._sum.quantityDelta ?? 0 })), support: support.map((x) => ({ status: x.status, count: x._count._all })), reviews: reviews.map((x) => ({ status: x.status, count: x._count._all, averageRating: x._avg.rating ?? 0 })), newsletter: newsletter.map((x) => ({ status: x.status, count: x._count._all })) } };
  });
  app.get('/admin/reports/export', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { user } = await requireAdminPermission(app, request, 'DASHBOARD_READ'); const input = exportQuery.parse(request.query); const current = range(input); const paging = { take: input.limit, skip: (input.page - 1) * input.limit }; let header: string[]; let rows: unknown[][];
    if (input.report === 'orders') { const data = await app.prisma.order.findMany({ where: { createdAt: current.createdAt, ...(input.q ? { id: { contains: input.q } } : {}) }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, status: true, fulfillmentStatus: true, currency: true, totalMinor: true, createdAt: true } }); header = ['id', 'status', 'fulfillment_status', 'currency', 'total_minor', 'created_at']; rows = data.map((x) => [x.id, x.status, x.fulfillmentStatus, x.currency, x.totalMinor, x.createdAt.toISOString()]);
    } else if (input.report === 'payments') { const data = await app.prisma.payment.findMany({ where: { createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, provider: true, status: true, currency: true, amountMinor: true, createdAt: true } }); header = ['id', 'provider', 'status', 'currency', 'amount_minor', 'created_at']; rows = data.map((x) => [x.id, x.provider, x.status, x.currency, x.amountMinor, x.createdAt.toISOString()]);
    } else if (input.report === 'inventory') { const data = await app.prisma.inventoryMovement.findMany({ where: { createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, type: true, quantityDelta: true, stockBefore: true, stockAfter: true, reason: true, createdAt: true } }); header = ['id', 'type', 'quantity_delta', 'stock_before', 'stock_after', 'reason', 'created_at']; rows = data.map((x) => [x.id, x.type, x.quantityDelta, x.stockBefore, x.stockAfter, x.reason, x.createdAt.toISOString()]);
    } else if (input.report === 'customers') { const data = await app.prisma.user.findMany({ where: { role: 'CUSTOMER', createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, firstName: true, lastName: true, phone: true, status: true, createdAt: true } }); header = ['id', 'first_name', 'last_name', 'phone', 'status', 'created_at']; rows = data.map((x) => [x.id, x.firstName, x.lastName, x.phone, x.status, x.createdAt.toISOString()]);
    } else if (input.report === 'support') { const data = await app.prisma.supportTicket.findMany({ where: { createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { reference: true, status: true, priority: true, subject: true, createdAt: true } }); header = ['reference', 'status', 'priority', 'subject', 'created_at']; rows = data.map((x) => [x.reference, x.status, x.priority, x.subject, x.createdAt.toISOString()]);
    } else if (input.report === 'reviews') { const data = await app.prisma.review.findMany({ where: { createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, rating: true, status: true, verifiedPurchase: true, createdAt: true } }); header = ['id', 'rating', 'status', 'verified_purchase', 'created_at']; rows = data.map((x) => [x.id, x.rating, x.status, x.verifiedPurchase, x.createdAt.toISOString()]);
    } else { const data = await app.prisma.newsletterSubscriber.findMany({ where: { createdAt: current.createdAt }, ...paging, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { email: true, locale: true, status: true, consentedAt: true, createdAt: true } }); header = ['email', 'locale', 'status', 'consented_at', 'created_at']; rows = data.map((x) => [x.email, x.locale, x.status, x.consentedAt.toISOString(), x.createdAt.toISOString()]); }
    await audit.record(user.id, 'REPORT_CSV_EXPORTED', 'Report', request, undefined, { report: input.report, from: current.from.toISOString(), to: current.to.toISOString() }); reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="vybern-${input.report}-report.csv"`); return csv(header, rows);
  });
}
