'use client';

import { useEffect, useState } from 'react';
import { AuthApiError, authenticatedRequest, getCsrfToken } from './auth-client';
import { addDemoCartItem, readDemoCart, type DemoCartItem } from './demo-cart';

export type CommerceCartItem = Readonly<{ id: string; quantity: number; available: boolean; product: { id: string; slug: string; name: string | null; image: { url: string; alt: string | null } | null }; variant: { id: string; sku: string; name: string; colour: string | null }; unitPrice: { amountMinor: number; currency: string | null }; lineTotal: { amountMinor: number; currency: string | null } }>;
export type CommerceCart = Readonly<{ items: CommerceCartItem[]; totalItemCount: number; subtotal: { amountMinor: number; currency: string | null } }>;
export type CheckoutPayment = Readonly<{ id: string; status: string; redirectUrl?: string }>;
export type ShippingQuote = Readonly<{ method: string; price: { amountMinor: number; currency: 'IRR' }; estimatedDays: number }>;

const cartEvent = 'vybern:commerce-cart-change';
const guestCartIdKey = 'vybern:cart:guest-id';
const dispatch = () => window.dispatchEvent(new Event(cartEvent));
const path = (locale: string) => `/cart?locale=${encodeURIComponent(locale)}`;

function csrfHeaders() {
  const token = getCsrfToken();
  if (!token) throw new AuthApiError('CSRF_MISSING', 'Session verification is unavailable', 403);
  return { 'x-csrf-token': token };
}

export async function getCommerceCart(locale: string): Promise<CommerceCart> {
  return (await authenticatedRequest<{ data: CommerceCart }>(path(locale))).data;
}

async function mutateCart(locale: string, request: RequestInit): Promise<CommerceCart> {
  const response = await authenticatedRequest<{ data: CommerceCart }>(path(locale).replace('/cart?', '/cart/items?'), request);
  dispatch();
  return response.data;
}

export async function addCommerceCartItem(locale: string, item: Omit<DemoCartItem, 'key' | 'quantity'>): Promise<void> {
  if (!getCsrfToken()) {
    addDemoCartItem(item);
    return;
  }
  try {
    await mutateCart(locale, { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ variantId: item.variantId, quantity: 1 }) });
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error;
    addDemoCartItem(item);
  }
}

export async function updateCommerceCartItem(locale: string, itemId: string, quantity: number): Promise<CommerceCart> {
  const response = await authenticatedRequest<{ data: CommerceCart }>(`/cart/items/${encodeURIComponent(itemId)}?locale=${encodeURIComponent(locale)}`, { method: 'PATCH', headers: csrfHeaders(), body: JSON.stringify({ quantity }) });
  dispatch();
  return response.data;
}

export async function removeCommerceCartItem(locale: string, itemId: string): Promise<CommerceCart> {
  const response = await authenticatedRequest<{ data: CommerceCart }>(`/cart/items/${encodeURIComponent(itemId)}?locale=${encodeURIComponent(locale)}`, { method: 'DELETE', headers: csrfHeaders() });
  dispatch();
  return response.data;
}

/** Creates a server-reserved order and initiates, but never settles, its payment. */
export async function beginCheckout(shippingAddressId: string): Promise<CheckoutPayment> {
  const headers = { ...csrfHeaders(), 'idempotency-key': crypto.randomUUID() };
  const order = await authenticatedRequest<{ data: { id: string } }>('/orders', { method: 'POST', headers, body: JSON.stringify({ shippingAddressId }) });
  const payment = await authenticatedRequest<{ data: CheckoutPayment; redirectUrl?: string }>('/payments', { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ orderId: order.data.id }) });
  return { ...payment.data, ...(payment.redirectUrl ? { redirectUrl: payment.redirectUrl } : {}) };
}

export async function getShippingQuote(province: string): Promise<ShippingQuote> {
  return (await authenticatedRequest<{ data: ShippingQuote }>('/shipping/quote', {
    method: 'POST', body: JSON.stringify({ province, currency: 'IRR' }),
  })).data;
}

export async function createCheckoutOrder(shippingAddressId: string, discountCode?: string, idempotencyKey = crypto.randomUUID()) {
  const headers = { ...csrfHeaders(), 'idempotency-key': idempotencyKey };
  return (await authenticatedRequest<{ data: import('./account-client').CustomerOrder }>('/orders', {
    method: 'POST', headers, body: JSON.stringify({ shippingAddressId, ...(discountCode?.trim() ? { discountCode: discountCode.trim() } : {}) }),
  })).data;
}

export async function initiateCheckoutPayment(orderId: string): Promise<CheckoutPayment> {
  const response = await authenticatedRequest<{ data: CheckoutPayment; redirectUrl?: string }>('/payments', {
    method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ orderId }),
  });
  return { ...response.data, ...(response.redirectUrl ? { redirectUrl: response.redirectUrl } : {}) };
}

export async function settleMockPayment(paymentId: string, action: 'success' | 'fail' | 'cancel'): Promise<CheckoutPayment> {
  return (await authenticatedRequest<{ data: CheckoutPayment }>(`/payments/${encodeURIComponent(paymentId)}/mock`, {
    method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ action }),
  })).data;
}

function guestCartId(): string {
  const existing = window.localStorage.getItem(guestCartIdKey);
  if (existing) return existing;
  const id = crypto.randomUUID().replace(/-/g, '');
  window.localStorage.setItem(guestCartIdKey, id);
  return id;
}

/** The server records the stable guest-cart ID in the same transaction as its items. */
export async function mergeGuestCart(locale: string): Promise<void> {
  const items = readDemoCart();
  if (!items.length) return;
  await authenticatedRequest<{ data: CommerceCart }>(`/cart/merge?locale=${encodeURIComponent(locale)}`, { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ guestCartId: guestCartId(), items: items.map(({ variantId, quantity }) => ({ variantId, quantity })) }) });
  window.localStorage.removeItem('vybern:cart:demo');
  window.localStorage.removeItem(guestCartIdKey);
  dispatch();
}

export function useCommerceCart(locale: string, authenticated: boolean) {
  const [cart, setCart] = useState<CommerceCart | null>(null);
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    const refresh = () => { void getCommerceCart(locale).then((next) => { if (active) setCart(next); }).catch(() => { if (active) setCart(null); }); };
    refresh(); window.addEventListener(cartEvent, refresh);
    return () => { active = false; window.removeEventListener(cartEvent, refresh); };
  }, [authenticated, locale]);
  return cart;
}
