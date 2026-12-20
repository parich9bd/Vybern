'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { getDiscoverableCatalog, getCatalogCategories, productImageUrl, type CatalogCategory, type CatalogFacet, type CatalogFacets, type CatalogFilters, type CatalogProduct, type CatalogSort } from '@/lib/catalog-client';
import { useWishlist } from '@/lib/wishlist';
import { addCommerceCartItem } from '@/lib/cart-client';
import { useToast } from '@/components/toast/ToastProvider';
import { BagIcon, GlassesIcon } from '@/components/layout/icons';
import styles from './ShopPage.module.css';

type Sort = CatalogSort;
const filterKeys = ['collection', 'frameShape', 'frameMaterial', 'frameColour', 'lensColour', 'frameSize'] as const;
const emptyFacets: CatalogFacets = { categories: [], collections: [], frameShape: [], frameMaterial: [], frameColour: [], lensColour: [], frameSize: [] };

function formatPrice(amountMinor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

function parseList(value: string | null) { return value?.split(',').map((item) => item.trim()).filter(Boolean) ?? []; }
function validSort(value: string | null): Sort { return value === 'newest' || value === 'price_asc' || value === 'price_desc' || value === 'name_asc' || value === 'recommended' ? value : 'recommended'; }

function colourSwatch(colour: string | null): string | undefined {
  const value = colour?.toLocaleLowerCase() ?? '';
  if (/champagne|gold|شامپان|طلایی/.test(value)) return '#c9a466';
  if (/silver|silber|نقره/.test(value)) return '#a7a6a1';
  if (/black|schwarz|مشکی/.test(value)) return '#191817';
  if (/espresso|brown|braun|قهوه/.test(value)) return '#40251b';
  if (/tortoise|لاک/.test(value)) return '#8b552b';
  if (/rose|رز/.test(value)) return '#c78e7d';
  if (/ivory|elfenbein|عاج/.test(value)) return '#e8dfca';
  return undefined;
}

function HeartIcon({ filled }: Readonly<{ filled: boolean }>) {
  return <svg aria-hidden="true" fill={filled ? 'currentColor' : 'none'} viewBox="0 0 24 24"><path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z" /></svg>;
}

function ProductCard({ locale, product }: Readonly<{ locale: string; product: CatalogProduct }>) {
  const t = useTranslations('Shop');
  const cartT = useTranslations('FeaturedProducts');
  const toast = useToast();
  const [selectedSku, setSelectedSku] = useState(product.variants.find((variant) => variant.available)?.sku ?? product.variants[0]?.sku ?? '');
  const { selected: wishlist, toggle: toggleWishlist } = useWishlist(product.id);
  const selectedVariant = product.variants.find((variant) => variant.sku === selectedSku);
  const namedColours = product.variants.filter((variant) => variant.colour);
  const primary = product.images[0];
  const secondary = product.images[1];

  const imageAlt = primary?.altText?.[locale as 'en' | 'fa' | 'de'] ?? primary?.alt ?? product.name ?? '';
  const displayPrice = selectedVariant?.price ?? product.price;
  const originalAmountMinor = displayPrice.originalAmountMinor ?? displayPrice.amountMinor;
  const discounted = displayPrice.amountMinor < originalAmountMinor;
  const toggleWishlistWithToast = () => {
    toggleWishlist();
    toast.success(t(wishlist ? 'removedFromWishlistToast' : 'addedToWishlistToast', { name: product.name ?? t('untitledProduct') }));
  };
  const addToBag = async () => {
    if (!selectedVariant?.available || !primary) return;
    try {
      await addCommerceCartItem(locale, { productId: product.id, productName: product.name ?? t('untitledProduct'), image: productImageUrl(primary.url), variantId: selectedVariant.id, variantLabel: selectedVariant.colour ?? selectedVariant.name, unitPriceMinor: selectedVariant.price.amountMinor });
      toast.success(cartT('addedToBagToast', { name: product.name ?? t('untitledProduct') }));
    } catch {
      toast.error(cartT('addToBagError'));
    }
  };

  return <article className={styles.card} data-shop-card dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <div className={styles.image} data-shop-image>
      <Link aria-label={t('viewProduct', { name: product.name ?? t('untitledProduct') })} className={styles.imageLink} href={`/${locale}/shop/${product.slug}`}>
      {primary ? <>
        <Image alt={imageAlt} className={styles.primaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(primary.url)} unoptimized />
        {secondary && <Image alt="" aria-hidden="true" className={styles.secondaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(secondary.url)} unoptimized />}
      </> : <span>{t('imageUnavailable')}</span>}</Link>
      <button aria-label={wishlist ? t('removeFromWishlist', { name: product.name ?? t('untitledProduct') }) : t('addToWishlist', { name: product.name ?? t('untitledProduct') })} aria-pressed={wishlist} className={styles.wishlist} data-shop-wishlist onClick={toggleWishlistWithToast} type="button"><HeartIcon filled={wishlist} /></button>
      {product.tryOn.available && <Link aria-label={cartT('virtualTryOn', { name: product.name ?? t('untitledProduct') })} className="shop-try-on" href={`/${locale}/virtual-try-on?product=${encodeURIComponent(product.id)}`}><GlassesIcon /></Link>}
      {discounted && <span className={styles.discount}>−{Math.round((1 - displayPrice.amountMinor / originalAmountMinor) * 100)}%</span>}
    </div>
    <div className={styles.cardMeta} data-shop-meta>
      <p>{product.category.name ?? product.category.slug}</p>
      <h2><Link href={`/${locale}/shop/${product.slug}`}>{product.name ?? t('untitledProduct')}</Link></h2>
      {namedColours.length > 0 && <div aria-label={t('colourOptions')} className={styles.swatches} data-shop-swatches>{namedColours.map((variant) => <button aria-label={t('selectColour', { colour: variant.colour ?? variant.name })} aria-pressed={selectedSku === variant.sku} className={styles.swatch} key={variant.sku} onClick={() => setSelectedSku(variant.sku)} style={{ '--swatch-colour': colourSwatch(variant.colour) } as CSSProperties} title={variant.colour ?? variant.name} type="button" />)}</div>}
      <div className={styles.priceRow} data-shop-price><span><strong>{formatPrice(displayPrice.amountMinor, displayPrice.currency, locale)}</strong>{discounted && <del>{formatPrice(originalAmountMinor, displayPrice.currency, locale)}</del>}</span>{selectedVariant && <span className={selectedVariant.available ? styles.available : styles.soldOut}>{selectedVariant.available ? t('available') : t('soldOut')}</span>}</div>
      <button className="shop-add-to-bag" disabled={!selectedVariant?.available || !primary} onClick={addToBag} type="button"><BagIcon />{cartT('addToBag')}</button>
    </div>
  </article>;
}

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

  const searchTimer = useRef<number | undefined>(undefined);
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
      <div className={styles.searchAndFilters}><label className={styles.search}>{t('searchLabel')}<input defaultValue={query} key={query} onChange={(event) => { window.clearTimeout(searchTimer.current); const value = event.target.value; searchTimer.current = window.setTimeout(() => updateQuery({ q: value.trim(), page: 1 }), 300); }} placeholder={t('searchPlaceholder')} type="search" /></label>{filterKeys.map((key) => { const facetValues = key === 'collection' ? facets.collections : facets[key]; return facetValues.length ? <fieldset className={styles.facet} key={key}><legend>{t(`facet${key[0].toUpperCase()}${key.slice(1)}`)}</legend>{facetValues.map((facet: CatalogFacet) => { const selected = (filters[key] ?? []).includes(facet.value); return <label key={facet.value}><input checked={selected} onChange={() => updateQuery({ [key]: selected ? (filters[key] ?? []).filter((item) => item !== facet.value) : [...(filters[key] ?? []), facet.value], page: 1 })} type="checkbox" />{facet.value} <small>({facet.count})</small></label>; })}</fieldset> : null; })}<label className={styles.toggle}><input checked={filters.availability === 'in_stock'} onChange={(event) => updateQuery({ availability: event.target.checked ? 'in_stock' : undefined, page: 1 })} type="checkbox" />{t('inStock')}</label><label className={styles.toggle}><input checked={filters.promotion === true} onChange={(event) => updateQuery({ promotion: event.target.checked || undefined, page: 1 })} type="checkbox" />{t('onPromotion')}</label></div>
      <button className={styles.mobileFilterTrigger} onClick={openMobileFilters} type="button">{t('filterAndSort')}</button>
      {mobileOpen && <section aria-label={t('filterAndSort')} className={styles.mobilePanel} role="dialog"><div><label>{t('categoryLabel')}<select onChange={(event) => setMobileCategory(event.target.value)} value={mobileCategory}><option value="">{t('allCategories')}</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name ?? item.slug}</option>)}</select></label><label>{t('sortLabel')}<select onChange={(event) => setMobileSort(event.target.value as Sort)} value={mobileSort}><option value="recommended">{t('sortRecommended')}</option><option value="newest">{t('sortNewest')}</option><option value="price_asc">{t('sortPriceAscending')}</option><option value="price_desc">{t('sortPriceDescending')}</option><option value="name_asc">{t('sortName')}</option></select></label></div><footer><button onClick={() => { setMobileCategory(''); setMobileSort('recommended'); }} type="button">{t('reset')}</button><button onClick={() => { updateQuery({ category: mobileCategory, sort: mobileSort, page: 1 }); setMobileOpen(false); }} type="button">{t('apply')}</button></footer></section>}
      <div className={styles.resultsBar}><p className={styles.count} aria-live="polite">{total === null ? t('loading') : t('productCount', { count: total })}</p>{Object.keys(filters).length > 0 || query ? <button className={styles.clear} onClick={() => router.replace(pathname, { scroll: false })} type="button">{t('clearAll')}</button> : null}</div>
      {failed ? <p className={styles.state}>{t('unavailable')}</p> : <div className={styles.grid}>{products.map((product) => <ProductCard key={product.id} locale={locale} product={product} />)}</div>}
      {!failed && total === 0 && <p className={styles.state}>{t('empty')}</p>}
      {!failed && totalPages > 1 && <nav aria-label={t('paginationLabel')} className={styles.pagination}><button disabled={page === 1} onClick={() => updateQuery({ page: page - 1 })} type="button">{t('previous')}</button><span>{t('page', { page, total: totalPages })}</span><button disabled={page === totalPages} onClick={() => updateQuery({ page: page + 1 })} type="button">{t('next')}</button></nav>}
    </section>
  </main>;
}
