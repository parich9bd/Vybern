import 'dotenv/config';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OrderStatus, PrismaClient, ProductStatus, UserRole } from '@prisma/client';
import type { Environment } from '../../config/env.js';
import type { KeyValueStore } from '../../lib/redis.js';
import { buildApp } from '../../app.js';
import type { SmsProvider } from '../auth/sms.provider.js';

const database = new PrismaClient();
const appDatabase = new PrismaClient();
const suffix = String(Date.now());
const environment: Environment = { NODE_ENV: 'test', PORT: 3001, HOST: '127.0.0.1', DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused', CORS_ORIGIN: 'http://localhost:3000', LOG_LEVEL: 'fatal', REDIS_URL: 'redis://localhost:6379', AUTH_SECRET: 'a-very-long-test-secret-that-is-at-least-32-characters', AUTH_COOKIE_NAME: 'vybern_session', AUTH_COOKIE_SECURE: false, AUTH_COOKIE_SAME_SITE: 'lax', AUTH_SESSION_TTL_DAYS: 7, OTP_TTL_SECONDS: 300, OTP_RESEND_COOLDOWN_SECONDS: 60, OTP_MAX_ATTEMPTS: 5, OTP_REQUEST_LIMIT_PER_PHONE: 5, OTP_REQUEST_LIMIT_PER_IP: 10, OTP_RATE_LIMIT_WINDOW_SECONDS: 900, SMS_PROVIDER: 'unconfigured', PAYMENT_PROVIDER: 'unconfigured', ORDER_EXPIRATION_INTERVAL_SECONDS: 60, MEDIA_STORAGE_PATH: './private/test-media', MEDIA_MAX_FILE_SIZE_BYTES: 5_000_000 };
const redis: KeyValueStore = { async get() { return null; }, async getDel() { return null; }, async set() { return true; }, async del() { return 0; }, async increment() { return 1; }, async expire() { return undefined; }, async close() { return undefined; } };
const sms: SmsProvider = { async deliverOtp() { return {}; } };
let app!: Awaited<ReturnType<typeof buildApp>>;
let appStarted = false;
let setupComplete = false;
let productId: string; let categoryId: string; let purchaserId: string; let otherCustomerId: string; let adminId: string; let supportId: string;
const tokens = { purchaser: 'review-purchaser', other: 'review-other', admin: 'review-admin', support: 'review-support' };
const csrf = 'review-csrf';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const headers = (token: string, includeCsrf = true) => ({ cookie: `vybern_session=${token}`, ...(includeCsrf ? { 'x-csrf-token': csrf } : {}) });

describe('Product reviews integration', () => {
  beforeAll(async () => {
    const category = await database.category.create({ data: { slug: `review-category-${suffix}`, translations: { create: { locale: 'en', name: 'Reviews' } } } }); categoryId = category.id;
    const product = await database.product.create({ data: { slug: `review-product-${suffix}`, sku: `REVIEW-${suffix}`, categoryId, status: ProductStatus.ACTIVE, basePriceMinor: 100, currency: 'IRR', translations: { create: { locale: 'en', name: 'Review frame' } } } }); productId = product.id;
    const users = await Promise.all([
      database.user.create({ data: { phone: `+4471${suffix.slice(-8)}`, firstName: 'Pari', lastName: 'Reviewer', role: UserRole.CUSTOMER } }),
      database.user.create({ data: { phone: `+4472${suffix.slice(-8)}`, role: UserRole.CUSTOMER } }),
      database.user.create({ data: { phone: `+4473${suffix.slice(-8)}`, role: UserRole.ADMIN } }),
      database.user.create({ data: { phone: `+4474${suffix.slice(-8)}`, role: UserRole.SUPPORT } }),
    ]);
    [purchaserId, otherCustomerId, adminId, supportId] = users.map((user) => user.id);
    await database.session.createMany({ data: [
      { userId: purchaserId, tokenHash: hash(tokens.purchaser), csrfTokenHash: hash(csrf), expiresAt: new Date(Date.now() + 60_000) },
      { userId: otherCustomerId, tokenHash: hash(tokens.other), csrfTokenHash: hash(csrf), expiresAt: new Date(Date.now() + 60_000) },
      { userId: adminId, tokenHash: hash(tokens.admin), csrfTokenHash: hash(csrf), expiresAt: new Date(Date.now() + 60_000) },
      { userId: supportId, tokenHash: hash(tokens.support), csrfTokenHash: hash(csrf), expiresAt: new Date(Date.now() + 60_000) },
    ] });
    await database.order.create({ data: { userId: purchaserId, status: OrderStatus.PAID, idempotencyKey: `review-order-${suffix}`, currency: 'IRR', subtotalMinor: 100, totalMinor: 100, items: { create: { productId, productSlug: `review-product-${suffix}`, productSku: `REVIEW-${suffix}`, productName: 'Review frame', variantSku: 'REVIEW-VARIANT', variantName: 'Review variant', unitPriceMinor: 100, quantity: 1, lineTotalMinor: 100, currency: 'IRR' } } } });
    app = await buildApp(environment, appDatabase, redis, sms); await app.ready(); appStarted = true; setupComplete = true;
  });

  afterAll(async () => {
    if (appStarted) await app.close();
    if (!setupComplete) { await database.$disconnect(); return; }
    if (productId) await database.review.deleteMany({ where: { productId } });
    if (purchaserId) await database.order.deleteMany({ where: { userId: purchaserId } });
    if (adminId) await database.auditLog.deleteMany({ where: { actorUserId: adminId } });
    const userIds = [purchaserId, otherCustomerId, adminId, supportId].filter((value): value is string => Boolean(value));
    if (userIds.length) {
      await database.session.deleteMany({ where: { userId: { in: userIds } } });
      await database.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (productId) await database.product.delete({ where: { id: productId } });
    if (categoryId) await database.category.delete({ where: { id: categoryId } });
    await database.$disconnect();
  });

  it('requires authentication and a verified purchase before creating a pending review', async () => {
    const body = { rating: 5, title: 'Excellent frame', body: 'A beautifully balanced frame with excellent all-day comfort.' };
    expect((await app.inject({ method: 'POST', url: `/api/v1/products/review-product-${suffix}/reviews`, payload: body })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: `/api/v1/products/review-product-${suffix}/reviews`, headers: headers(tokens.other), payload: body })).statusCode).toBe(403);
    const created = await app.inject({ method: 'POST', url: `/api/v1/products/review-product-${suffix}/reviews`, headers: headers(tokens.purchaser), payload: body });
    expect(created.statusCode).toBe(201); expect(created.json().data.status).toBe('PENDING'); expect(created.json().data.verifiedPurchase).toBe(true);
    expect((await app.inject({ method: 'POST', url: `/api/v1/products/review-product-${suffix}/reviews`, headers: headers(tokens.purchaser), payload: body })).statusCode).toBe(409);
  });

  it('only exposes moderated reviews publicly and protects moderation with RBAC and CSRF', async () => {
    const publicBefore = await app.inject({ method: 'GET', url: `/api/v1/products/review-product-${suffix}/reviews` });
    expect(publicBefore.json().data).toEqual([]);
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/reviews', headers: headers(tokens.support) })).statusCode).toBe(403);
    const pending = await app.inject({ method: 'GET', url: '/api/v1/admin/reviews?status=PENDING', headers: headers(tokens.admin) });
    const reviewId = pending.json().data[0].id as string;
    expect((await app.inject({ method: 'PATCH', url: `/api/v1/admin/reviews/${reviewId}`, headers: headers(tokens.admin, false), payload: { status: 'PUBLISHED' } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PATCH', url: `/api/v1/admin/reviews/${reviewId}`, headers: headers(tokens.admin), payload: { status: 'PUBLISHED' } })).statusCode).toBe(200);
    const published = await app.inject({ method: 'GET', url: `/api/v1/products/review-product-${suffix}/reviews` });
    expect(published.json().data).toHaveLength(1); expect(published.json().data[0]).toMatchObject({ authorName: 'Pari R.', verifiedPurchase: true }); expect(JSON.stringify(published.json())).not.toContain('+4471');
    expect(await database.auditLog.findFirst({ where: { actorUserId: adminId, action: 'REVIEW_PUBLISHED', targetId: reviewId } })).not.toBeNull();
  });
});
