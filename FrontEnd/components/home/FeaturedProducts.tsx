'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { getFeaturedCatalog, productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import { addCommerceCartItem } from '@/lib/cart-client';
import { useWishlist } from '@/lib/wishlist';
import { useToast } from '@/components/toast/ToastProvider';
import { BagIcon, CheckIcon, GlassesIcon } from '@/components/layout/icons';
import styles from './FeaturedProducts.module.css';
import { useStorefrontCms } from '@/lib/storefront-cms';

function formatPrice(amountMinor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

function HeartIcon({ selected }: Readonly<{ selected: boolean }>) {
  return <svg aria-hidden="true" fill={selected ? 'currentColor' : 'none'} viewBox="0 0 24 24"><path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z" /></svg>;
}

function FeaturedCard({ locale, product }: Readonly<{ locale: string; product: CatalogProduct }>) {
  const t = useTranslations('FeaturedProducts');
  const toast = useToast();
  const { selected: wished, toggle } = useWishlist(product.id);
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants.find((variant) => variant.available)?.id ?? product.variants[0]?.id ?? '');
  const [isAdding, setIsAdding] = useState(false);
  const [wasAdded, setWasAdded] = useState(false);
  const selectedVariant = product.variants.find((variant) => variant.id === selectedVariantId);
  const primaryImage = product.images[0];
  const secondaryImage = product.images[1];
  const productName = product.name ?? 'VYBERN';
  const imageAlt = primaryImage?.altText?.[locale as 'en' | 'fa' | 'de'] ?? primaryImage?.alt ?? productName;

  const addToBag = async () => {
    if (!selectedVariant?.available || !primaryImage || isAdding) return;
    setIsAdding(true);
    try {
      await addCommerceCartItem(locale, { productId: product.id, productName, image: productImageUrl(primaryImage.url), variantId: selectedVariant.id, variantLabel: selectedVariant.colour ?? selectedVariant.name, unitPriceMinor: selectedVariant.price.amountMinor });
      setWasAdded(true);
      toast.success(t('addedToBagToast', { name: productName }));
      window.setTimeout(() => setWasAdded(false), 1600);
    } catch {
      toast.error(t('addToBagError'));
    } finally {
      setIsAdding(false);
    }
  };

  const toggleWishlist = async () => {
    try {
      await toggle();
      toast.success(t(wished ? 'removedFromWishlistToast' : 'addedToWishlistToast', { name: productName }));
    } catch {
      toast.error(t('addToBagError'));
    }
  };

  return <article className={styles.card} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <div className={styles.image}>
      <Link aria-label={t('viewProduct', { name: productName })} className={styles.imageLink} href={`/${locale}/shop/${product.slug}`}>
        {primaryImage ? <Image alt={imageAlt} className={styles.primaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(primaryImage.url)} unoptimized /> : <span>{t('imageUnavailable')}</span>}
        {secondaryImage && <Image alt="" aria-hidden="true" className={styles.secondaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(secondaryImage.url)} unoptimized />}
      </Link>
      <div className={styles.cardActions}>
        {product.tryOn.available && <Link aria-label={t('virtualTryOn', { name: productName })} className={styles.tryOn} href={`/${locale}/virtual-try-on?product=${encodeURIComponent(product.id)}`} title={t('virtualTryOn', { name: productName })}><GlassesIcon /></Link>}
        <button aria-label={wished ? t('removeFromWishlist', { name: productName }) : t('addToWishlist', { name: productName })} aria-pressed={wished} className={styles.wishlist} onClick={() => void toggleWishlist()} type="button"><HeartIcon selected={wished} /></button>
      </div>
    </div>
    <div className={styles.meta}>
      <p>{product.category.name ?? product.category.slug}</p>
      <h3><Link href={`/${locale}/shop/${product.slug}`}>{productName}</Link></h3>
      <div aria-label={t('colourOptions')} className={styles.swatches}>{product.variants.map((variant) => <button aria-label={t('selectColour', { colour: variant.colour ?? variant.name })} aria-pressed={variant.id === selectedVariantId} className={styles.swatch} key={variant.id} onClick={() => setSelectedVariantId(variant.id)} style={{ '--swatch-colour': '#c8a76b' } as CSSProperties} title={variant.colour ?? variant.name} type="button"><span>{(variant.colour ?? variant.name).slice(0, 1)}</span></button>)}</div>
      <span className={styles.colourName}>{selectedVariant?.colour ?? selectedVariant?.name}</span>
      <div className={styles.price}>{selectedVariant && <strong>{formatPrice(selectedVariant.price.amountMinor, selectedVariant.price.currency, locale)}</strong>}<span className={selectedVariant?.available ? styles.available : styles.soldOut}>{selectedVariant?.available ? t('available') : t('soldOut')}</span></div>
      <button aria-describedby={`purchase-hint-${product.id}`} className={`${styles.purchaseAction} ${selectedVariant?.available ? styles.purchaseActionActive : ''} ${wasAdded ? styles.purchaseActionAdded : ''}`} disabled={!selectedVariant?.available || !primaryImage || isAdding} onClick={() => void addToBag()} type="button"><span className={styles.purchaseActionLabel}>{isAdding ? t('addingToBag') : wasAdded ? t('addedToBag') : selectedVariant?.available ? t('addToBag') : t('soldOut')}</span><span aria-hidden="true" className={styles.purchaseActionIcon}>{wasAdded ? <CheckIcon /> : <BagIcon />}</span></button>
      <span aria-live="polite" className={styles.visuallyHidden}>{isAdding ? t('addingToBag') : wasAdded ? t('addedToBag') : ''}</span>
      <span className={styles.visuallyHidden} id={`purchase-hint-${product.id}`}>{selectedVariant?.available ? t('demoPurchaseHint') : t('soldOutHint')}</span>
    </div>
  </article>;
}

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

  return <section aria-labelledby="featured-products-heading" className={styles.section} dir="ltr"><header className={styles.header} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{section?.ctaLabel ?? t('eyebrow')}</p><h2 id="featured-products-heading">{section?.heading ?? t('title')}</h2><span>{section?.body ?? t('description')}</span></header>{state === 'loading' && <p className={styles.state}>{t('loading')}</p>}{state === 'error' && <p className={styles.state}>{t('unavailable')}</p>}{state === 'ready' && (products.length ? <div className={styles.grid}>{products.map((product) => <FeaturedCard key={product.id} locale={locale} product={product} />)}</div> : <p className={styles.state}>{t('empty')}</p>)}<Link className={styles.explore} href={section?.ctaHref ?? `/${locale}/shop`}>{section?.ctaLabel ?? t('exploreAll')} <span aria-hidden="true">→</span></Link></section>;
}
