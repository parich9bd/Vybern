import { z } from 'zod';

const id = z.string().min(1).max(32);
const amount = z.coerce.number().int().positive();

export const promotionParamsSchema = z.object({ promotionId: id });
const promotionFields = z.object({
  productId: id,
  variantId: id.optional(),
  type: z.enum(['PERCENTAGE', 'FIXED']),
  amount,
  startsAt: z.coerce.date().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
}).strict();

export const promotionSchema = promotionFields.superRefine((value, context) => {
  if (value.type === 'PERCENTAGE' && value.amount > 100) context.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'Percentage cannot exceed 100' });
  if (value.type === 'FIXED' && value.amount % 10 !== 0) context.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'IRR amounts must be whole toman' });
  if (value.startsAt && value.expiresAt && value.startsAt >= value.expiresAt) context.addIssue({ code: z.ZodIssueCode.custom, path: ['expiresAt'], message: 'Expiration must follow start' });
});
export const promotionUpdateSchema = promotionFields.omit({ productId: true }).partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required').superRefine((value, context) => {
  if (value.type === 'PERCENTAGE' && value.amount !== undefined && value.amount > 100) context.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'Percentage cannot exceed 100' });
  if (value.type === 'FIXED' && value.amount !== undefined && value.amount % 10 !== 0) context.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'IRR amounts must be whole toman' });
  if (value.startsAt && value.expiresAt && value.startsAt >= value.expiresAt) context.addIssue({ code: z.ZodIssueCode.custom, path: ['expiresAt'], message: 'Expiration must follow start' });
});
