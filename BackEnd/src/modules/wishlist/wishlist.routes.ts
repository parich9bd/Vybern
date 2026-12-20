import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { requireAuthenticatedUser, requireCsrf } from '../auth/auth.guard.js';
import { categoryListQuerySchema } from '../products/product.schemas.js';
import { ProductService } from '../products/product.service.js';

const productParams = z.object({ productId: z.string().min(1).max(32) });

export async function wishlistRoutes(app: FastifyInstance): Promise<void> {
  app.get('/wishlist', { schema: { tags: ['Wishlist'], summary: 'List the authenticated customer wishlist', security: [{ cookieAuth: [] }] } }, async (request) => {
    const { user } = await requireAuthenticatedUser(app, request);
    const { locale } = categoryListQuerySchema.parse(request.query);
    const wishlist = await new ProductService(app.prisma).wishlist(user.id, locale);
    return { data: wishlist.ids, products: wishlist.products };
  });

  app.put('/wishlist/items/:productId', { schema: { tags: ['Wishlist'], summary: 'Save a product to the authenticated customer wishlist', security: [{ cookieAuth: [] }, { csrfToken: [] }] } }, async (request) => {
    const { auth, user, csrfTokenHash } = await requireAuthenticatedUser(app, request);
    requireCsrf(auth, csrfTokenHash, request);
    const { productId } = productParams.parse(request.params);
    const product = await app.prisma.product.findFirst({ where: { id: productId, status: 'ACTIVE' }, select: { id: true } });
    if (!product) throw new AppError(404, 'PRODUCT_UNAVAILABLE', 'Product is unavailable');
    await app.prisma.wishlistItem.upsert({ where: { userId_productId: { userId: user.id, productId } }, update: {}, create: { userId: user.id, productId } });
    return { data: { productId } };
  });

  app.delete('/wishlist/items/:productId', { schema: { tags: ['Wishlist'], summary: 'Remove a product from the authenticated customer wishlist', security: [{ cookieAuth: [] }, { csrfToken: [] }] } }, async (request) => {
    const { auth, user, csrfTokenHash } = await requireAuthenticatedUser(app, request);
    requireCsrf(auth, csrfTokenHash, request);
    const { productId } = productParams.parse(request.params);
    await app.prisma.wishlistItem.deleteMany({ where: { userId: user.id, productId } });
    return { data: { productId } };
  });
}
