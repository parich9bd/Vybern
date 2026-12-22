'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import gsap from 'gsap';
import { addCommerceCartItem } from '@/lib/cart-client';
import { productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import { useWishlist } from '@/lib/wishlist';
import { BagIcon, CheckIcon, GlassesIcon, HeartIcon, HeartOffIcon } from '@/components/layout/icons';
import { useToast } from '@/components/toast/ToastProvider';
import styles from './ProductCard.module.css';

type Locale = 'en' | 'fa' | 'de';
export type ProductRatingPreview = Readonly<{
  average: number;
  count: number;
  reviews: ReadonlyArray<Readonly<{ id: string; name: string; rating: number }>>;
}>;

type ProductCardProps = Readonly<{ product: CatalogProduct; mode?: 'catalogue' | 'wishlist'; reviewPreview?: ProductRatingPreview }>;

const colourDetails: Record<string, { swatch: string; key: string }> = {
  'champagne gold': { swatch: '#c9a466', key: 'champagneGold' },
  champagne: { swatch: '#c9a466', key: 'champagneGold' },
  'midnight black': { swatch: '#191817', key: 'midnightBlack' },
  black: { swatch: '#191817', key: 'midnightBlack' },
  tortoiseshell: { swatch: 'linear-gradient(135deg, #442719 0 26%, #bf8040 27% 48%, #6f401f 49% 72%, #d2a569 73%)', key: 'tortoiseshell' },
  'rose gold': { swatch: '#c78e7d', key: 'roseGold' },
  'silver titanium': { swatch: 'linear-gradient(135deg, #d5d4ce, #878985)', key: 'silverTitanium' },
  'espresso brown': { swatch: '#40251b', key: 'espressoBrown' },
  espresso: { swatch: '#40251b', key: 'espressoBrown' },
  ivory: { swatch: '#e8dfca', key: 'ivory' },
};

function detailForColour(value: string | null) {
  return value ? colourDetails[value.trim().toLocaleLowerCase()] : undefined;
}

function formatPrice(amountMinor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

export function ProductCard({ product, mode = 'catalogue', reviewPreview }: ProductCardProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations('ProductCard');
  const reviewT = useTranslations('FeaturedProducts');
  const toast = useToast();
  const { selected: wished, toggle } = useWishlist(product.id);
  const firstVariant = useMemo(() => product.variants.find((variant) => variant.available) ?? product.variants[0], [product.variants]);
  const [selectedVariantId, setSelectedVariantId] = useState(firstVariant?.id ?? '');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const reviewPanel = useRef<HTMLElement>(null);

  const variant = product.variants.find((item) => item.id === selectedVariantId) ?? firstVariant;
  const primaryImage = product.images[0];
  const secondaryImage = product.images[1];
  const productName = product.name ?? t('untitledProduct');
  const price = variant?.price ?? product.price;
  const originalPrice = price.originalAmountMinor ?? price.amountMinor;
  const discounted = price.amountMinor < originalPrice;
  const available = Boolean(variant?.available);
  const tryOnEligible = available && product.tryOn.available;
  const href = `/${locale}/shop/${product.slug}`;
  const imageAlt = primaryImage?.altText?.[locale] ?? primaryImage?.alt ?? productName;

  useEffect(() => {
    const panel = reviewPanel.current;
    if (!reviewsOpen || !panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bubbles = gsap.utils.toArray<HTMLElement>('[data-demo-review]', panel);
    if (!bubbles.length) return;
    const context = gsap.context(() => {
      gsap.fromTo(bubbles, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, duration: 0.36, ease: 'power2.out', stagger: 0.12, y: 0 });
    }, panel);
    return () => context.revert();
  }, [reviewsOpen]);

  const localisedColour = (value: string | null, fallback: string) => {
    const detail = detailForColour(value);
    return detail ? t(`colours.${detail.key}`) : value ?? fallback;
  };

  const addToBag = async () => {
    if (!variant || !available || !primaryImage || adding) return;
    setAdding(true);
    try {
      await addCommerceCartItem(locale, { productId: product.id, productName, image: productImageUrl(primaryImage.url), variantId: variant.id, variantLabel: localisedColour(variant.colour, variant.name), unitPriceMinor: variant.price.amountMinor });
      setAdded(true);
      toast.success(t('addedToBagToast', { name: productName }));
      window.setTimeout(() => setAdded(false), 1600);
    } catch {
      toast.error(t('addToBagError'));
    } finally {
      setAdding(false);
    }
  };

  const toggleWishlist = async () => {
    try {
      await toggle();
      toast.success(t(wished ? 'removedFromWishlistToast' : 'addedToWishlistToast', { name: productName }));
    } catch {
      toast.error(t('wishlistError'));
    }
  };

  return <article className={styles.card} data-product-card dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <div className={styles.media}>
      <Link aria-label={t('viewProduct', { name: productName })} className={styles.imageLink} href={href}>
        {primaryImage ? <>
          <Image alt={imageAlt} className={styles.primaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(primaryImage.url)} unoptimized />
          {secondaryImage && <Image alt="" aria-hidden="true" className={styles.secondaryImage} fill sizes="(max-width: 620px) 50vw, (max-width: 960px) 50vw, 33vw" src={productImageUrl(secondaryImage.url)} unoptimized />}
        </> : <span className={styles.imageUnavailable}>{t('imageUnavailable')}</span>}
      </Link>
      {discounted && <span className={styles.discount}>−{Math.round((1 - price.amountMinor / originalPrice) * 100)}%</span>}
      {mode === 'wishlist' ? <button aria-label={t('removeFromWishlist', { name: productName })} className={styles.removeWishlist} onClick={() => void toggleWishlist()} type="button"><HeartOffIcon /><span>{t('remove')}</span></button> : <button aria-label={wished ? t('removeFromWishlist', { name: productName }) : t('addToWishlist', { name: productName })} aria-pressed={wished} className={styles.wishlist} onClick={() => void toggleWishlist()} type="button"><HeartIcon fill={wished ? 'currentColor' : 'none'} /></button>}
    </div>
    <div className={styles.meta}>
      <p className={styles.category}>{product.category.name ?? product.category.slug}</p>
      <h2><Link href={href}>{productName}</Link></h2>
      {reviewPreview && <div className={styles.ratingWrap} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setReviewsOpen(false); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); setReviewsOpen(false); } }} onMouseEnter={() => setReviewsOpen(true)} onMouseLeave={() => setReviewsOpen(false)}>
        <button aria-controls={`preview-reviews-${product.id}`} aria-expanded={reviewsOpen} aria-label={reviewT('ratingButtonLabel', { name: productName, rating: reviewPreview.average, count: reviewPreview.count })} className={styles.ratingButton} onClick={() => setReviewsOpen((open) => window.matchMedia('(hover: none), (pointer: coarse)').matches ? !open : true)} onFocus={() => setReviewsOpen(true)} type="button">
          <span aria-hidden="true" className={styles.ratingStar}>★</span><span>{new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(reviewPreview.average)}</span><span className={styles.ratingCount}>({new Intl.NumberFormat(locale).format(reviewPreview.count)})</span>
        </button>
        {reviewsOpen && <section aria-label={reviewT('reviewPanelLabel', { name: productName })} className={styles.reviewPanel} id={`preview-reviews-${product.id}`} ref={reviewPanel} role="region">
          <p>{reviewT('previewReviews')}</p>
          {reviewPreview.reviews.map((review) => <article className={styles.reviewBubble} data-demo-review key={review.id}><span aria-label={reviewT('reviewStarLabel', { rating: review.rating })} className={styles.reviewStars}>{'★'.repeat(review.rating)}</span><q>{reviewT(`reviews.${review.id}`)}</q><cite>— {review.name}</cite></article>)}
          <small>{reviewT('demoReviewsNotice')}</small>
        </section>}
      </div>}
      {product.variants.length > 0 && <><div aria-label={t('colourOptions')} className={styles.swatches}>{product.variants.map((item) => {
        const detail = detailForColour(item.colour);
        const label = localisedColour(item.colour, item.name);
        return <button aria-label={t('selectColour', { colour: label })} aria-pressed={item.id === variant?.id} className={styles.swatch} key={item.id} onClick={() => setSelectedVariantId(item.id)} style={detail ? { '--swatch-colour': detail.swatch } as CSSProperties : undefined} title={label} type="button"><span className={detail ? styles.swatchFill : styles.swatchUnknown} /></button>;
      })}</div><span className={styles.colourName}>{localisedColour(variant?.colour ?? null, variant?.name ?? '')}</span></>}
      <div className={styles.priceRow}><span><strong>{formatPrice(price.amountMinor, price.currency, locale)}</strong>{discounted && <del>{formatPrice(originalPrice, price.currency, locale)}</del>}</span><span className={available ? styles.available : styles.soldOut}>{available ? t('available') : t('soldOut')}</span></div>
      {tryOnEligible && <Link aria-label={t('virtualTryOn', { name: productName })} className={styles.tryOn} href={`/${locale}/virtual-try-on?product=${encodeURIComponent(product.id)}`}><GlassesIcon /><span>{t('tryOn')}</span></Link>}
      <button className={styles.addToBag} disabled={!available || !primaryImage || adding} onClick={() => void addToBag()} type="button"><span>{adding ? t('addingToBag') : added ? t('addedToBag') : available ? t('addToBag') : t('soldOut')}</span>{added ? <CheckIcon /> : <BagIcon />}</button>
    </div>
  </article>;
}
