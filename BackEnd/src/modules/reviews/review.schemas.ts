import { z } from 'zod';

export const reviewProductParamsSchema = z.object({ slug: z.string().min(1).max(160) });
export const reviewIdParamsSchema = z.object({ reviewId: z.string().min(1).max(32) });
export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(160).optional(),
  body: z.string().trim().min(20).max(2_000),
}).strict();
export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export const adminReviewListQuerySchema = reviewListQuerySchema.extend({
  status: z.enum(['PENDING', 'PUBLISHED', 'REJECTED']).optional(),
  q: z.string().trim().min(1).max(160).optional(),
});
export const moderateReviewSchema = z.object({
  status: z.enum(['PUBLISHED', 'REJECTED']),
  moderationNote: z.string().trim().min(3).max(500).optional(),
}).strict();
