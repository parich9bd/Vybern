import { createHash, randomBytes } from 'node:crypto';
import { MarketingCampaignStatus, MarketingEventType, NewsletterSubscriberStatus } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AuditService } from '../admin/audit.service.js';
import { requireAdminPermission } from '../admin/admin.guard.js';
import { requireCsrf } from '../auth/auth.guard.js';

const locale = z.enum(['en', 'fa', 'de']);
const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const subscribeSchema = z.object({ email, locale: locale.optional(), consent: z.literal(true), consentVersion: z.string().trim().min(1).max(40) });
const unsubscribeSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/) });
const pagination = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), search: z.string().trim().max(254).optional(), status: z.nativeEnum(NewsletterSubscriberStatus).optional() });
const campaignTranslation = z.object({ locale, subject: z.string().trim().min(1).max(160), preview: z.string().trim().max(320).nullable().optional(), body: z.string().trim().min(1).max(100_000) });
const campaignSchema = z.object({ status: z.nativeEnum(MarketingCampaignStatus).default(MarketingCampaignStatus.DRAFT), scheduledAt: z.coerce.date().nullable().optional(), translations: z.array(campaignTranslation).min(1).max(3) }).superRefine((input, context) => { if (input.status === MarketingCampaignStatus.SCHEDULED && (!input.scheduledAt || input.scheduledAt <= new Date())) context.addIssue({ code: z.ZodIssueCode.custom, path: ['scheduledAt'], message: 'A future schedule is required' }); });
const id = z.object({ id: z.string().min(1).max(64) });

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const csvCell = (value: string | Date | null) => `"${String(value ?? '').replaceAll('"', '""').replace(/^[=+\-@]/, "'$&")}"`;

