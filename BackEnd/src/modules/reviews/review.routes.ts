import type { FastifyInstance } from 'fastify';
import { requireAuthenticatedUser, requireCsrf } from '../auth/auth.guard.js';
import { requireAdminPermission } from '../admin/admin.guard.js';
import { AuditService } from '../admin/audit.service.js';
import { adminReviewListQuerySchema, createReviewSchema, moderateReviewSchema, reviewIdParamsSchema, reviewListQuerySchema, reviewProductParamsSchema } from './review.schemas.js';
import { ReviewService } from './review.service.js';

export async function reviewRoutes(app: FastifyInstance): Promise<void> {
  const service = new ReviewService(app.prisma);
  const audit = new AuditService(app.prisma);

  app.get('/products/:slug/reviews', { schema: { tags: ['Reviews'], summary: 'List published product reviews' } }, async (request) => {
    const { slug } = reviewProductParamsSchema.parse(request.params);
    return service.listPublished(slug, reviewListQuerySchema.parse(request.query));
  });

  app.post('/products/:slug/reviews', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } }, schema: { tags: ['Reviews'], summary: 'Submit a verified-purchase product review', security: [{ cookieAuth: [] }, { csrfToken: [] }] } }, async (request, reply) => {
    const { auth, user, csrfTokenHash } = await requireAuthenticatedUser(app, request);
    requireCsrf(auth, csrfTokenHash, request);
    const { slug } = reviewProductParamsSchema.parse(request.params);
    const result = await service.create(user.id, slug, createReviewSchema.parse(request.body));
    return reply.status(201).send(result);
  });

  app.get('/admin/reviews', { schema: { tags: ['Administration'], summary: 'List product reviews for moderation', security: [{ cookieAuth: [] }] } }, async (request) => {
    await requireAdminPermission(app, request, 'REVIEW_MANAGE');
    return service.listForAdmin(adminReviewListQuerySchema.parse(request.query));
  });

  app.patch('/admin/reviews/:reviewId', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } }, schema: { tags: ['Administration'], summary: 'Publish or reject a product review', security: [{ cookieAuth: [] }, { csrfToken: [] }] } }, async (request) => {
    const { auth, user, csrfTokenHash } = await requireAdminPermission(app, request, 'REVIEW_MANAGE');
    requireCsrf(auth, csrfTokenHash, request);
    const { reviewId } = reviewIdParamsSchema.parse(request.params);
    const input = moderateReviewSchema.parse(request.body);
    const result = await service.moderate(reviewId, user.id, input.status, input.moderationNote);
    await audit.record(user.id, `REVIEW_${input.status}`, 'Review', request, reviewId, { moderationNote: input.moderationNote ?? null });
    return result;
  });
}
