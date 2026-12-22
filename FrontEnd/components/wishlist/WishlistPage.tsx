'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ProductCard } from '@/components/product/ProductCard';
import { HeartIcon } from '@/components/layout/icons';
import { useWishlistProducts } from '@/lib/wishlist';
import styles from './WishlistPage.module.css';

export function WishlistPage() {
  const locale = useLocale() as 'en' | 'fa' | 'de';
  const t = useTranslations('Wishlist');
  const { products, loading, error } = useWishlistProducts();
  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}><header><p>{t('eyebrow')}</p><h1>{t('title')}</h1><span>{t('description')}</span></header>{loading ? <p role="status">{t('description')}</p> : error ? <section className={styles.empty}><HeartIcon /><h2>{t('emptyTitle')}</h2><p role="alert">{t('emptyBody')}</p><Link href="/shop">{t('continueShopping')}</Link></section> : products.length ? <section aria-label={t('title')} className={styles.grid}>{products.map((product) => <ProductCard key={product.id} mode="wishlist" product={product} />)}</section> : <section className={styles.empty}><HeartIcon /><h2>{t('emptyTitle')}</h2><p>{t('emptyBody')}</p><Link href="/shop">{t('continueShopping')}</Link></section>}</main>;
}
