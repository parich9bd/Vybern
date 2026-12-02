'use client';

import { useMemo, useSyncExternalStore } from 'react';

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

export function useWishlist(productId: string, namespace = 'catalog') {
  const store = useStore(namespace);
  const selected = useSyncExternalStore(store.subscribe, () => store.getSnapshot().includes(productId), () => false);
  return {
    selected,
    toggle() {
      const current = store.getSnapshot();
      store.write(selected ? current.filter((id) => id !== productId) : [...current, productId]);
    },
  };
}

/** Read the same persisted collection used by product-card heart controls. */
export function useWishlistItems(namespace = 'catalog') {
  const store = useStore(namespace);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_IDS);
}
