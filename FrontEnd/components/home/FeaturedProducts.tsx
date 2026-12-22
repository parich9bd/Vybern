'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ProductCard } from '@/components/product/ProductCard';
import { getFeaturedCatalog, type CatalogProduct } from '@/lib/catalog-client';
import { getDemoRatingPreview } from '@/lib/demo-featured-products';
import { useStorefrontCms } from '@/lib/storefront-cms';
import styles from './FeaturedProducts.module.css';

export function FeaturedProducts() {
  const t = useTranslations('FeaturedProducts');
  const locale = useLocale();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const { section, state: cmsState } = useStorefrontCms(locale, 'home.featured-products');

  useEffect(() => {
    let active = true;
    getFeaturedCatalog(locale).then((result) => {
      if (active) { setProducts(result.data); setState('ready'); }
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [locale]);

  if (cmsState === 'HIDDEN' || cmsState === 'ARCHIVED' || cmsState === 'DRAFT') return null;

  return <section aria-labelledby="featured-products-heading" className={styles.section} dir="ltr">
    <header className={styles.header} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{section?.ctaLabel ?? t('eyebrow')}</p><h2 id="featured-products-heading">{section?.heading ?? t('title')}</h2><span>{section?.body ?? t('description')}</span></header>
    {state === 'loading' && <p className={styles.state}>{t('loading')}</p>}
    {state === 'error' && <p className={styles.state}>{t('unavailable')}</p>}
    {state === 'ready' && (products.length ? <div className={styles.grid}>{products.map((product) => <ProductCard key={product.id} product={product} reviewPreview={getDemoRatingPreview(product.slug)} />)}</div> : <p className={styles.state}>{t('empty')}</p>)}
    <Link className={styles.explore} href={section?.ctaHref ?? `/${locale}/shop`}>{section?.ctaLabel ?? t('exploreAll')} <span aria-hidden="true">→</span></Link>
  </section>;
}
