'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  generateBuyerRsaKeyPair,
  type StoredBuyerKeyBundle,
} from '@/lib/crypto-client';
import {
  loadActiveKeyFingerprint,
  loadCachedPurchases,
  loadCreatedListingIds,
  loadKeyBundles,
  loadWalletState,
  saveActiveKeyFingerprint,
  saveCachedPurchase,
  saveCreatedListingId,
  saveKeyBundle,
  saveWalletState,
  type StoredWalletState,
} from '@/lib/local-store';
import type { PurchaseRecord } from '@/lib/types';
import { connectInjectedWallet, createDemoWalletAddress } from '@/lib/wallet';

interface ServerInfo {
  serverRsaFingerprint: string;
  primusMode: 'simulated' | 'live';
  primusConfigured: boolean;
  primusNote: string;
}

interface AppContextValue {
  wallet: StoredWalletState | null;
  walletError: string | null;
  connectMetaMask: () => Promise<void>;
  bindDemoWallet: () => void;
  disconnectWallet: () => void;
  keyBundles: StoredBuyerKeyBundle[];
  activeKey: StoredBuyerKeyBundle | null;
  generateNewKeyPair: () => Promise<StoredBuyerKeyBundle>;
  selectKeyPair: (fingerprint: string) => void;
  importKeyBundle: (bundle: StoredBuyerKeyBundle) => void;
  purchases: PurchaseRecord[];
  addPurchaseRecord: (record: PurchaseRecord) => void;
  createdListingIds: string[];
  addCreatedListingId: (id: string) => void;
  serverInfo: ServerInfo | null;
  hydrated: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [wallet, setWallet] = useState<StoredWalletState | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [keyBundles, setKeyBundles] = useState<StoredBuyerKeyBundle[]>([]);
  const [activeFingerprint, setActiveFingerprint] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [createdListingIds, setCreatedListingIds] = useState<string[]>([]);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);

  useEffect(() => {
    let active = true;
    const savedWallet = loadWalletState();
    const savedKeys = loadKeyBundles();
    const savedFp = loadActiveKeyFingerprint();
    const savedPurchases = loadCachedPurchases();
    const savedListingIds = loadCreatedListingIds();

    Promise.resolve().then(() => {
      if (!active) return;
      setWallet(savedWallet);
      setKeyBundles(savedKeys);
      setActiveFingerprint(savedFp || savedKeys[0]?.fingerprint || null);
      setPurchases(savedPurchases);
      setCreatedListingIds(savedListingIds);
      setHydrated(true);
    });

    fetch('/api/server-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setServerInfo(data as ServerInfo);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const connectMetaMask = useCallback(async () => {
    setWalletError(null);
    try {
      const connected = await connectInjectedWallet();
      const next: StoredWalletState = {
        address: connected.address,
        source: 'metamask',
      };
      setWallet(next);
      saveWalletState(next);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : 'Unable to connect MetaMask wallet.'
      );
      throw err;
    }
  }, []);

  const bindDemoWallet = useCallback(() => {
    setWalletError(null);
    const next: StoredWalletState = {
      address: createDemoWalletAddress(),
      source: 'demo',
    };
    setWallet(next);
    saveWalletState(next);
  }, []);

  const disconnectWallet = useCallback(() => {
    setWalletError(null);
    setWallet(null);
    saveWalletState(null);
  }, []);

  const generateNewKeyPair = useCallback(async () => {
    const bundle = await generateBuyerRsaKeyPair();
    const updated = saveKeyBundle(bundle);
    setKeyBundles(updated);
    setActiveFingerprint(bundle.fingerprint);
    return bundle;
  }, []);

  const selectKeyPair = useCallback((fingerprint: string) => {
    setActiveFingerprint(fingerprint);
    saveActiveKeyFingerprint(fingerprint);
  }, []);

  const importKeyBundle = useCallback((bundle: StoredBuyerKeyBundle) => {
    const updated = saveKeyBundle(bundle);
    setKeyBundles(updated);
    setActiveFingerprint(bundle.fingerprint);
  }, []);

  const addPurchaseRecord = useCallback((record: PurchaseRecord) => {
    const updated = saveCachedPurchase(record);
    setPurchases(updated);
  }, []);

  const addCreatedListingId = useCallback((id: string) => {
    const updated = saveCreatedListingId(id);
    setCreatedListingIds(updated);
  }, []);

  const activeKey =
    keyBundles.find((b) => b.fingerprint === activeFingerprint) || keyBundles[0] || null;

  return (
    <AppContext.Provider
      value={{
        wallet,
        walletError,
        connectMetaMask,
        bindDemoWallet,
        disconnectWallet,
        keyBundles,
        activeKey,
        generateNewKeyPair,
        selectKeyPair,
        importKeyBundle,
        purchases,
        addPurchaseRecord,
        createdListingIds,
        addCreatedListingId,
        serverInfo,
        hydrated,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider.');
  }
  return ctx;
}
