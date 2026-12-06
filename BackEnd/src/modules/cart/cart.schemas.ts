import { z } from 'zod';
import { supportedLocales } from '../products/product.schemas.js';

const id = z.string().min(1).max(32);
const quantity = z.coerce.number().int().min(1).max(100);

export const cartQuerySchema = z.object({ locale: z.enum(supportedLocales).default('en') });
export const addCartItemSchema = z.object({ variantId: id, quantity });
export const updateCartItemSchema = z.object({ quantity });
export const cartItemParamsSchema = z.object({ itemId: id });
export const mergeCartSchema = z.object({
  guestCartId: z.string().trim().min(16).max(64).regex(/^[A-Za-z0-9_-]+$/),
  items: z.array(z.object({ variantId: id, quantity })).min(1).max(100),
}).superRefine(({ items }, context) => {
  const seen = new Set<string>();
  for (const [index, item] of items.entries()) {
    if (seen.has(item.variantId)) context.addIssue({ code: 'custom', message: 'Variant IDs must be unique', path: ['items', index, 'variantId'] });
    seen.add(item.variantId);
  }
});
