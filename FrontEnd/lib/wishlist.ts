'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { authenticatedRequest, getCsrfToken } from './auth-client';
import { getCatalog, type CatalogProduct } from './catalog-client';

const storageKey = 'vybern:wishlist';
const changeEvent = 'vybern:wishlist-change';
const EMPTY_IDS: readonly string[] = Object.freeze([]);

type WishlistStore = Readonly<{ getSnapshot: () => readonly string[]; subscribe: (onStoreChange: () => void) => () => void; write: (ids: readonly string[]) => void }>;
type AuthenticatedWishlistSnapshot = Readonly<{ items: readonly string[]; products: readonly CatalogProduct[] }>;
type AuthenticatedWishlistStore = Readonly<{ getSnapshot: () => AuthenticatedWishlistSnapshot; subscribe: (onStoreChange: () => void) => () => void; write: (snapshot: AuthenticatedWishlistSnapshot) => void }>;
const EMPTY_AUTHENTICATED_SNAPSHOT: AuthenticatedWishlistSnapshot = Object.freeze({ items: EMPTY_IDS, products: Object.freeze([]) });
const authenticatedStores = new Map<string, AuthenticatedWishlistStore>();

function parseIds(raw: string | null): readonly string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value) && value.every((item) => typeof item === 'string') ? Object.freeze([...new Set(value)]) : EMPTY_IDS;
  } catch { return EMPTY_IDS; }
}

/** JSON.parse must not create a fresh useSyncExternalStore snapshot on each read. */
export function createWishlistStore(namespace = 'catalog'): WishlistStore {
  const key = `${storageKey}:${namespace}`;
  const eventName = `${changeEvent}:${namespace}`;
  let cachedRaw: string | null | undefined;
  let cachedIds: readonly string[] = EMPTY_IDS;
  const getSnapshot = () => {
    if (typeof window === 'undefined') return EMPTY_IDS;
    const raw = window.localStorage.getItem(key);
    if (raw !== cachedRaw) { cachedRaw = raw; cachedIds = parseIds(raw); }
    return cachedIds;
  };
  return {
    getSnapshot,
    subscribe(onStoreChange) {
      window.addEventListener('storage', onStoreChange);
      window.addEventListener(eventName, onStoreChange);
      return () => { window.removeEventListener('storage', onStoreChange); window.removeEventListener(eventName, onStoreChange); };
    },
    write(ids) {
      const next = JSON.stringify([...new Set(ids)]);
      window.localStorage.setItem(key, next);
      cachedRaw = next;
      cachedIds = parseIds(next);
      window.dispatchEvent(new Event(eventName));
    },
  };
}

function useStore(namespace: string) { return useMemo(() => createWishlistStore(namespace), [namespace]); }

function authenticatedWishlistStore(namespace: string): AuthenticatedWishlistStore {
  const existing = authenticatedStores.get(namespace);
  if (existing) return existing;
  let snapshot = EMPTY_AUTHENTICATED_SNAPSHOT;
  const subscribers = new Set<() => void>();
  const store: AuthenticatedWishlistStore = {
    getSnapshot: () => snapshot,
    subscribe(onStoreChange) { subscribers.add(onStoreChange); return () => subscribers.delete(onStoreChange); },
    write(next) {
      snapshot = Object.freeze({ items: Object.freeze([...new Set(next.items)]), products: Object.freeze([...next.products]) });
      subscribers.forEach((subscriber) => subscriber());
    },
  };
  authenticatedStores.set(namespace, store);
  return store;
}

