"use client";
import { createLocalStore } from "./local-store";

export interface CartLine { id: string; qty: number }
const MAX_QTY = 10000;
const clamp = (n: number) => Math.min(Math.max(Math.floor(n) || 1, 1), MAX_QTY);

const cart = createLocalStore<CartLine[]>("enx.cart.v1", []);
export const useCart = cart.useStore;
export const cartActions = {
  add(id: string, qty = 1) {
    const cur = cart.get();
    const found = cur.find((l) => l.id === id);
    cart.set(found ? cur.map((l) => (l.id === id ? { ...l, qty: clamp(l.qty + qty) } : l)) : [...cur, { id, qty: clamp(qty) }]);
  },
  addMany(lines: CartLine[]) { lines.forEach((l) => cartActions.add(l.id, l.qty)); },
  setQty(id: string, qty: number) { cart.set(cart.get().map((l) => (l.id === id ? { ...l, qty: clamp(qty) } : l))); },
  remove(id: string) { cart.set(cart.get().filter((l) => l.id !== id)); },
  clear() { cart.set([]); },
};
export const cartCount = (lines: CartLine[]) => lines.length;

const favs = createLocalStore<string[]>("enx.favorites.v1", []);
export const useFavorites = favs.useStore;
export const favActions = {
  toggle(id: string) { const c = favs.get(); favs.set(c.includes(id) ? c.filter((x) => x !== id) : [...c, id]); },
  set: (ids: string[]) => favs.set(ids),
};

const kit = createLocalStore<CartLine[]>("enx.kit.v1", []);
export const useKit = kit.useStore;
export const kitActions = {
  add(id: string, qty = 1) {
    const cur = kit.get(); const f = cur.find((l) => l.id === id);
    kit.set(f ? cur.map((l) => (l.id === id ? { ...l, qty: clamp(l.qty + qty) } : l)) : [...cur, { id, qty: clamp(qty) }]);
  },
  setQty(id: string, qty: number) { kit.set(kit.get().map((l) => (l.id === id ? { ...l, qty: clamp(qty) } : l))); },
  remove(id: string) { kit.set(kit.get().filter((l) => l.id !== id)); },
  clear() { kit.set([]); },
};
