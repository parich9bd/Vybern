'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ProductCard } from '@/components/product/ProductCard';
import { getDiscoverableCatalog, type CatalogProduct } from '@/lib/catalog-client';
import styles from './SearchResults.module.css';

export function SearchResults({ query }: Readonly<{ query: string }>) {
  const t = useTranslations('Search');
  const locale = useLocale();
  const hasQuery = Boolean(query.trim());
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'empty' | 'error'>('idle');
  const [attempt, setAttempt] = useState(0);
  const displayState = hasQuery ? state : 'idle';
  useEffect(() => {
    if (!hasQuery) return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState('loading');
      getDiscoverableCatalog(locale, {}, 'newest', 1, query.trim(), controller.signal).then((result) => {
        if (!active) return;
        setProducts(result.data);
        setState(result.data.length ? 'success' : 'empty');
      }).catch((error: unknown) => {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) setState('error');
      });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [attempt, hasQuery, locale, query]);
  return <main className={styles.page}><header><p>{t('pageEyebrow')}</p><h1>{t('pageTitle')}</h1>{hasQuery ? <span>{displayState === 'loading' ? t('loading') : t('resultCount', { count: products.length, query })}</span> : <span>{t('queryMissing')}</span>}</header>{displayState === 'loading' && <section aria-label={t('loading')} className={styles.skeletonGrid} role="status">{Array.from({ length: 4 }, (_, index) => <span key={index} />)}</section>}{displayState === 'success' && <section className={styles.grid} aria-live="polite">{products.map((product) => <ProductCard key={product.id} product={product} />)}</section>}{displayState === 'empty' && <p className={styles.state}>{t('empty')}</p>}{displayState === 'error' && <div className={styles.state} role="alert"><p>{t('error')}</p><button onClick={() => setAttempt((value) => value + 1)} type="button">{t('submit')}</button></div>}</main>;
}