function useAuthenticatedWishlist(namespace: string) {
  const [authenticated, setAuthenticated] = useState(() => namespace === 'catalog' && Boolean(getCsrfToken()));
  const store = useMemo(() => authenticatedWishlistStore(namespace), [namespace]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_AUTHENTICATED_SNAPSHOT);
  useEffect(() => {
    const refresh = () => setAuthenticated(namespace === 'catalog' && Boolean(getCsrfToken()));
    window.addEventListener('vybern:auth-change', refresh);
    return () => window.removeEventListener('vybern:auth-change', refresh);
  }, [namespace]);
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    const mergeAndLoad = async () => {
      const guest = createWishlistStore(namespace).getSnapshot();
      // PUT is set semantics, so a lost response is safe to retry on the next load.
      await Promise.all(guest.map((productId) => authenticatedRequest(`/wishlist/items/${encodeURIComponent(productId)}`, { method: 'PUT', headers: { 'x-csrf-token': getCsrfToken() ?? '' } })));
      if (guest.length) createWishlistStore(namespace).write([]);
      const response = await authenticatedRequest<{ data: string[]; products: CatalogProduct[] }>(`/wishlist?locale=${encodeURIComponent(document.documentElement.lang || 'en')}`);
      if (active) store.write({ items: response.data, products: response.products });
    };
    void mergeAndLoad().catch(() => { if (active) store.write(EMPTY_AUTHENTICATED_SNAPSHOT); });
    return () => { active = false; };
  }, [authenticated, namespace, store]);
  return { authenticated, ...snapshot, store };
}

export function useWishlist(productId: string, namespace = 'catalog') {
  const guestStore = useStore(namespace);
  const guestSelected = useSyncExternalStore(guestStore.subscribe, () => guestStore.getSnapshot().includes(productId), () => false);
  const { authenticated, items, store: authenticatedStore } = useAuthenticatedWishlist(namespace);
  const selected = authenticated ? items.includes(productId) : guestSelected;
  return {
    selected,
    async toggle() {
      if (authenticated) {
        const csrf = getCsrfToken();
        if (!csrf) return;
        const previous = authenticatedStore.getSnapshot();
        const wasSelected = previous.items.includes(productId);
        authenticatedStore.write({ items: wasSelected ? previous.items.filter((id) => id !== productId) : [...previous.items, productId], products: wasSelected ? previous.products.filter((product) => product.id !== productId) : previous.products });
        try {
          await authenticatedRequest(`/wishlist/items/${encodeURIComponent(productId)}`, { method: wasSelected ? 'DELETE' : 'PUT', headers: { 'x-csrf-token': csrf } });
        } catch (error) {
          authenticatedStore.write(previous);
          throw error;
        }
        return;
      }
      const current = guestStore.getSnapshot();
      guestStore.write(guestSelected ? current.filter((id) => id !== productId) : [...current, productId]);
    },
  };
}

/** Read the same persisted collection used by product-card heart controls. */
export function useWishlistItems(namespace = 'catalog') {
  const store = useStore(namespace);
  const guestItems = useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_IDS);
  const { authenticated, items } = useAuthenticatedWishlist(namespace);
  return authenticated ? items : guestItems;
}

export function useWishlistProducts(namespace = 'catalog') {
  const store = useStore(namespace);
  const guestIds = useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_IDS);
  const { authenticated, products } = useAuthenticatedWishlist(namespace);
  const [guestProducts, setGuestProducts] = useState<readonly CatalogProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (authenticated || !guestIds.length) return;
    let active = true;
    void Promise.resolve().then(() => { if (active) { setLoading(true); setError(null); } });
    void getCatalog(document.documentElement.lang || 'en', { ids: [...guestIds] }, 'recommended', 1).then((result) => {
      const byId = new Map(result.data.map((product) => [product.id, product]));
      if (active) setGuestProducts(guestIds.flatMap((id) => { const product = byId.get(id); return product ? [product] : []; }));
    }).catch(() => { if (active) setError('WISHLIST_LOAD_FAILED'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authenticated, guestIds]);
  return { products: authenticated ? products : guestIds.length ? guestProducts : [], loading: !authenticated && guestIds.length > 0 && loading, error: !authenticated && guestIds.length ? error : null };
}
