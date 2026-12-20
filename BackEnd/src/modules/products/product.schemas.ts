import { z } from 'zod';

export const supportedLocales = ['en', 'fa', 'de'] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');
const csvQuery = z.string().trim().max(500).transform((value) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]).optional();
const productIdsQuery = z.string().trim().max(500).transform((value) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]).pipe(z.array(z.string().min(1).max(32)).max(50)).optional();

export const productListQuerySchema = z.object({
  locale: z.enum(supportedLocales).default('en'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  category: z.string().trim().min(1).max(120).optional(),
  ids: productIdsQuery,
  collection: csvQuery,
  frameShape: csvQuery,
  frameMaterial: csvQuery,
  frameColour: csvQuery,
  lensColour: csvQuery,
  frameSize: csvQuery,
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  availability: z.enum(['in_stock', 'all']).optional(),
  promotion: booleanQuery.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  featured: booleanQuery.optional(),
  sort: z.enum(['recommended', 'newest', 'price_asc', 'price_desc', 'name_asc']).default('recommended'),
}).refine((value) => value.minPrice === undefined || value.maxPrice === undefined || value.minPrice <= value.maxPrice, { message: 'minPrice cannot exceed maxPrice', path: ['minPrice'] })
  .refine((value) => (value.minPrice === undefined && value.maxPrice === undefined) || Boolean(value.currency), { message: 'currency is required when filtering by price', path: ['currency'] });

export const productParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid product slug'),
});

export const categoryListQuerySchema = z.object({
  locale: z.enum(supportedLocales).default('en'),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
