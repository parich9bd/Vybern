import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { requireAdminPermission } from './admin.guard.js';
import { requireCsrf } from '../auth/auth.guard.js';
import { AuditService } from './audit.service.js';
import { AppError } from '../../lib/errors.js';

const locale = z.enum(['en', 'fa', 'de']);
const safeHref = z.string().max(2048).refine((value) => value.startsWith('/') || /^https:\/\//.test(value), 'CTA must be a relative path or HTTPS URL');
const translation = z.object({ locale, heading: z.string().max(400).nullable().optional(), body: z.string().max(20_000).nullable().optional(), ctaLabel: z.string().max(160).nullable().optional(), ctaHref: safeHref.nullable().optional() });
const body = z.object({ key: z.string().regex(/^[a-z0-9][a-z0-9.-]*$/).max(120), visible: z.boolean().optional(), position: z.number().int().min(0).optional(), imageUrl: z.string().max(2048).nullable().optional(), seoTitle: z.string().max(160).nullable().optional(), seoDescription: z.string().max(320).nullable().optional(), translations: z.array(translation).min(1).max(3) }).strict();
const id = z.string().min(1).max(32);
const publicCmsQuery = z.object({ locale, keys: z.string().optional() });
export async function cmsAdminRoutes(app: FastifyInstance) {
  const audit = new AuditService(app.prisma);
  const guard = (request: Parameters<typeof requireAdminPermission>[1]) => requireAdminPermission(app, request, 'SETTINGS_MANAGE');
  app.get('/admin/cms', async (request) => { await guard(request); return { data: await app.prisma.cmsSection.findMany({ include: { translations: true }, orderBy: [{ position: 'asc' }, { key: 'asc' }] }) }; });
  app.post('/admin/cms', async (request, reply) => { const { auth, user, csrfTokenHash } = await guard(request); requireCsrf(auth, csrfTokenHash, request); const input = body.parse(request.body); let section; try { section = await app.prisma.cmsSection.create({ data: { ...input, translations: { create: input.translations } } }); } catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new AppError(409, 'CMS_SECTION_KEY_EXISTS', 'A content section with this key already exists'); throw error; } await audit.record(user.id, 'CMS_SECTION_CREATED', 'CmsSection', request, section.id, { key: input.key }); return reply.status(201).send({ data: section }); });
  app.patch('/admin/cms/:id', async (request) => { const { auth, user, csrfTokenHash } = await guard(request); requireCsrf(auth, csrfTokenHash, request); const sectionId = z.object({ id }).parse(request.params).id; const input = body.partial().parse(request.body); const { translations, ...fields } = input; if (translations) await app.prisma.cmsSectionTranslation.deleteMany({ where: { sectionId } }); const section = await app.prisma.cmsSection.update({ where: { id: sectionId }, data: { ...fields, ...(translations ? { translations: { create: translations } } : {}) } }); await audit.record(user.id, 'CMS_SECTION_UPDATED', 'CmsSection', request, sectionId); return { data: section }; });
  app.post('/admin/cms/:id/:action', async (request) => { const { auth, user, csrfTokenHash } = await guard(request); requireCsrf(auth, csrfTokenHash, request); const { id: sectionId, action } = z.object({ id, action: z.enum(['publish', 'archive', 'draft']) }).parse(request.params); const section = await app.prisma.cmsSection.update({ where: { id: sectionId }, data: { status: action === 'publish' ? 'PUBLISHED' : action === 'archive' ? 'ARCHIVED' : 'DRAFT' } }); await audit.record(user.id, `CMS_SECTION_${action.toUpperCase()}`, 'CmsSection', request, sectionId); return { data: section }; });
  app.get('/cms', async (request, reply) => {
    const { locale: requestedLocale, keys: requestedKeys } = publicCmsQuery.parse(request.query);
    const keys = requestedKeys?.split(',').filter((key) => /^[a-z0-9][a-z0-9.-]{0,119}$/.test(key)).slice(0, 64) ?? [];
    const sections = await app.prisma.cmsSection.findMany({
      where: keys.length ? { key: { in: keys } } : undefined,
      include: { translations: { where: { locale: requestedLocale } } },
      orderBy: [{ position: 'asc' }, { key: 'asc' }],
    });
    const states = Object.fromEntries([
      ...keys.filter((key) => !sections.some((section) => section.key === key)).map((key) => [key, 'UNCONFIGURED']),
      ...sections.map((section) => [section.key, section.status === 'ARCHIVED' ? 'ARCHIVED' : section.status === 'DRAFT' ? 'DRAFT' : section.visible ? 'PUBLISHED' : 'HIDDEN']),
    ]);
    const data = sections.filter((section) => section.status === 'PUBLISHED' && section.visible).map((section) => ({ key: section.key, imageUrl: section.imageUrl, seoTitle: section.seoTitle, seoDescription: section.seoDescription, ...section.translations[0] }));
    return reply.header('cache-control', 'no-store').send({ data, states });
  });
}
