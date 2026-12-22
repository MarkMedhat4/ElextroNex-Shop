"use client";
import { useSyncExternalStore } from "react";

/** Tiny persistent store on localStorage with cross-tab sync. Safe against blocked storage. */
export function createLocalStore<T>(key: string, initial: T) {
  let cache: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  function load() {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) cache = JSON.parse(raw) as T;
    } catch { /* storage unavailable or corrupt: keep initial */ }
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      try { cache = e.newValue ? (JSON.parse(e.newValue) as T) : initial; } catch { cache = initial; }
      listeners.forEach((l) => l());
    });
  }
  const subscribe = (l: () => void) => { load(); listeners.add(l); return () => listeners.delete(l); };
  const getSnapshot = () => { load(); return cache; };
  const set = (next: T) => {
    cache = next;
    try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
    listeners.forEach((l) => l());
  };
  const useStore = () => useSyncExternalStore(subscribe, getSnapshot, () => initial);
  return { useStore, get: getSnapshot, set };
}
