import type { z } from 'zod';
import type { adminReviewListQuerySchema, createReviewSchema, reviewListQuerySchema } from './review.schemas.js';

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;
export type AdminReviewListQuery = z.infer<typeof adminReviewListQuerySchema>;
