import { cache } from 'react';

export type CmsContent = { key: string; imageUrl: string | null; heading: string | null; body: string | null; ctaLabel: string | null; ctaHref: string | null; seoTitle: string | null; seoDescription: string | null };
const base = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');

export const getCmsSections = cache(async (locale: string): Promise<CmsContent[]> => {
  try {
    const response = await fetch(`${base}/cms?locale=${encodeURIComponent(locale)}`, { cache: 'no-store' });
    if (!response.ok) return [];
    const value = await response.json() as { data: CmsContent[] };
    return value.data;
  } catch { return []; }
});

export const getCmsSection = cache(async (locale: string, key: string): Promise<CmsContent | null> =>
  (await getCmsSections(locale)).find((item) => item.key === key) ?? null,
);
