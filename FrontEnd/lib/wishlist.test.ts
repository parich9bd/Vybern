import { describe, expect, it } from 'vitest';
import { createWishlistStore } from './wishlist';

describe('wishlist store snapshots', () => {
  it('keeps each client snapshot reference stable until storage changes', () => {
    const memory = new Map<string, string>();
    const previousWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value) }, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => true } });
    try {
      const store = createWishlistStore('test');
      expect(store.getSnapshot()).toBe(store.getSnapshot());
      store.write(['aurelio']);
      expect(store.getSnapshot()).toBe(store.getSnapshot());
    } finally { Object.defineProperty(globalThis, 'window', { configurable: true, value: previousWindow }); }
  });
});
