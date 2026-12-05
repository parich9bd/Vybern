'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getCatalog, productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import { addDemoCartItem, useDemoCart } from '@/lib/demo-cart';
import { demoAccessories, type DemoAccessoryColour, type DemoAccessoryKey } from '@/lib/demo-accessories';
import { useWishlist } from '@/lib/wishlist';
import { useToast } from '@/components/toast/ToastProvider';
import { BagIcon, CheckIcon } from '@/components/layout/icons';
import styles from './AccessoriesShowcase.module.css';
import { useStorefrontCms } from '@/lib/storefront-cms';

gsap.registerPlugin(ScrollTrigger);

type Variant = Readonly<{ id: string; label: string; swatch?: string; amountMinor: number; originalAmountMinor?: number; available: boolean }>;
type Accessory = Readonly<{ id: string; name: string; description?: string; image: string; imagePosition: string; variants: readonly Variant[]; demo: boolean; href?: string }>;

function price(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value / 100);
}

function formatDiscount(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(value / 100);
}

function HeartIcon({ selected }: Readonly<{ selected: boolean }>) {
  return <svg aria-hidden="true" fill={selected ? 'currentColor' : 'none'} viewBox="0 0 24 24"><path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z" /></svg>;
}

function AccessoryCard({ accessory, locale }: Readonly<{ accessory: Accessory; locale: string }>) {
  const t = useTranslations('AccessoriesShowcase');
  const featuredT = useTranslations('FeaturedProducts');
  const toast = useToast();
  const { selected: wished, toggle } = useWishlist(accessory.id, accessory.demo ? 'demo-accessories' : 'catalog');
  const [variantId, setVariantId] = useState(accessory.variants.find((item) => item.available)?.id ?? accessory.variants[0]?.id ?? '');
  const [isAdding, setIsAdding] = useState(false);
  const [wasAdded, setWasAdded] = useState(false);
  const cart = useDemoCart();
  const variant = accessory.variants.find((item) => item.id === variantId);
  const quantity = accessory.demo && variant ? cart.find((item) => item.key === `${accessory.id}:${variant.id}`)?.quantity ?? 0 : 0;
  const discount = variant?.originalAmountMinor && variant.originalAmountMinor > variant.amountMinor ? Math.round((1 - variant.amountMinor / variant.originalAmountMinor) * 100) : null;

  const add = () => {
    if (!accessory.demo || !variant?.available || isAdding) return;
    setIsAdding(true);
    try {
      addDemoCartItem({ productId: accessory.id, productName: accessory.name, image: accessory.image, variantId: variant.id, variantLabel: variant.label, unitPriceMinor: variant.amountMinor });
      setWasAdded(true);
      toast.success(t('addedToBagToast', { name: accessory.name }));
      window.setTimeout(() => setWasAdded(false), 1600);
    } catch {
      toast.error(t('addToBagError'));
    } finally {
      window.setTimeout(() => setIsAdding(false), 180);
    }
  };
  const toggleWishlistWithToast = () => {
    toggle();
    toast.success(t(wished ? 'removedFromWishlistToast' : 'addedToWishlistToast', { name: accessory.name }));
  };

  const label = accessory.demo ? (isAdding ? t('adding') : wasAdded ? t('added') : t('addToBag')) : t('viewProduct');
  return <article className={styles.card} data-accessory-card>
    <div className={styles.cardImage}>
      {accessory.href ? <Link aria-label={t('viewProductLabel', { name: accessory.name })} href={accessory.href}><Image alt="" aria-hidden="true" className={styles.primaryImage} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 22vw" src={accessory.image} style={{ objectPosition: accessory.imagePosition }} unoptimized /></Link> : <Image alt={t('demoImageAlt', { name: accessory.name })} className={styles.primaryImage} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 30vw, 22vw" src={accessory.image} style={{ objectPosition: accessory.imagePosition }} />}
      {discount !== null && <span className={styles.discountMeter} style={{ '--discount-level': `${discount}%` } as CSSProperties}><span className={styles.discountFill} /><span className={styles.discountLabel}>−{formatDiscount(discount, locale)}</span><span className={styles.discountOffer}>{featuredT('offer')}</span></span>}
      <div className={styles.wishlistTab}><button aria-label={wished ? t('removeFromWishlist', { name: accessory.name }) : t('addToWishlist', { name: accessory.name })} aria-pressed={wished} className={styles.wishlist} onClick={toggleWishlistWithToast} type="button"><HeartIcon selected={wished} /></button></div>
    </div>
    <div className={styles.cardMeta} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <p className={styles.category}>{t('eyebrow')}</p><h3>{accessory.href ? <Link href={accessory.href}>{accessory.name}</Link> : accessory.name}</h3>{accessory.description && <p className={styles.description}>{accessory.description}</p>}
      <div aria-label={t('colourOptions')} className={styles.swatches}>{accessory.variants.map((item) => <button aria-label={t('selectColour', { colour: item.label })} aria-pressed={item.id === variantId} className={styles.swatch} key={item.id} onClick={() => setVariantId(item.id)} style={{ '--swatch': item.swatch ?? '#c8a76b' } as CSSProperties} type="button" />)}</div><span className={styles.colourName}>{variant?.label}</span>
      <div className={styles.pricing}><strong>{variant && price(variant.amountMinor, locale)}</strong>{variant?.originalAmountMinor && <del>{price(variant.originalAmountMinor, locale)}</del>}<span className={variant?.available ? styles.available : styles.soldOut}>{variant?.available ? quantity ? t('inBag', { count: quantity }) : t('available') : t('soldOut')}</span></div>
      {accessory.demo ? <button className={styles.action} disabled={!variant?.available || isAdding} onClick={add} type="button"><span>{label}</span>{wasAdded ? <CheckIcon aria-hidden="true" /> : <BagIcon aria-hidden="true" />}</button> : <Link className={styles.action} href={accessory.href ?? `/${locale}/shop`}><span>{label}</span><BagIcon aria-hidden="true" /></Link>}
    </div>
  </article>;
}