export async function marketingRoutes(app: FastifyInstance): Promise<void> {
  const audit = new AuditService(app.prisma);
  const manage = (request: Parameters<typeof requireAdminPermission>[1]) => requireAdminPermission(app, request, 'MARKETING_MANAGE');

  app.post('/newsletter/subscriptions', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (request, reply) => {
    const input = subscribeSchema.parse(request.body);
    const existing = await app.prisma.newsletterSubscriber.findUnique({ where: { email: input.email } });
    if (existing?.status === NewsletterSubscriberStatus.SUBSCRIBED) return { data: { status: 'ALREADY_SUBSCRIBED' } };
    const now = new Date();
    if (existing) {
      await app.prisma.$transaction(async (tx) => {
        const subscriber = await tx.newsletterSubscriber.update({ where: { id: existing.id }, data: { status: NewsletterSubscriberStatus.SUBSCRIBED, locale: input.locale, consentVersion: input.consentVersion, consentedAt: now, subscribedAt: now, unsubscribedAt: null } });
        await tx.marketingEvent.create({ data: { type: MarketingEventType.SUBSCRIBED, subscriberId: subscriber.id } });
      });
      return { data: { status: 'RESUBSCRIBED' } };
    }
    const rawToken = randomBytes(32).toString('base64url');
    await app.prisma.$transaction(async (tx) => {
      const subscriber = await tx.newsletterSubscriber.create({ data: { email: input.email, locale: input.locale, consentVersion: input.consentVersion, consentedAt: now, unsubscribeTokenHash: hashToken(rawToken) } });
      await tx.marketingEvent.create({ data: { type: MarketingEventType.SUBSCRIBED, subscriberId: subscriber.id } });
    });
    // The token is intentionally not returned. It is only embedded by a configured external delivery provider.
    return reply.status(201).send({ data: { status: 'SUBSCRIBED' } });
  });

  app.post('/newsletter/unsubscribe', { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } }, async (request) => {
    const input = unsubscribeSchema.parse(request.body);
    const subscriber = await app.prisma.newsletterSubscriber.findUnique({ where: { unsubscribeTokenHash: hashToken(input.token) } });
    if (!subscriber || subscriber.status === NewsletterSubscriberStatus.UNSUBSCRIBED) return { data: { status: 'UNSUBSCRIBED' } };
    await app.prisma.$transaction(async (tx) => {
      await tx.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { status: NewsletterSubscriberStatus.UNSUBSCRIBED, unsubscribedAt: new Date() } });
      await tx.marketingEvent.create({ data: { type: MarketingEventType.UNSUBSCRIBED, subscriberId: subscriber.id } });
    });
    return { data: { status: 'UNSUBSCRIBED' } };
  });

  app.get('/admin/marketing/subscribers', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (request) => {
    await manage(request);
    const input = pagination.parse(request.query);
    const where = { ...(input.status ? { status: input.status } : {}), ...(input.search ? { email: { contains: input.search, mode: 'insensitive' as const } } : {}) };
    const [data, total] = await Promise.all([app.prisma.newsletterSubscriber.findMany({ where, orderBy: { subscribedAt: 'desc' }, skip: (input.page - 1) * input.limit, take: input.limit, select: { id: true, email: true, status: true, locale: true, consentVersion: true, consentedAt: true, subscribedAt: true, unsubscribedAt: true } }), app.prisma.newsletterSubscriber.count({ where })]);
    return { data, meta: { page: input.page, limit: input.limit, total, totalPages: Math.ceil(total / input.limit) } };
  });

  app.get('/admin/marketing/subscribers.csv', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
    await manage(request);
    const input = pagination.pick({ search: true, status: true }).parse(request.query);
    const subscribers = await app.prisma.newsletterSubscriber.findMany({ where: { ...(input.status ? { status: input.status } : {}), ...(input.search ? { email: { contains: input.search, mode: 'insensitive' } } : {}) }, orderBy: { subscribedAt: 'desc' }, select: { email: true, status: true, locale: true, consentVersion: true, consentedAt: true, subscribedAt: true, unsubscribedAt: true } });
    const body = ['email,status,locale,consent_version,consented_at,subscribed_at,unsubscribed_at', ...subscribers.map((item) => [item.email, item.status, item.locale, item.consentVersion, item.consentedAt, item.subscribedAt, item.unsubscribedAt].map(csvCell).join(','))].join('\n');
    return reply.header('content-disposition', 'attachment; filename="newsletter-subscribers.csv"').type('text/csv; charset=utf-8').send(body);
  });

  app.get('/admin/marketing/campaigns', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (request) => { await manage(request); return { data: await app.prisma.marketingCampaign.findMany({ include: { translations: true }, orderBy: { updatedAt: 'desc' } }) }; });
  app.post('/admin/marketing/campaigns', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { auth, user, csrfTokenHash } = await manage(request); requireCsrf(auth, csrfTokenHash, request); const input = campaignSchema.parse(request.body);
    const campaign = await app.prisma.marketingCampaign.create({ data: { status: input.status, scheduledAt: input.scheduledAt, translations: { create: input.translations } }, include: { translations: true } });
    await audit.record(user.id, 'MARKETING_CAMPAIGN_CREATED', 'MarketingCampaign', request, campaign.id, { status: campaign.status }); return reply.status(201).send({ data: campaign });
  });
  app.patch('/admin/marketing/campaigns/:id', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request) => {
    const { auth, user, csrfTokenHash } = await manage(request); requireCsrf(auth, csrfTokenHash, request); const input = campaignSchema.parse(request.body); const campaignId = id.parse(request.params).id;
    const campaign = await app.prisma.$transaction(async (tx) => { await tx.marketingCampaignTranslation.deleteMany({ where: { campaignId } }); return tx.marketingCampaign.update({ where: { id: campaignId }, data: { status: input.status, scheduledAt: input.scheduledAt, translations: { create: input.translations } }, include: { translations: true } }); });
    await audit.record(user.id, 'MARKETING_CAMPAIGN_UPDATED', 'MarketingCampaign', request, campaignId, { status: campaign.status }); return { data: campaign };
  });
  app.post('/admin/marketing/campaigns/:id/archive', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request) => { const { auth, user, csrfTokenHash } = await manage(request); requireCsrf(auth, csrfTokenHash, request); const campaignId = id.parse(request.params).id; const campaign = await app.prisma.marketingCampaign.update({ where: { id: campaignId }, data: { status: MarketingCampaignStatus.ARCHIVED, scheduledAt: null } }); await audit.record(user.id, 'MARKETING_CAMPAIGN_ARCHIVED', 'MarketingCampaign', request, campaignId); return { data: campaign }; });
  app.get('/admin/marketing/analytics', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (request) => {
    await manage(request);
    const [subscribed, unsubscribed, campaigns, events] = await Promise.all([app.prisma.newsletterSubscriber.count({ where: { status: NewsletterSubscriberStatus.SUBSCRIBED } }), app.prisma.newsletterSubscriber.count({ where: { status: NewsletterSubscriberStatus.UNSUBSCRIBED } }), app.prisma.marketingCampaign.count(), app.prisma.marketingEvent.groupBy({ by: ['type'], _count: { _all: true } })]);
    const counts = Object.fromEntries(events.map((event) => [event.type, event._count._all]));
    return { data: { subscribers: { active: subscribed, unsubscribed }, campaigns, events: { subscribed: counts.SUBSCRIBED ?? 0, unsubscribed: counts.UNSUBSCRIBED ?? 0, delivered: counts.DELIVERED ?? 0, opened: counts.OPENED ?? 0, clicked: counts.CLICKED ?? 0 }, deliveryProvider: { configured: false, detail: 'No external email provider is configured; delivery, open and click events are not recorded.' } } };
  });
}
