'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AddressForm } from '@/components/account/AccountArea';
import { getAddresses, getProfile, type CustomerAddress, type CustomerOrder, type CustomerProfile } from '@/lib/account-client';
import { AuthApiError, getCurrentUser } from '@/lib/auth-client';
import { createCheckoutOrder, getShippingQuote, initiateCheckoutPayment, removeCommerceCartItem, settleMockPayment, useCommerceCart, type CheckoutPayment, type ShippingQuote } from '@/lib/cart-client';
import { productImageUrl } from '@/lib/catalog-client';
import { useToast } from '@/components/toast/ToastProvider';
import styles from './Checkout.module.css';

const money = (amount: number, locale: string, toman: string) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: amount % 10 === 0 ? 0 : 1 }).format(amount / 10)} ${toman}`;
const colourKey = (colour: string | null) => ({ 'champagne gold': 'champagneGold', champagne: 'champagneGold', 'midnight black': 'midnightBlack', black: 'midnightBlack', tortoiseshell: 'tortoiseshell', 'rose gold': 'roseGold', 'silver titanium': 'silverTitanium', 'espresso brown': 'espressoBrown', espresso: 'espressoBrown', ivory: 'ivory' }[colour?.trim().toLocaleLowerCase() ?? '']);
const legacyCopy = (locale: string) => locale === 'fa' ? { title: 'سبد شما نیاز به اصلاح دارد', body: 'برخی کالاهای قدیمی سبد با ارزی غیر از ریال قیمت‌گذاری شده‌اند و قابل پرداخت نیستند.', remove: 'حذف کالاهای ناسازگار', confirm: 'کالاهای ناسازگار از سبد حذف شوند؟ کالاهای با قیمت ریالی حفظ می‌شوند.', back: 'بازگشت به سبد' } : locale === 'de' ? { title: 'Ihre Tasche benötigt Aufmerksamkeit', body: 'Einige ältere Artikel in Ihrer Tasche sind nicht in IRR ausgezeichnet und können nicht bezahlt werden.', remove: 'Nicht kompatible Artikel entfernen', confirm: 'Nicht kompatible Artikel aus der Tasche entfernen? IRR-Artikel bleiben erhalten.', back: 'Zurück zur Tasche' } : { title: 'This bag needs attention', body: 'Some legacy items in your bag are not priced in IRR and cannot be checked out.', remove: 'Remove incompatible items', confirm: 'Remove incompatible items from your bag? IRR-priced items will be kept.', back: 'Return to bag' };

export function Checkout() {
  const locale = useLocale(); const t = useTranslations('Checkout'); const accountT = useTranslations('Account'); const toast = useToast();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null); const cart = useCommerceCart(locale, authenticated === true);
  const [profile, setProfile] = useState<CustomerProfile | null>(null); const [addresses, setAddresses] = useState<CustomerAddress[]>([]); const [selectedId, setSelectedId] = useState<string | null>(null); const [editing, setEditing] = useState<CustomerAddress | 'new' | null>(null);
  const [quote, setQuote] = useState<{ province: string; data: ShippingQuote } | null>(null); const [shippingError, setShippingError] = useState<{ province: string; message: string } | null>(null); const [discountCode, setDiscountCode] = useState(''); const [order, setOrder] = useState<CustomerOrder | null>(null); const [payment, setPayment] = useState<CheckoutPayment | null>(null); const [error, setError] = useState<string | null>(null); const [submitting, setSubmitting] = useState(false); const checkoutKey = useRef<string | null>(null);
  useEffect(() => { void getCurrentUser().then((user) => setAuthenticated(Boolean(user))).catch(() => setAuthenticated(false)); }, []);
  const apiError = useCallback((cause: unknown) => {
    const code = cause instanceof AuthApiError ? cause.code : 'REQUEST_FAILED';
    if (code === 'SHIPPING_CURRENCY_MISMATCH') return locale === 'fa' ? 'سبد شما کالایی قدیمی با ارزی غیر از ریال دارد. آن را حذف کرده و کالای قیمت‌گذاری‌شده با ریال اضافه کنید.' : locale === 'de' ? 'Ihre Tasche enthält einen älteren Artikel ohne IRR-Preis. Entfernen Sie ihn und fügen Sie einen Artikel mit IRR-Preis hinzu.' : 'Your bag contains a legacy non-IRR item. Remove it and add an IRR-priced item before checkout.';
    const known = ['SHIPPING_UNAVAILABLE', 'CURRENCY_UNSUPPORTED', 'CART_EMPTY', 'INSUFFICIENT_STOCK', 'ORDER_NOT_PAYABLE', 'PAYMENT_NOT_PAYABLE', 'PAYMENT_PROVIDER_UNAVAILABLE'];
    return t(`errors.${known.includes(code) ? code : 'REQUEST_FAILED'}`);
  }, [locale, t]);
  const loadAddresses = useCallback(() => { void Promise.all([getAddresses(), getProfile()]).then(([nextAddresses, nextProfile]) => { setAddresses(nextAddresses); setProfile(nextProfile); setSelectedId((current) => current && nextAddresses.some((item) => item.id === current) ? current : (nextAddresses.find((item) => item.isDefault) ?? nextAddresses[0])?.id ?? null); }).catch((cause) => setError(apiError(cause))); }, [apiError]);
  useEffect(() => { if (authenticated) loadAddresses(); }, [authenticated, loadAddresses]);
  const selected = addresses.find((address) => address.id === selectedId) ?? null;
  useEffect(() => { if (!selected) return; void getShippingQuote(selected.province).then((data) => { setQuote({ province: selected.province, data }); setShippingError(null); }).catch((cause) => setShippingError({ province: selected.province, message: apiError(cause) })); }, [apiError, selected]);
  const completeCheckout = async () => {
    if (!selected || !cart?.items.length || submitting) return;
    setError(null); setSubmitting(true);
    try {
      const created = order ?? await createCheckoutOrder(selected.id, discountCode, checkoutKey.current ?? (checkoutKey.current = crypto.randomUUID()));
      setOrder(created);
      const initiated = await initiateCheckoutPayment(created.id);
      setPayment(initiated);
      if (initiated.redirectUrl) window.location.assign(initiated.redirectUrl);
    } catch (cause) { setError(apiError(cause)); } finally { setSubmitting(false); }
  };
  const mockAction = async (action: 'success' | 'fail' | 'cancel') => {
    if (!payment || submitting) return; setSubmitting(true); setError(null);
    try { const next = await settleMockPayment(payment.id, action); setPayment(next); toast.success(t(`payment.${next.status.toLowerCase()}`)); }
    catch (cause) { setError(apiError(cause)); } finally { setSubmitting(false); }
  };
  const retry = async () => { if (!order || submitting) return; setSubmitting(true); setError(null); try { setPayment(await initiateCheckoutPayment(order.id)); } catch (cause) { setError(apiError(cause)); } finally { setSubmitting(false); } };

  if (authenticated === null || (authenticated && !cart)) return <main className={styles.state}>{t('loading')}</main>;
  if (!authenticated) return <main className={styles.state}><h1>{t('signInTitle')}</h1><p>{t('signInBody')}</p><Link href="/account">{t('signIn')}</Link></main>;
  if (!cart) return <main className={styles.state}>{t('loading')}</main>;
  if (!cart.items.length && !order) return <main className={styles.state}><h1>{t('emptyTitle')}</h1><Link href="/shop">{t('continueShopping')}</Link></main>;
  const incompatibleItems = cart.items.filter((item) => item.lineTotal.currency !== 'IRR');
  const recoverLegacyCart = async () => { if (!incompatibleItems.length || submitting || !window.confirm(legacyCopy(locale).confirm)) return; setSubmitting(true); setError(null); try { await Promise.all(incompatibleItems.map((item) => removeCommerceCartItem(locale, item.id))); toast.success(legacyCopy(locale).remove); } catch (cause) { setError(apiError(cause)); } finally { setSubmitting(false); } };
  if (!order && incompatibleItems.length) { const copy = legacyCopy(locale); return <main className={styles.state}><h1>{copy.title}</h1><p>{copy.body}</p><ul>{incompatibleItems.map((item) => <li key={item.id}>{item.product.name ?? item.product.slug}</li>)}</ul><div className={styles.recoveryActions}><button className={styles.primary} disabled={submitting} onClick={() => void recoverLegacyCart()} type="button">{copy.remove}</button><button onClick={() => window.history.back()} type="button">{copy.back}</button></div></main>; }
  const activeQuote = quote && quote.province === selected?.province ? quote.data : null;
  const activeShippingError = shippingError && shippingError.province === selected?.province ? shippingError.message : null;
  const displayedSubtotal = order?.subtotal.amountMinor ?? cart.subtotal.amountMinor; const displayedShipping = order?.shipping.amountMinor ?? activeQuote?.price.amountMinor; const displayedDiscount = order?.discount.amountMinor ?? 0; const displayedTotal = order?.total.amountMinor ?? (displayedShipping === undefined ? undefined : displayedSubtotal + displayedShipping);
  const addressInitial = editing === 'new' ? { firstName: profile?.firstName ?? '', lastName: profile?.lastName ?? '', phone: profile?.phone ?? '', addressLine1: '', addressLine2: '', city: '', province: 'Tehran', postalCode: '', isDefault: !addresses.length } : editing && { ...editing, addressLine2: editing.addressLine2 ?? undefined };
  const paymentStatus = payment?.status.toLowerCase();
  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}><section className={styles.formColumn}><p className={styles.eyebrow}>VYBERN / {t('eyebrow')}</p><h1>{t('title')}</h1>{error && <p className={styles.error} role="alert">{error}</p>}
    {paymentStatus === 'succeeded' ? <section className={styles.result}><h2>{t('successTitle')}</h2><p>{t('orderReference', { id: order?.id.slice(-8).toUpperCase() ?? '' })}</p><p>{t('payment.succeeded')}</p><div><Link href={`/account/orders/${order?.id}`}>{t('viewOrder')}</Link><Link href="/shop">{t('continueShopping')}</Link></div></section> : <>
    <section className={styles.section}><div className={styles.sectionHeading}><h2>{t('delivery')}</h2>{addresses.length > 0 && <button onClick={() => setEditing('new')} type="button">{t('addNew')}</button>}</div>{!addresses.length && !editing && <button className={styles.primary} onClick={() => setEditing('new')} type="button">{t('addDeliveryAddress')}</button>}{addresses.map((address) => <label className={`${styles.address} ${selectedId === address.id ? styles.selected : ''}`} key={address.id}><input checked={selectedId === address.id} name="address" onChange={() => setSelectedId(address.id)} type="radio" /><span><strong>{address.firstName} {address.lastName}</strong><small>{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ''}<br />{address.city}, {address.province} · {address.postalCode}</small></span><button onClick={(event) => { event.preventDefault(); setEditing(address); }} type="button">{accountT('edit')}</button></label>)}{addressInitial && <AddressForm initial={addressInitial} onClose={() => setEditing(null)} onSaved={(address) => { setEditing(null); setSelectedId(address.id); loadAddresses(); toast.success(accountT('saved')); }} />}</section>
    <section className={styles.section}><h2>{t('shipping')}</h2>{activeShippingError ? <p className={styles.shippingError} role="alert">{activeShippingError}</p> : selected && !activeQuote && <p>{t('calculating')}</p>}{activeQuote && <p className={styles.method}><strong>{activeQuote.method.toLocaleLowerCase() === 'standard' ? (locale === 'fa' ? 'ارسال استاندارد' : locale === 'de' ? 'Standardversand' : 'Standard delivery') : activeQuote.method}</strong><span>{t('deliveryDays', { count: activeQuote.estimatedDays })} · {money(activeQuote.price.amountMinor, locale, t('toman'))}</span></p>}</section>
    <section className={styles.section}><h2>{t('paymentMethod')}</h2><p className={styles.method}><strong>{t('mockPayment')}</strong><span>{t('mockPaymentDescription')}</span></p></section>
    <section className={styles.section}><h2>{t('discount')}</h2><label className={styles.discount}><input disabled={Boolean(order)} onChange={(event) => setDiscountCode(event.target.value)} placeholder={t('discountPlaceholder')} value={discountCode} /></label></section>
    {payment && paymentStatus !== 'succeeded' && <section className={styles.paymentPanel}><h2>{t('paymentStatus')}</h2><p>{t(`payment.${paymentStatus === 'pending' ? 'pending' : paymentStatus ?? 'failed'}`)}</p>{paymentStatus === 'pending' ? <div><button className={styles.primary} disabled={submitting} onClick={() => void mockAction('success')} type="button">{t('confirmMock')}</button><button disabled={submitting} onClick={() => void mockAction('fail')} type="button">{t('failMock')}</button><button disabled={submitting} onClick={() => void mockAction('cancel')} type="button">{t('cancelMock')}</button></div> : paymentStatus === 'failed' ? <button className={styles.primary} disabled={submitting} onClick={() => void retry()} type="button">{t('retry')}</button> : <Link href={`/account/orders/${order?.id}`}>{t('viewOrder')}</Link>}</section>}
    {!payment && <button className={styles.primary} disabled={!selected || !activeQuote || submitting} onClick={() => void completeCheckout()} type="button">{submitting ? t('processing') : t('placeOrder')}</button>}</>}</section>
    <aside className={styles.summary}><h2>{t('orderSummary')}</h2>{(order?.items ?? cart.items).map((item) => { const image = 'image' in item.product ? item.product.image : null; const key = colourKey(item.variant.colour); const variant = key ? t(`colours.${key}`) : item.variant.colour ?? item.variant.name; return <div className={styles.lineItem} key={item.id}>{image && <Image alt="" height={64} src={productImageUrl(image.url)} unoptimized width={64} />}<span>{item.product.name}<small>{variant} · {item.quantity}</small></span><strong>{money(item.lineTotal.amountMinor, locale, t('toman'))}</strong></div>; })}<dl><div><dt>{t('subtotal')}</dt><dd>{money(displayedSubtotal, locale, t('toman'))}</dd></div><div><dt>{t('shipping')}</dt><dd>{displayedShipping === undefined ? '—' : money(displayedShipping, locale, t('toman'))}</dd></div>{displayedDiscount > 0 && <div><dt>{t('discount')}</dt><dd>−{money(displayedDiscount, locale, t('toman'))}</dd></div>}<div className={styles.total}><dt>{t('total')}</dt><dd>{displayedTotal === undefined ? '—' : money(displayedTotal, locale, t('toman'))}</dd></div></dl><small>{t('authoritativeTotals')}</small></aside></main>;
}