function realAccessories(products: readonly CatalogProduct[], locale: string): Accessory[] {
  return products.map((product) => ({ id: product.id, name: product.name ?? 'VYBERN', description: product.description ?? undefined, image: product.images[0] ? productImageUrl(product.images[0].url) : '/images/accessories/campaign.webp', imagePosition: 'center', demo: false, href: `/${locale}/shop/${product.slug}`, variants: product.variants.map((item) => ({ id: item.sku, label: item.colour ?? item.name, amountMinor: item.price.amountMinor, available: item.available })) }));
}

type AccessoriesShowcaseProps = Readonly<{
  limit?: number;
}>;

export function AccessoriesShowcase({ limit = 2 }: AccessoriesShowcaseProps) {
  const t = useTranslations('AccessoriesShowcase');
  const locale = useLocale();
  const root = useRef<HTMLElement>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const { section: cms } = useStorefrontCms(locale, 'home.accessories');
  const cards: Accessory[] = products.length ? realAccessories(products, locale) : demoAccessories.map((item) => ({ ...item, name: t(`products.${item.key satisfies DemoAccessoryKey}.name`), description: t(`products.${item.key satisfies DemoAccessoryKey}.description`), imagePosition: 'center', demo: true, variants: item.variants.map((variant) => ({ ...variant, label: t(`colours.${variant.colour satisfies DemoAccessoryColour}`) })) }));
  const visibleCards = cards.slice(0, limit);

  useEffect(() => {
    let active = true;
    getCatalog(locale, 'accessories', 'newest', 1).then((result) => { if (active) { setProducts(result.data); setState('ready'); } }).catch(() => { if (active) setState('ready'); });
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
      gsap.set(cards, { y: 18 });
      gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 75%', toggleActions: 'play none none reverse' } })
        .to(heading, { autoAlpha: 1, y: 0, duration: 0.65, ease: 'power3.out' })
        .to(capsule, { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power3.out' }, '<0.12')
        .to(cards, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.1, ease: 'power2.out' }, '<0.2');
    }, section);
    return () => context.revert();
  }, [locale, state]);

  return <section aria-labelledby="accessories-showcase-title" className={styles.section} ref={root}>
    <div className={styles.composition}>
      <div className={styles.shopArea} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
        <header className={styles.heading} data-accessories-heading>
          <p>{cms?.ctaLabel ?? t('eyebrow')}</p><h2 id="accessories-showcase-title">{cms?.heading ?? t('title')}</h2><span>{cms?.body ?? t('description')}</span>
          {products.length === 0 && state === 'ready' && <small>{t('previewCollection')}</small>}
        </header>
        <div className={styles.grid} aria-busy={state === 'loading'}>{visibleCards.map((accessory) => <AccessoryCard accessory={accessory} key={accessory.id} locale={locale} />)}</div>
        <Link className={styles.exploreMore} href={cms?.ctaHref ?? `/${locale}/shop?category=accessories`}>
          <span>{cms?.ctaLabel ?? t('exploreMore')}</span><span aria-hidden="true" className={styles.exploreArrow}>↗</span>
        </Link>
      </div>
      <figure className={styles.capsuleArea} data-accessories-capsule dir={locale === 'fa' ? 'rtl' : 'ltr'}>
        <div className={styles.capsule}><Image alt={cms?.heading ?? t('campaignImageAlt')} fill sizes="(max-width: 760px) 72vw, 30vw" src={cms?.imageUrl ?? "/images/accessories/campaign.webp"} unoptimized={Boolean(cms?.imageUrl)} /></div>
        <figcaption className={styles.capsuleCaption}>{t('imageCaption')}</figcaption>
      </figure>
    </div>
  </section>;
}
