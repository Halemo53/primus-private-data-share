'use client';

import { KeyRound, LogOut, Wallet } from 'lucide-react';
import { useState } from 'react';
import { formatShortAddress } from '@/lib/crypto-client';
import { useAppContext } from './AppProvider';

interface WalletToolbarProps {
  compact?: boolean;
}

export function WalletToolbar({ compact = false }: WalletToolbarProps) {
  const {
    wallet,
    walletError,
    connectMetaMask,
    bindDemoWallet,
    disconnectWallet,
    activeKey,
    generateNewKeyPair,
  } = useAppContext();

  const [busyKey, setBusyKey] = useState(false);
  const [busyWallet, setBusyWallet] = useState(false);

  const handleMetaMask = async () => {
    setBusyWallet(true);
    try {
      await connectMetaMask();
    } catch {
      // error is displayed in walletError
    } finally {
      setBusyWallet(false);
    }
  };

  const handleGenerateKey = async () => {
    setBusyKey(true);
    try {
      await generateNewKeyPair();
    } finally {
      setBusyKey(false);
    }
  };

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-slate-200 bg-white lg:flex-row lg:items-center lg:justify-between ${
        compact ? 'px-4 py-3' : 'px-5 py-4'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div className="flex items-center gap-2 text-slate-700">
          <Wallet className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span className="font-medium text-slate-900">Address:</span>
          {wallet ? (
            <span className="font-mono text-xs text-slate-700">
              {formatShortAddress(wallet.address)}
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-sans text-slate-500">
                {wallet.source === 'metamask' ? 'MetaMask' : 'Demo address'}
              </span>
            </span>
          ) : (
            <span className="text-slate-500">Not bound</span>
          )}
        </div>

        <div className="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />

        <div className="flex items-center gap-2 text-slate-700">
          <KeyRound className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span className="font-medium text-slate-900">Buyer key:</span>
          {activeKey ? (
            <span className="font-mono text-xs text-slate-700">
              {activeKey.fingerprint}
            </span>
          ) : (
            <span className="text-slate-500">Not generated</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!wallet ? (
          <>
            <button
              type="button"
              onClick={handleMetaMask}
              disabled={busyWallet}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {busyWallet ? 'Connecting…' : 'Connect MetaMask'}
            </button>
            <button
              type="button"
              onClick={bindDemoWallet}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Use Demo Address
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={disconnectWallet}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Unbind
          </button>
        )}

        <button
          type="button"
          onClick={handleGenerateKey}
          disabled={busyKey}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {busyKey ? 'Generating…' : activeKey ? 'Rotate RSA Key' : 'Generate RSA Key'}
        </button>
      </div>

      {walletError && (
        <p className="text-xs text-red-700 lg:hidden" role="alert">
          {walletError}
        </p>
      )}
    </div>
  );
}
