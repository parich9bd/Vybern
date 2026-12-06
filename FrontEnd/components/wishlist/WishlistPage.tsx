'use client';

import Image from 'next/image';
import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { demoCatalog } from '@/lib/demo-catalog';
import { addCommerceCartItem } from '@/lib/cart-client';
import { productImageUrl, type CatalogProduct } from '@/lib/catalog-client';
import { useWishlist, useWishlistItems } from '@/lib/wishlist';
import { BagIcon, HeartIcon } from '@/components/layout/icons';
import { useToast } from '@/components/toast/ToastProvider';
import styles from './WishlistPage.module.css';

function price(product: CatalogProduct, locale: string) {
  const value = product.variants.find((item) => item.available)?.price ?? product.price;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency, maximumFractionDigits: 0 }).format(value.amountMinor / 100);
}

function WishlistCard({ product }: { product: CatalogProduct }) {
  const locale = useLocale() as 'en' | 'fa' | 'de';
  const t = useTranslations('Wishlist');
  const toast = useToast();
  const namespace = product.source === 'demo-accessory' ? 'demo-accessories' : 'demo';
  const { toggle } = useWishlist(product.id, namespace);
  const variant = product.variants.find((item) => item.available) ?? product.variants[0];
  const image = product.images[0];
  const href = product.category.slug === 'accessories' ? `/shop?category=accessories` : `/shop/${product.slug}`;
  const add = async () => {
    if (!variant?.available || !image) return;
    await addCommerceCartItem(locale, { productId: product.id, productName: product.name ?? 'VYBERN', image: productImageUrl(image.url), variantId: variant.id, variantLabel: variant.colour ?? variant.name, unitPriceMinor: variant.price.amountMinor });
  };
  const removeFromWishlist = () => {
    toggle();
    toast.success(t('removedFromWishlistToast', { name: product.name ?? 'VYBERN' }));
  };
  return <article className={styles.card}>
    <Link aria-label={t('viewProduct', { name: product.name ?? 'VYBERN' })} className={styles.image} href={href}>{image && <Image alt={image.altText?.[locale] ?? image.alt ?? product.name ?? ''} fill sizes="(max-width: 650px) 100vw, 33vw" src={productImageUrl(image.url)} unoptimized />}</Link>
    <div className={styles.meta}><p>{product.category.name ?? product.category.slug}</p><h2><Link href={href}>{product.name}</Link></h2><strong>{price(product, locale)}</strong><span className={variant?.available ? styles.available : styles.soldOut}>{variant?.available ? t('available') : t('soldOut')}</span>
      <div className={styles.actions}><button aria-label={t('remove', { name: product.name ?? 'VYBERN' })} className={styles.remove} onClick={removeFromWishlist} type="button"><HeartIcon />{t('removeAction')}</button><button disabled={!variant?.available} onClick={add} type="button"><BagIcon />{t('addToBag')}</button></div>
    </div>
  </article>;
}

export function WishlistPage() {
  const locale = useLocale() as 'en' | 'fa' | 'de';
  const t = useTranslations('Wishlist');
  const catalog = useWishlistItems();
  const demo = useWishlistItems('demo');
  const accessories = useWishlistItems('demo-accessories');
  const products = useMemo(() => {
    const ids = new Set([...catalog, ...demo, ...accessories]);
    return demoCatalog(locale).filter((product) => ids.has(product.id));
  }, [accessories, catalog, demo, locale]);
  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}><header><p>{t('eyebrow')}</p><h1>{t('title')}</h1><span>{t('description')}</span></header>{products.length ? <section aria-label={t('title')} className={styles.grid}>{products.map((product) => <WishlistCard key={product.id} product={product} />)}</section> : <section className={styles.empty}><HeartIcon /><h2>{t('emptyTitle')}</h2><p>{t('emptyBody')}</p><Link href="/shop">{t('continueShopping')}</Link></section>}</main>;
}
