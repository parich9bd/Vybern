'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { getDiscoverableCatalog, getCatalogCategories, type CatalogCategory, type CatalogFacet, type CatalogFacets, type CatalogFilters, type CatalogProduct, type CatalogSort } from '@/lib/catalog-client';
import { ProductCard } from '@/components/product/ProductCard';
import styles from './ShopPage.module.css';

type Sort = CatalogSort;
const filterKeys = ['collection', 'frameShape', 'frameMaterial', 'frameColour', 'lensColour', 'frameSize'] as const;
const emptyFacets: CatalogFacets = { categories: [], collections: [], frameShape: [], frameMaterial: [], frameColour: [], lensColour: [], frameSize: [] };

function parseList(value: string | null) { return value?.split(',').map((item) => item.trim()).filter(Boolean) ?? []; }
function validSort(value: string | null): Sort { return value === 'newest' || value === 'price_asc' || value === 'price_desc' || value === 'name_asc' || value === 'recommended' ? value : 'recommended'; }

export function ShopPage() {
  const t = useTranslations('Shop');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const category = searchParams.get('category') ?? '';
  const query = searchParams.get('q') ?? '';
  const sort = validSort(searchParams.get('sort'));
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const filters = useMemo<CatalogFilters>(() => ({
    ...(category ? { category } : {}),
    ...Object.fromEntries(filterKeys.map((key) => [key, parseList(searchParams.get(key))]).filter(([, value]) => value.length)),
    ...(searchParams.get('availability') === 'in_stock' ? { availability: 'in_stock' as const } : {}),
    ...(searchParams.get('promotion') === 'true' ? { promotion: true } : {}),
  }), [category, searchParams]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [facets, setFacets] = useState<CatalogFacets>(emptyFacets);
  const [totalPages, setTotalPages] = useState(1);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCategory, setMobileCategory] = useState(category);
  const [mobileSort, setMobileSort] = useState<Sort>(sort);
  const [searchInput, setSearchInput] = useState(query);

  const searchTimer = useRef<number | undefined>(undefined);
  useEffect(() => { const frame = window.requestAnimationFrame(() => setSearchInput(query)); return () => window.cancelAnimationFrame(frame); }, [query]);
  useEffect(() => () => window.clearTimeout(searchTimer.current), []);
  function updateQuery(next: Record<string, string | number | string[] | boolean | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === '' || value === false || (Array.isArray(value) && !value.length) || (key === 'sort' && value === 'recommended') || (key === 'page' && value === 1)) params.delete(key);
      else params.set(key, Array.isArray(value) ? value.join(',') : String(value));
    }
    router.replace(`${pathname}${params.size ? `?${params}` : ''}`, { scroll: false });
  }

  useEffect(() => { getCatalogCategories(locale).then(({ data }) => setCategories(data.some((item) => item.slug === 'accessories') ? data : [...data, { slug: 'accessories', name: t('accessoriesCategory') }])).catch(() => setCategories([{ slug: 'accessories', name: t('accessoriesCategory') }])); }, [locale, t]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const resetFailure = window.setTimeout(() => setFailed(false), 0);
    getDiscoverableCatalog(locale, filters, sort, page, query, controller.signal).then((result) => {
      if (!active) return;
      setProducts(result.data);
      setTotal(result.meta.total);
      setTotalPages(result.meta.totalPages);
      setFacets(result.meta.facets ?? emptyFacets);
    }).catch((error: unknown) => { if (active && !(error instanceof DOMException && error.name === 'AbortError')) { setProducts([]); setTotal(null); setFailed(true); } });
    return () => { active = false; controller.abort(); window.clearTimeout(resetFailure); };
  }, [filters, locale, page, query, sort]);

  function openMobileFilters() { setMobileCategory(category); setMobileSort(sort); setMobileOpen(true); }

  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <header className={styles.intro}><nav aria-label={t('breadcrumbLabel')} className={styles.breadcrumb}><Link href={`/${locale}`}>{t('home')}</Link><span aria-hidden="true">/</span><span>{t('title')}</span></nav><p>{t('eyebrow')}</p><h1>{t('title')}</h1><span>{t('description')}</span></header>
    <section aria-label={t('collectionLabel')} className={styles.collection}>
      <div className={styles.controls}>
        <div className={styles.categories}><button aria-pressed={category === ''} onClick={() => updateQuery({ category: '', page: 1 })} type="button">{t('allCategories')}</button>{categories.filter((item) => facets.categories.some((facet) => facet.value === item.slug)).map((item) => <button aria-pressed={category === item.slug} key={item.slug} onClick={() => updateQuery({ category: item.slug, page: 1 })} type="button">{item.name ?? item.slug}</button>)}</div>
        <label className={styles.sort}>{t('sortLabel')}<select onChange={(event) => updateQuery({ sort: event.target.value as Sort, page: 1 })} value={sort}><option value="recommended">{t('sortRecommended')}</option><option value="newest">{t('sortNewest')}</option><option value="price_asc">{t('sortPriceAscending')}</option><option value="price_desc">{t('sortPriceDescending')}</option><option value="name_asc">{t('sortName')}</option></select></label>
      </div>
      <div className={styles.searchAndFilters}><label className={styles.search}>{t('searchLabel')}<input onChange={(event) => { const value = event.target.value; setSearchInput(value); window.clearTimeout(searchTimer.current); searchTimer.current = window.setTimeout(() => updateQuery({ q: value.trim(), page: 1 }), 300); }} placeholder={t('searchPlaceholder')} type="search" value={searchInput} /></label>{filterKeys.map((key) => { const facetValues = key === 'collection' ? facets.collections : facets[key]; return facetValues.length ? <fieldset className={styles.facet} key={key}><legend>{t(`facet${key[0].toUpperCase()}${key.slice(1)}`)}</legend>{facetValues.map((facet: CatalogFacet) => { const selected = (filters[key] ?? []).includes(facet.value); return <label key={facet.value}><input checked={selected} onChange={() => updateQuery({ [key]: selected ? (filters[key] ?? []).filter((item) => item !== facet.value) : [...(filters[key] ?? []), facet.value], page: 1 })} type="checkbox" />{facet.value} <small>({facet.count})</small></label>; })}</fieldset> : null; })}<label className={styles.toggle}><input checked={filters.availability === 'in_stock'} onChange={(event) => updateQuery({ availability: event.target.checked ? 'in_stock' : undefined, page: 1 })} type="checkbox" />{t('inStock')}</label><label className={styles.toggle}><input checked={filters.promotion === true} onChange={(event) => updateQuery({ promotion: event.target.checked || undefined, page: 1 })} type="checkbox" />{t('onPromotion')}</label></div>
      <button className={styles.mobileFilterTrigger} onClick={openMobileFilters} type="button">{t('filterAndSort')}</button>
      {mobileOpen && <section aria-label={t('filterAndSort')} className={styles.mobilePanel} role="dialog"><div><label>{t('categoryLabel')}<select onChange={(event) => setMobileCategory(event.target.value)} value={mobileCategory}><option value="">{t('allCategories')}</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name ?? item.slug}</option>)}</select></label><label>{t('sortLabel')}<select onChange={(event) => setMobileSort(event.target.value as Sort)} value={mobileSort}><option value="recommended">{t('sortRecommended')}</option><option value="newest">{t('sortNewest')}</option><option value="price_asc">{t('sortPriceAscending')}</option><option value="price_desc">{t('sortPriceDescending')}</option><option value="name_asc">{t('sortName')}</option></select></label></div><footer><button onClick={() => { setMobileCategory(''); setMobileSort('recommended'); }} type="button">{t('reset')}</button><button onClick={() => { updateQuery({ category: mobileCategory, sort: mobileSort, page: 1 }); setMobileOpen(false); }} type="button">{t('apply')}</button></footer></section>}
      <div className={styles.resultsBar}><p className={styles.count} aria-live="polite">{total === null ? t('loading') : t('productCount', { count: total })}</p>{Object.keys(filters).length > 0 || query ? <button className={styles.clear} onClick={() => router.replace(pathname, { scroll: false })} type="button">{t('clearAll')}</button> : null}</div>
      {failed ? <p className={styles.state}>{t('unavailable')}</p> : <div className={styles.grid}>{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
      {!failed && total === 0 && <p className={styles.state}>{t('empty')}</p>}
      {!failed && totalPages > 1 && <nav aria-label={t('paginationLabel')} className={styles.pagination}><button disabled={page === 1} onClick={() => updateQuery({ page: page - 1 })} type="button">{t('previous')}</button><span>{t('page', { page, total: totalPages })}</span><button disabled={page === totalPages} onClick={() => updateQuery({ page: page + 1 })} type="button">{t('next')}</button></nav>}
    </section>
  </main>;
}
