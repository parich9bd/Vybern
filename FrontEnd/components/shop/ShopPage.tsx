'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { getDiscoverableCatalog, getCatalogCategories, productImageUrl, type CatalogCategory, type CatalogProduct } from '@/lib/catalog-client';
import { useWishlist } from '@/lib/wishlist';
import { addCommerceCartItem } from '@/lib/cart-client';
import { AccessoriesShowcase } from '@/components/home/AccessoriesShowcase';
import { useToast } from '@/components/toast/ToastProvider';
import { BagIcon, GlassesIcon } from '@/components/layout/icons';
import styles from './ShopPage.module.css';

type Sort = 'newest' | 'price_asc' | 'price_desc';

function formatPrice(amountMinor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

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
    </div>
    <div className={styles.cardMeta} data-shop-meta>
      <p>{product.category.name ?? product.category.slug}</p>
      <h2><Link href={`/${locale}/shop/${product.slug}`}>{product.name ?? t('untitledProduct')}</Link></h2>
      {namedColours.length > 0 && <div aria-label={t('colourOptions')} className={styles.swatches} data-shop-swatches>{namedColours.map((variant) => <button aria-label={t('selectColour', { colour: variant.colour ?? variant.name })} aria-pressed={selectedSku === variant.sku} className={styles.swatch} key={variant.sku} onClick={() => setSelectedSku(variant.sku)} style={{ '--swatch-colour': colourSwatch(variant.colour) } as CSSProperties} title={variant.colour ?? variant.name} type="button" />)}</div>}
      <div className={styles.priceRow} data-shop-price><strong>{formatPrice(displayPrice.amountMinor, displayPrice.currency, locale)}</strong>{selectedVariant && <span className={selectedVariant.available ? styles.available : styles.soldOut}>{selectedVariant.available ? t('available') : t('soldOut')}</span>}</div>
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
  const requestedSort = searchParams.get('sort');
  const sort: Sort = requestedSort === 'price_asc' || requestedSort === 'price_desc' || requestedSort === 'newest' ? requestedSort : 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const isAccessoriesCategory = category === 'accessories';
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [usingDemoCatalogue, setUsingDemoCatalogue] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCategory, setMobileCategory] = useState(category);
  const [mobileSort, setMobileSort] = useState<Sort>(sort);

  function updateQuery(next: { category?: string; sort?: Sort; page?: number }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextCategory = next.category ?? category;
    const nextSort = next.sort ?? sort;
    const nextPage = next.page ?? page;
    if (nextCategory) params.set('category', nextCategory); else params.delete('category');
    if (nextSort === 'newest') params.delete('sort'); else params.set('sort', nextSort);
    if (nextPage === 1) params.delete('page'); else params.set('page', String(nextPage));
    router.replace(`${pathname}${params.size ? `?${params}` : ''}`, { scroll: false });
  }

  useEffect(() => { getCatalogCategories(locale).then(({ data }) => setCategories(data.some((item) => item.slug === 'accessories') ? data : [...data, { slug: 'accessories', name: t('accessoriesCategory') }])).catch(() => setCategories([{ slug: 'accessories', name: t('accessoriesCategory') }])); }, [locale, t]);
  useEffect(() => {
    if (isAccessoriesCategory) return;
    let active = true;
    const resetFailure = window.setTimeout(() => setFailed(false), 0);
    getDiscoverableCatalog(locale, category, sort, page, query).then((result) => {
      if (!active) return;
      setProducts(result.data);
      setTotal(result.meta.total);
      setTotalPages(result.meta.totalPages);
      setUsingDemoCatalogue(result.meta.source === 'demo');
    }).catch(() => { if (active) { setProducts([]); setTotal(null); setUsingDemoCatalogue(false); setFailed(true); } });
    return () => { active = false; window.clearTimeout(resetFailure); };
  }, [category, isAccessoriesCategory, locale, page, query, sort]);

  function openMobileFilters() { setMobileCategory(category); setMobileSort(sort); setMobileOpen(true); }

  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <header className={styles.intro}><p>{t('eyebrow')}</p><h1>{t('title')}</h1><span>{t('description')}</span></header>
    <section aria-label={t('collectionLabel')} className={styles.collection}>
      <div className={styles.controls}>
        <div className={styles.categories}><button aria-pressed={category === ''} onClick={() => updateQuery({ category: '', page: 1 })} type="button">{t('allCategories')}</button>{categories.map((item) => <button aria-pressed={category === item.slug} key={item.slug} onClick={() => updateQuery({ category: item.slug, page: 1 })} type="button">{item.name ?? item.slug}</button>)}</div>
        <label className={styles.sort}>{t('sortLabel')}<select onChange={(event) => updateQuery({ sort: event.target.value as Sort, page: 1 })} value={sort}><option value="newest">{t('sortNewest')}</option><option value="price_asc">{t('sortPriceAscending')}</option><option value="price_desc">{t('sortPriceDescending')}</option></select></label>
      </div>
      <button className={styles.mobileFilterTrigger} onClick={openMobileFilters} type="button">{t('filterAndSort')}</button>
      {mobileOpen && <section aria-label={t('filterAndSort')} className={styles.mobilePanel} role="dialog"><div><label>{t('categoryLabel')}<select onChange={(event) => setMobileCategory(event.target.value)} value={mobileCategory}><option value="">{t('allCategories')}</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name ?? item.slug}</option>)}</select></label><label>{t('sortLabel')}<select onChange={(event) => setMobileSort(event.target.value as Sort)} value={mobileSort}><option value="newest">{t('sortNewest')}</option><option value="price_asc">{t('sortPriceAscending')}</option><option value="price_desc">{t('sortPriceDescending')}</option></select></label></div><footer><button onClick={() => { setMobileCategory(''); setMobileSort('newest'); }} type="button">{t('reset')}</button><button onClick={() => { updateQuery({ category: mobileCategory, sort: mobileSort, page: 1 }); setMobileOpen(false); }} type="button">{t('apply')}</button></footer></section>}
      <p className={styles.count}>{isAccessoriesCategory ? t('productCount', { count: 6 }) : total === null ? t('loading') : t('productCount', { count: total })}</p>
      {usingDemoCatalogue && process.env.NODE_ENV === 'development' && <p className={styles.state} role="status">{t('developmentCatalogue')}</p>}
      {isAccessoriesCategory ? <AccessoriesShowcase limit={6} /> : failed ? <p className={styles.state}>{t('unavailable')}</p> : <div className={styles.grid}>{products.map((product) => <ProductCard key={product.id} locale={locale} product={product} />)}</div>}
      {!isAccessoriesCategory && !failed && total === 0 && <p className={styles.state}>{t('empty')}</p>}
      {!isAccessoriesCategory && !failed && totalPages > 1 && <nav aria-label={t('paginationLabel')} className={styles.pagination}><button disabled={page === 1} onClick={() => updateQuery({ page: page - 1 })} type="button">{t('previous')}</button><span>{t('page', { page, total: totalPages })}</span><button disabled={page === totalPages} onClick={() => updateQuery({ page: page + 1 })} type="button">{t('next')}</button></nav>}
    </section>
  </main>;
}
