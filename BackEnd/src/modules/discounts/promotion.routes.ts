import type { FastifyInstance } from 'fastify';
import { AuditService } from '../admin/audit.service.js';
import { requireAdminPermission } from '../admin/admin.guard.js';
import { requireCsrf } from '../auth/auth.guard.js';
import { PromotionService } from './promotion.service.js';
import { promotionParamsSchema, promotionSchema, promotionUpdateSchema } from './promotion.schemas.js';

export async function promotionRoutes(app: FastifyInstance) {
  const promotions = new PromotionService(app.prisma);
  const audit = new AuditService(app.prisma);
  app.get('/admin/promotions', async (request) => {
    await requireAdminPermission(app, request, 'PRODUCT_MANAGE');
    return { data: await promotions.list() };
  });
  app.post('/admin/promotions', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, request, 'PRODUCT_MANAGE');
    requireCsrf(auth, csrfTokenHash, request);
    const promotion = await promotions.create(promotionSchema.parse(request.body));
    await audit.record(user.id, 'PROMOTION_CREATED', 'ProductPromotion', request, promotion.id);
    return reply.status(201).send({ data: promotion });
  });
  app.patch('/admin/promotions/:promotionId', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, request, 'PRODUCT_MANAGE');
    requireCsrf(auth, csrfTokenHash, request);
    const id = promotionParamsSchema.parse(request.params).promotionId;
    const promotion = await promotions.update(id, promotionUpdateSchema.parse(request.body));
    await audit.record(user.id, 'PROMOTION_UPDATED', 'ProductPromotion', request, id);
    return { data: promotion };
  });
  app.delete('/admin/promotions/:promotionId', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, request, 'PRODUCT_MANAGE');
    requireCsrf(auth, csrfTokenHash, request);
    const id = promotionParamsSchema.parse(request.params).promotionId;
    await promotions.remove(id);
    await audit.record(user.id, 'PROMOTION_DELETED', 'ProductPromotion', request, id);
    return reply.status(204).send();
  });
}
