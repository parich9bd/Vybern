'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { getDiscoverableCatalog, productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import { formatCustomerMoney } from '@/lib/money';
import { CloseIcon, SearchIcon } from '@/components/layout/icons';
import styles from './ProductSearch.module.css';

type ProductSearchProps = Readonly<{ isOpen: boolean; onClose: () => void; returnFocusRef: React.RefObject<HTMLButtonElement | null> }>;
const storageKey = 'vybern-recent-searches';
const suggestionKeys = ['valentino', 'titanium', 'tortoiseshell', 'optical'] as const;

function readRecent(): string[] {
  try { const value = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]'); return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 5) : []; } catch { return []; }
}

export function ProductSearch({ isOpen, onClose, returnFocusRef }: ProductSearchProps) {
  const t = useTranslations('Search');
  const locale = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const requestRef = useRef(0);
  const labelId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogProduct[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const returnFocus = returnFocusRef.current;
    const timer = window.setTimeout(() => { setRecent(readRecent()); inputRef.current?.focus(); }, 0);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const controls = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]')];
      const first = controls[0]; const last = controls.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keydown);
    document.body.classList.add('modalOpen');
    return () => { window.clearTimeout(timer); document.removeEventListener('keydown', keydown); document.body.classList.remove('modalOpen'); returnFocus?.focus(); };
  }, [isOpen, onClose, returnFocusRef]);

  useEffect(() => {
    const cleaned = query.trim();
    if (!isOpen || cleaned.length < 2) return;
    const id = ++requestRef.current;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState('loading');
      getDiscoverableCatalog(locale, {}, 'newest', 1, cleaned, controller.signal).then((response) => {
        if (id !== requestRef.current) return;
        setResults(response.data.slice(0, 6)); setState('idle');
      }).catch((error: unknown) => { if (id === requestRef.current && !(error instanceof DOMException && error.name === 'AbortError')) { setResults([]); setState('error'); } });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [attempt, isOpen, locale, query]);

  const updateQuery = (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) { requestRef.current += 1; setResults([]); setState('idle'); }
  };
  const productHref = (product: CatalogProduct) => product.category.slug === 'accessories' ? '/shop?category=accessories' : `/shop/${product.slug}`;

  const submit = (value = query) => {
    const cleaned = value.trim();
    if (!cleaned) return;
    const next = [cleaned, ...readRecent().filter((item) => item.toLocaleLowerCase() !== cleaned.toLocaleLowerCase())].slice(0, 5);
    window.localStorage.setItem(storageKey, JSON.stringify(next)); setRecent(next); onClose(); router.push(`/search?q=${encodeURIComponent(cleaned)}`);
  };
  const clearRecent = () => { window.localStorage.removeItem(storageKey); setRecent([]); };
  if (!isOpen) return null;

  return <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section aria-busy={state === 'loading'} aria-labelledby={labelId} aria-modal="true" className={styles.dialog} ref={dialogRef} role="dialog">
      <header><p id={labelId}>{t('eyebrow')}</p><button aria-label={t('close')} onClick={onClose} type="button"><CloseIcon /></button></header>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <SearchIcon aria-hidden="true" /><input aria-label={t('inputLabel')} autoComplete="off" maxLength={100} onChange={(event) => updateQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); document.querySelector<HTMLElement>('[data-search-result]')?.focus(); } }} placeholder={t('placeholder')} ref={inputRef} value={query} /><button type="submit">{t('submit')}</button>
      </form>
      {state === 'error' && <div className={styles.state} role="status"><p>{t('error')}</p><button className={styles.retry} onClick={() => setAttempt((value) => value + 1)} type="button">{t('submit')}</button></div>}
      {state === 'loading' && <div aria-label={t('loading')} className={styles.skeletons} role="status">{Array.from({ length: 3 }, (_, index) => <span key={index} />)}</div>}
      {query.trim().length >= 2 && state === 'idle' && <section aria-label={t('resultsLabel')} className={styles.results}>{results.length ? <><div className={styles.resultHeading}><p>{t('suggestions')}</p><button onClick={() => submit()} type="button">{t('viewAll')}</button></div>{results.map((product) => <Link className={styles.result} data-search-result href={productHref(product)} key={product.id}><span className={styles.thumbnail}>{product.images[0] && <Image alt="" fill sizes="64px" src={productImageUrl(product.images[0].url)} unoptimized />}</span><span><strong>{product.name}</strong><small>{product.category.name ?? product.category.slug}</small></span><em>{formatCustomerMoney(product.price.amountMinor, product.price.currency, locale)}</em></Link>)}</> : <p className={styles.state}>{t('empty')}</p>}</section>}
      {!query.trim() && <div className={styles.discovery}><section><div className={styles.discoveryHeading}><p>{t('recent')}</p>{recent.length > 0 && <button onClick={clearRecent} type="button">{t('clear')}</button>}</div>{recent.length ? <div className={styles.chips}>{recent.map((item) => <button key={item} onClick={() => { updateQuery(item); submit(item); }} type="button">{item}</button>)}</div> : <small>{t('recentEmpty')}</small>}</section><section><p>{t('discover')}</p><div className={styles.chips}>{suggestionKeys.map((key) => <button key={key} onClick={() => updateQuery(t(`suggestionTerms.${key}`))} type="button">{t(`suggestionTerms.${key}`)}</button>)}</div></section></div>}
    </section>
  </div>;
}
