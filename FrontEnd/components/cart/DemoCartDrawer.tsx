'use client';

import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { demoCartItemCount, demoCartSubtotal, removeDemoCartItem, setDemoCartItemQuantity, useDemoCart } from '@/lib/demo-cart';
import { removeCommerceCartItem, updateCommerceCartItem, useCommerceCart } from '@/lib/cart-client';
import styles from './DemoCartDrawer.module.css';

type DemoCartDrawerProps = Readonly<{ authenticated: boolean; isOpen: boolean; onClose: () => void }>;

export function DemoCartDrawer({ authenticated, isOpen, onClose }: DemoCartDrawerProps) {
  const t = useTranslations('DemoCart');
  const locale = useLocale();
  const items = useDemoCart();
  const commerceCart = useCommerceCart(locale, authenticated);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const total = authenticated ? (commerceCart?.subtotal.amountMinor ?? 0) : demoCartSubtotal(items);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currency = authenticated ? commerceCart?.subtotal.currency ?? 'EUR' : 'EUR';
  const formatPrice = (amountMinor: number, itemCurrency?: string | null) => new Intl.NumberFormat(locale, { style: 'currency', currency: itemCurrency ?? currency ?? 'EUR', maximumFractionDigits: 0 }).format(amountMinor / 100);
  const count = authenticated ? (commerceCart?.totalItemCount ?? 0) : demoCartItemCount(items);

  return <>
    <button aria-label={t('close')} className={styles.backdrop} onClick={onClose} type="button" />
    <aside aria-label={t('title')} aria-modal="true" className={styles.drawer} role="dialog">
      <header><div><p>{t('previewLabel')}</p><h2>{t('title')}</h2></div><button aria-label={t('close')} onClick={onClose} ref={closeButtonRef} type="button">×</button></header>
      {authenticated ? (!commerceCart ? <p className={styles.empty}>{t('loading')}</p> : commerceCart.items.length === 0 ? <p className={styles.empty}>{t('empty')}</p> : <div className={styles.items}>{commerceCart.items.map((item) => <article className={styles.item} key={item.id}><div><h3>{item.product.name}</h3><p>{item.variant.colour ?? item.variant.name}</p><strong>{formatPrice(item.unitPrice.amountMinor, item.unitPrice.currency)}</strong></div><div className={styles.itemActions}><div aria-label={t('quantity')} className={styles.quantity}><button aria-label={t('decreaseQuantity', { name: item.product.name ?? 'VYBERN' })} onClick={() => item.quantity === 1 ? void removeCommerceCartItem(locale, item.id) : void updateCommerceCartItem(locale, item.id, item.quantity - 1)} type="button">−</button><span>{item.quantity}</span><button aria-label={t('increaseQuantity', { name: item.product.name ?? 'VYBERN' })} disabled={!item.available} onClick={() => void updateCommerceCartItem(locale, item.id, item.quantity + 1)} type="button">+</button></div><button className={styles.remove} onClick={() => void removeCommerceCartItem(locale, item.id)} type="button">{t('removeItem')}</button></div></article>)}</div>) : (items.length === 0 ? <p className={styles.empty}>{t('empty')}</p> : <div className={styles.items}>{items.map((item) => <article className={styles.item} key={item.key}><div><h3>{item.productName}</h3><p>{item.variantLabel}</p><strong>{formatPrice(item.unitPriceMinor)}</strong></div><div className={styles.itemActions}><div aria-label={t('quantity')} className={styles.quantity}><button aria-label={t('decreaseQuantity', { name: item.productName })} onClick={() => setDemoCartItemQuantity(item.key, item.quantity - 1)} type="button">−</button><span>{item.quantity}</span><button aria-label={t('increaseQuantity', { name: item.productName })} onClick={() => setDemoCartItemQuantity(item.key, item.quantity + 1)} type="button">+</button></div><button className={styles.remove} onClick={() => removeDemoCartItem(item.key)} type="button">{t('removeItem')}</button></div></article>)}</div>)}
      <footer><div><span>{t('subtotal')}</span><strong>{formatPrice(total)}</strong></div><button disabled type="button">{t('checkoutUnavailable')}</button><small>{t('notice')}</small><span className={styles.count}>{t('itemCount', { count })}</span></footer>
    </aside>
  </>;
}
