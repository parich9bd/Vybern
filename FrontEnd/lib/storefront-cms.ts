'use client';
import { useEffect, useState } from 'react';
import { getStorefrontCms, type StorefrontCmsSection } from './catalog-client';
export function useStorefrontCms(locale: string, key: string) {
  const [section, setSection] = useState<StorefrontCmsSection | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { let active = true; void getStorefrontCms(locale).then((response) => { if (active) setSection(response.data.find((item) => item.key === key) ?? null); }).finally(() => { if (active) setLoaded(true); }); return () => { active = false; }; }, [key, locale]);
  return { section, loaded };
}
