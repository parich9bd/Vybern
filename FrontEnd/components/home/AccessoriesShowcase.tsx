'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ProductCard } from '@/components/product/ProductCard';
import { getCatalog, type CatalogProduct } from '@/lib/catalog-client';
import { useStorefrontCms } from '@/lib/storefront-cms';
import styles from './AccessoriesShowcase.module.css';

gsap.registerPlugin(ScrollTrigger);

type AccessoriesShowcaseProps = Readonly<{ limit?: number }>;

export function AccessoriesShowcase({ limit = 2 }: AccessoriesShowcaseProps) {
  const t = useTranslations('AccessoriesShowcase');
  const locale = useLocale();
  const root = useRef<HTMLElement>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const { section: cms, state: cmsState } = useStorefrontCms(locale, 'home.accessories');
  const visibleProducts = products.slice(0, limit);

  useEffect(() => {
    let active = true;
    getCatalog(locale, { category: 'accessories' }, 'newest', 1).then((result) => { if (active) { setProducts(result.data); setState('ready'); } }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    const section = root.current;
    if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      const heading = section.querySelector<HTMLElement>('[data-accessories-heading]');
      const capsule = section.querySelector<HTMLElement>('[data-accessories-capsule]');
      const cards = gsap.utils.toArray<HTMLElement>('[data-accessory-card]', section);
      if (!heading || !capsule) return;
      const revealTargets = [heading, capsule, ...cards];
      gsap.set(revealTargets, { autoAlpha: 0 });
      gsap.set(heading, { y: 24 });
      gsap.set(capsule, { scale: 0.96 });
      if (cards.length) gsap.set(cards, { y: 18 });
      const timeline = gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 75%', toggleActions: 'play none none reverse' } })
        .to(heading, { autoAlpha: 1, y: 0, duration: 0.65, ease: 'power3.out' })
        .to(capsule, { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power3.out' }, '<0.12');
      if (cards.length) timeline.to(cards, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.1, ease: 'power2.out' }, '<0.2');
    }, section);
    return () => context.revert();
  }, [locale, state]);

  if (cmsState === 'HIDDEN' || cmsState === 'ARCHIVED' || cmsState === 'DRAFT') return null;

  return <section aria-labelledby="accessories-showcase-title" className={styles.section} ref={root}>
    <div className={styles.composition}>
      <div className={styles.shopArea} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
        <header className={styles.heading} data-accessories-heading><p>{cms?.ctaLabel ?? t('eyebrow')}</p><h2 id="accessories-showcase-title">{cms?.heading ?? t('title')}</h2><span>{cms?.body ?? t('description')}</span>{state === 'ready' && products.length === 0 && <small>{t('unavailable')}</small>}</header>
        {state === 'error' ? <p className={styles.unavailable}>{t('unavailable')}</p> : <div className={styles.grid} aria-busy={state === 'loading'}>{visibleProducts.map((product) => <div data-accessory-card key={product.id}><ProductCard product={product} /></div>)}</div>}
        <Link className={styles.exploreMore} href={cms?.ctaHref ?? `/${locale}/shop?category=accessories`}><span>{cms?.ctaLabel ?? t('exploreMore')}</span><span aria-hidden="true" className={styles.exploreArrow}>↗</span></Link>
      </div>
      <figure className={styles.capsuleArea} data-accessories-capsule dir={locale === 'fa' ? 'rtl' : 'ltr'}><div className={styles.capsule}><Image alt={cms?.heading ?? t('campaignImageAlt')} fill sizes="(max-width: 760px) 72vw, 30vw" src={cms?.imageUrl ?? '/images/accessories/campaign.webp'} unoptimized={Boolean(cms?.imageUrl)} /></div><figcaption className={styles.capsuleCaption}>{t('imageCaption')}</figcaption></figure>
    </div>
  </section>;
}
