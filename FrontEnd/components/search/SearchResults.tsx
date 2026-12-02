'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { getDiscoverableCatalog, productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import styles from './SearchResults.module.css';

function productHref(product: CatalogProduct) {
  return product.category.slug === 'accessories' ? '/shop?category=accessories' : `/shop/${product.slug}`;
}

export function SearchResults({ query }: Readonly<{ query: string }>) {
  const t = useTranslations('Search');
  const locale = useLocale();
  const hasQuery = Boolean(query.trim());
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  useEffect(() => {
    if (!hasQuery) return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState('loading');
      getDiscoverableCatalog(locale, '', 'newest', 1, query, controller.signal).then((result) => { if (active) { setProducts(result.data); setState('idle'); } }).catch((error: unknown) => { if (active && !(error instanceof DOMException && error.name === 'AbortError')) setState('error'); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [hasQuery, locale, query]);
  return <main className={styles.page}><header><p>{t('pageEyebrow')}</p><h1>{t('pageTitle')}</h1>{hasQuery ? <span>{state === 'loading' ? t('loading') : t('resultCount', { count: products.length, query })}</span> : <span>{t('queryMissing')}</span>}</header>{state === 'error' ? <p className={styles.state}>{t('error')}</p> : <section className={styles.grid} aria-live="polite">{products.map((product) => <Link className={styles.card} href={productHref(product)} key={product.id}><span className={styles.image}>{product.images[0] && <Image alt={product.images[0].altText?.[locale as 'en' | 'fa' | 'de'] ?? product.name ?? t('productImage')} fill sizes="(max-width: 680px) 50vw, 25vw" src={productImageUrl(product.images[0].url)} unoptimized />}</span><small>{product.category.name ?? product.category.slug}</small><h2>{product.name}</h2><strong>{new Intl.NumberFormat(locale,{style:'currency',currency:product.price.currency,maximumFractionDigits:0}).format(product.price.amountMinor / 100)}</strong></Link>)}</section>}{hasQuery && state === 'idle' && products.length === 0 && <p className={styles.state}>{t('empty')}</p>}</main>;
}
