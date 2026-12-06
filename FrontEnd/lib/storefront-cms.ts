'use client';
import { useEffect, useState } from 'react';
import { getStorefrontCms, type StorefrontCmsSection, type StorefrontCmsState } from './catalog-client';
export function useStorefrontCms(locale: string, key: string) {
  const [section, setSection] = useState<StorefrontCmsSection | null>(null);
  const [state, setState] = useState<StorefrontCmsState | 'UNAVAILABLE'>('UNAVAILABLE');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { let active = true; void getStorefrontCms(locale, [key]).then((response) => { if (active) { setSection(response.data.find((item) => item.key === key) ?? null); setState(response.states[key] ?? 'UNCONFIGURED'); } }).catch(() => { if (active) setState('UNAVAILABLE'); }).finally(() => { if (active) setLoaded(true); }); return () => { active = false; }; }, [key, locale]);
  return { section, state, loaded };
}
