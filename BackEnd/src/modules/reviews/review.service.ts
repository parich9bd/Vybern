import { OrderStatus, Prisma, PrismaClient, ProductStatus, ReviewStatus } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import type { AdminReviewListQuery, CreateReviewInput, ReviewListQuery } from './review.types.js';

const reviewSelect = {
  id: true, rating: true, title: true, body: true, verifiedPurchase: true, createdAt: true,
  author: { select: { firstName: true, lastName: true } },
} satisfies Prisma.ReviewSelect;

function authorName(author: { firstName: string | null; lastName: string | null }) {
  const firstName = author.firstName?.trim();
  const lastInitial = author.lastName?.trim().slice(0, 1);
  return firstName ? `${firstName}${lastInitial ? ` ${lastInitial}.` : ''}` : 'Verified customer';
}

export class ReviewService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPublished(slug: string, query: ReviewListQuery) {
    const product = await this.prisma.product.findFirst({ where: { slug, status: ProductStatus.ACTIVE }, select: { id: true } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    const where = { productId: product.id, status: ReviewStatus.PUBLISHED };
    const [reviews, total, aggregate] = await this.prisma.$transaction([
      this.prisma.review.findMany({ where, select: reviewSelect, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
      this.prisma.review.count({ where }),
      this.prisma.review.aggregate({ where, _avg: { rating: true } }),
    ]);
    return {
      data: reviews.map((review) => ({ id: review.id, rating: review.rating, title: review.title, body: review.body, verifiedPurchase: review.verifiedPurchase, authorName: authorName(review.author), createdAt: review.createdAt.toISOString() })),
      meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit), averageRating: aggregate._avg.rating ?? null },
    };
  }

  async create(userId: string, slug: string, input: CreateReviewInput) {
    const product = await this.prisma.product.findFirst({ where: { slug, status: ProductStatus.ACTIVE }, select: { id: true } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    const qualifyingOrder = await this.prisma.order.findFirst({
      where: { userId, status: { in: [OrderStatus.PAID, OrderStatus.FULFILLED] }, items: { some: { productId: product.id } } },
      select: { id: true }, orderBy: { createdAt: 'desc' },
    });
    if (!qualifyingOrder) throw new AppError(403, 'REVIEW_PURCHASE_REQUIRED', 'Only customers with a verified purchase can review this product');
    try {
      const review = await this.prisma.review.create({ data: { productId: product.id, authorUserId: userId, rating: input.rating, title: input.title || null, body: input.body, verifiedPurchase: true, verifiedOrderId: qualifyingOrder.id } });
      return { data: { id: review.id, status: review.status, verifiedPurchase: review.verifiedPurchase, createdAt: review.createdAt.toISOString() } };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED', 'You have already reviewed this product');
      throw error;
    }
  }

  async listForAdmin(query: AdminReviewListQuery) {
    const where: Prisma.ReviewWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.q ? { OR: [{ body: { contains: query.q, mode: 'insensitive' } }, { title: { contains: query.q, mode: 'insensitive' } }, { product: { slug: { contains: query.q, mode: 'insensitive' } } }, { author: { phone: { contains: query.q, mode: 'insensitive' } } }] } : {}),
    };
    const [reviews, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit, include: { product: { select: { id: true, slug: true, translations: { where: { locale: 'en' }, select: { name: true } } } }, author: { select: { id: true, phone: true, firstName: true, lastName: true } }, moderatedBy: { select: { id: true, firstName: true, lastName: true } } } }),
      this.prisma.review.count({ where }),
    ]);
    return { data: reviews.map((review) => ({ ...review, createdAt: review.createdAt.toISOString(), updatedAt: review.updatedAt.toISOString(), moderatedAt: review.moderatedAt?.toISOString() ?? null })), meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
  }

  async moderate(reviewId: string, moderatorUserId: string, status: Extract<ReviewStatus, 'PUBLISHED' | 'REJECTED'>, moderationNote?: string) {
    try {
      const review = await this.prisma.review.update({ where: { id: reviewId }, data: { status, moderationNote: moderationNote ?? null, moderatedByUserId: moderatorUserId, moderatedAt: new Date() } });
      return { data: { id: review.id, status: review.status, moderationNote: review.moderationNote, moderatedAt: review.moderatedAt?.toISOString() ?? null } };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') throw new AppError(404, 'REVIEW_NOT_FOUND', 'Review not found');
      throw error;
    }
  }
}
