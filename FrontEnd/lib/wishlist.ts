'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { authenticatedRequest, getCsrfToken } from './auth-client';

const storageKey = 'vybern:wishlist';
const changeEvent = 'vybern:wishlist-change';
const EMPTY_IDS: readonly string[] = Object.freeze([]);

type WishlistStore = Readonly<{ getSnapshot: () => readonly string[]; subscribe: (onStoreChange: () => void) => () => void; write: (ids: readonly string[]) => void }>;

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

function useAuthenticatedWishlist(namespace: string) {
  const [authenticated, setAuthenticated] = useState(() => namespace === 'catalog' && Boolean(getCsrfToken()));
  const [items, setItems] = useState<readonly string[]>(EMPTY_IDS);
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
      const response = await authenticatedRequest<{ data: string[] }>('/wishlist');
      if (active) setItems(Object.freeze([...new Set(response.data)]));
    };
    void mergeAndLoad().catch(() => { if (active) setItems(EMPTY_IDS); });
    return () => { active = false; };
  }, [authenticated, namespace]);
  return { authenticated, items, setItems };
}

export function useWishlist(productId: string, namespace = 'catalog') {
  const store = useStore(namespace);
  const guestSelected = useSyncExternalStore(store.subscribe, () => store.getSnapshot().includes(productId), () => false);
  const { authenticated, items, setItems } = useAuthenticatedWishlist(namespace);
  const selected = authenticated ? items.includes(productId) : guestSelected;
  return {
    selected,
    async toggle() {
      if (authenticated) {
        const csrf = getCsrfToken();
        if (!csrf) return;
        await authenticatedRequest(`/wishlist/items/${encodeURIComponent(productId)}`, { method: selected ? 'DELETE' : 'PUT', headers: { 'x-csrf-token': csrf } });
        setItems((current) => selected ? current.filter((id) => id !== productId) : Object.freeze([...current, productId]));
        return;
      }
      const current = store.getSnapshot();
      store.write(guestSelected ? current.filter((id) => id !== productId) : [...current, productId]);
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
