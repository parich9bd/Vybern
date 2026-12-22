import { DiscountRedemptionStatus } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { requireAdminPermission } from '../admin/admin.guard.js';
import { requireCsrf, requireAuthenticatedUser } from '../auth/auth.guard.js';
import { AuditService } from '../admin/audit.service.js';
import { AppError } from '../../lib/errors.js';
import { roundDiscountDownToWholeToman } from '../../lib/money.js';
import { discountParams, discountSchema, discountUpdate, validateDiscount } from './discount.schemas.js';

export async function discountRoutes(app: FastifyInstance) {
  const audit = new AuditService(app.prisma);
  app.post('/admin/discounts', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, req, 'SETTINGS_MANAGE'); requireCsrf(auth, csrfTokenHash, req);
    const input = discountSchema.parse(req.body); const discount = await app.prisma.discount.create({ data: { ...input, isActive: input.isActive ?? true } });
    await audit.record(user.id, 'DISCOUNT_CREATED', 'Discount', req, discount.id); return reply.status(201).send({ data: discount });
  });
  app.get('/admin/discounts', async (req) => { await requireAdminPermission(app, req, 'SETTINGS_MANAGE'); return { data: await app.prisma.discount.findMany({ orderBy: { createdAt: 'desc' } }) }; });
  app.patch('/admin/discounts/:discountId', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, req, 'SETTINGS_MANAGE'); requireCsrf(auth, csrfTokenHash, req);
    const id = discountParams.parse(req.params).discountId; const input = discountUpdate.parse(req.body);
    const discount = await app.prisma.discount.update({ where: { id }, data: input }).catch(() => { throw new AppError(404, 'DISCOUNT_NOT_FOUND', 'Discount not found'); });
    await audit.record(user.id, 'DISCOUNT_UPDATED', 'Discount', req, id); return { data: discount };
  });
  app.post('/discounts/validate', async (req) => {
    const { user } = await requireAuthenticatedUser(app, req); const value = validateDiscount.parse(req.body); const discount = await app.prisma.discount.findUnique({ where: { code: value.code } }); const now = new Date();
    if (!discount || !discount.isActive || (discount.startsAt && discount.startsAt > now) || (discount.expiresAt && discount.expiresAt <= now) || value.subtotalMinor < discount.minimumOrderMinor || (discount.usageLimit !== null && discount.usageCount >= discount.usageLimit)) throw new AppError(409, 'DISCOUNT_UNAVAILABLE', 'Discount is unavailable');
    const used = await app.prisma.discountRedemption.count({ where: { discountId: discount.id, userId: user.id, status: { in: [DiscountRedemptionStatus.RESERVED, DiscountRedemptionStatus.CONSUMED] } } });
    if (discount.perCustomerLimit !== null && used >= discount.perCustomerLimit) throw new AppError(409, 'DISCOUNT_LIMIT_REACHED', 'Discount limit reached');
    const amount = discount.type === 'PERCENTAGE' ? roundDiscountDownToWholeToman(Math.floor(value.subtotalMinor * discount.amount / 100)) : Math.min(discount.amount, value.subtotalMinor);
    return { data: { code: discount.code, discountMinor: amount, currency: 'IRR' } };
  });
}
