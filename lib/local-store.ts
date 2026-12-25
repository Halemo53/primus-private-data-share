'use client';

import type { StoredBuyerKeyBundle } from './crypto-client';
import type { PurchaseRecord } from './types';

const KEYS_STORAGE_KEY = 'primus_buyer_keys_v1';
const ACTIVE_KEY_STORAGE_KEY = 'primus_active_key_fp_v1';
const WALLET_STORAGE_KEY = 'primus_wallet_state_v1';
const PURCHASES_STORAGE_KEY = 'primus_purchases_cache_v1';
const LISTING_IDS_STORAGE_KEY = 'primus_created_listing_ids_v1';

export interface StoredWalletState {
  address: string;
  source: 'metamask' | 'demo';
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function loadKeyBundles(): StoredBuyerKeyBundle[] {
  return safeReadJson<StoredBuyerKeyBundle[]>(KEYS_STORAGE_KEY, []);
}

export function saveKeyBundle(bundle: StoredBuyerKeyBundle): StoredBuyerKeyBundle[] {
  const existing = loadKeyBundles().filter((b) => b.fingerprint !== bundle.fingerprint);
  const next = [bundle, ...existing].slice(0, 10);
  safeWriteJson(KEYS_STORAGE_KEY, next);
  safeWriteJson(ACTIVE_KEY_STORAGE_KEY, bundle.fingerprint);
  return next;
}

export function loadActiveKeyFingerprint(): string | null {
  return safeReadJson<string | null>(ACTIVE_KEY_STORAGE_KEY, null);
}

export function saveActiveKeyFingerprint(fingerprint: string): void {
  safeWriteJson(ACTIVE_KEY_STORAGE_KEY, fingerprint);
}

export function loadWalletState(): StoredWalletState | null {
  return safeReadJson<StoredWalletState | null>(WALLET_STORAGE_KEY, null);
}

export function saveWalletState(state: StoredWalletState | null): void {
  if (!state) {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(WALLET_STORAGE_KEY);
    }
    return;
  }
  safeWriteJson(WALLET_STORAGE_KEY, state);
}

export function loadCachedPurchases(): PurchaseRecord[] {
  return safeReadJson<PurchaseRecord[]>(PURCHASES_STORAGE_KEY, []);
}

export function saveCachedPurchase(purchase: PurchaseRecord): PurchaseRecord[] {
  const existing = loadCachedPurchases().filter((p) => p.id !== purchase.id);
  const next = [purchase, ...existing];
  safeWriteJson(PURCHASES_STORAGE_KEY, next);
  return next;
}

export function loadCreatedListingIds(): string[] {
  return safeReadJson<string[]>(LISTING_IDS_STORAGE_KEY, []);
}

export function saveCreatedListingId(id: string): string[] {
  const existing = loadCreatedListingIds().filter((item) => item !== id);
  const next = [id, ...existing];
  safeWriteJson(LISTING_IDS_STORAGE_KEY, next);
  return next;
}
