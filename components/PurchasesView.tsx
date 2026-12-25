'use client';

import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  decryptResultLocally,
  formatShortAddress,
  type StoredBuyerKeyBundle,
} from '@/lib/crypto-client';
import type { DecryptedComputationResult, PurchaseRecord } from '@/lib/types';
import { useAppContext } from './AppProvider';
import { Logo } from './Logo';
import { SimulationNotice } from './SimulationNotice';
import { WalletToolbar } from './WalletToolbar';

export function PurchasesView() {
  const {
    wallet,
    keyBundles,
    activeKey,
    purchases: cachedPurchases,
    importKeyBundle,
    hydrated,
  } = useAppContext();

  const [serverPurchases, setServerPurchases] = useState<PurchaseRecord[]>([]);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, DecryptedComputationResult>
  >({});
  const [decryptErrors, setDecryptErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const url = wallet?.address
      ? `/api/purchases?buyer=${encodeURIComponent(wallet.address)}`
      : '/api/purchases';

    fetch(url)
      .then((res) => (res.ok ? res.json() : { purchases: [] }))
      .then((data) => {
        setServerPurchases((data.purchases || []) as PurchaseRecord[]);
      })
      .catch(() => {});
  }, [wallet?.address, hydrated]);

  // Merge server purchases and localStorage cache (deduped by purchase id)
  const mergedPurchases = (() => {
    const map = new Map<string, PurchaseRecord>();
    for (const p of serverPurchases) map.set(p.id, p);
    for (const p of cachedPurchases) map.set(p.id, p);
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  })();

  const handleDecrypt = async (purchase: PurchaseRecord) => {
    setBusyId(purchase.id);
    setDecryptErrors((prev) => {
      const next = { ...prev };
      delete next[purchase.id];
      return next;
    });

    try {
      const matchingKey =
        keyBundles.find((k) => k.fingerprint === purchase.buyerPublicKeyFingerprint) ||
        activeKey;

      if (!matchingKey) {
        throw new Error(
          `Private key (fp: ${purchase.buyerPublicKeyFingerprint}) is not stored in this browser. Import your backup JSON key file to decrypt.`
        );
      }

      const result = await decryptResultLocally(
        purchase.encryptedResultBase64,
        matchingKey.privateKeyJwk
      );
      setDecryptedMap((prev) => ({ ...prev, [purchase.id]: result }));
    } catch (err) {
      setDecryptErrors((prev) => ({
        ...prev,
        [purchase.id]:
          err instanceof Error
            ? err.message
            : 'Decryption failed — matching private key required.',
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyProof = async (purchase: PurchaseRecord) => {
    const json = JSON.stringify(purchase.attestation, null, 2);
    await navigator.clipboard.writeText(json);
    setCopiedId(purchase.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExportActiveKey = () => {
    if (!activeKey) return;
    const blob = new Blob([JSON.stringify(activeKey, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `primus-buyer-key-${activeKey.fingerprint}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportKeyFile = (file: File) => {
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StoredBuyerKeyBundle;
        if (!parsed.fingerprint || !parsed.publicKeyJwk || !parsed.privateKeyJwk) {
          throw new Error('Invalid key bundle format.');
        }
        importKeyBundle(parsed);
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'Unable to import key bundle.'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-6 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Logo size={32} showText={false} variant="light" />
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
              My Purchases
            </h1>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Inspect your encrypted computation receipts and decrypt results locally inside
            your browser using your Web Crypto RSA-OAEP-256 private key.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeKey && (
            <button
              type="button"
              onClick={handleExportActiveKey}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Active Key
            </button>
          )}
          <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Import Key JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportKeyFile(file);
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      <WalletToolbar compact />

      {importError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          {importError}
        </div>
      )}

      {mergedPurchases.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-950">
            No encrypted purchases yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Purchase a computation from the marketplace to receive an RSA-encrypted result and
            a verifiable Primus zkTLS receipt.
          </p>
          <Link
            href="/marketplace"
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-slate-950 px-5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Browse Marketplace
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {mergedPurchases.map((purchase) => {
            const decrypted = decryptedMap[purchase.id];
            const errMsg = decryptErrors[purchase.id];
            const hasMatchingKey = keyBundles.some(
              (k) => k.fingerprint === purchase.buyerPublicKeyFingerprint
            );

            return (
              <article
                key={purchase.id}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-500">
                      {purchase.category}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {purchase.priceTokens} {purchase.tokenSymbol}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      {new Date(purchase.createdAt).toLocaleString()}
                    </p>
                    <h2 className="font-display text-xl font-semibold text-slate-950">
                      {purchase.listingTitle}
                    </h2>
                    <p className="text-sm text-slate-700">
                      Computation: <span className="font-medium">{purchase.computationLabel}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Buyer:{' '}
                      <span className="font-mono text-slate-700">
                        {formatShortAddress(purchase.buyerAddress)}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      Required key fp:{' '}
                      <span className="font-mono text-slate-700">
                        {purchase.buyerPublicKeyFingerprint}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      {hasMatchingKey ? (
                        <span className="text-emerald-700">Key present locally</span>
                      ) : (
                        <span className="text-amber-700">Key missing locally</span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyProof(purchase)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      {copiedId === purchase.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          Copied Proof
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy zkTLS Proof
                        </>
                      )}
                    </button>

                    <Link
                      href={`/verify?id=${encodeURIComponent(purchase.id)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify Proof
                    </Link>

                    {!decrypted && (
                      <button
                        type="button"
                        onClick={() => handleDecrypt(purchase)}
                        disabled={busyId === purchase.id}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                        {busyId === purchase.id ? 'Decrypting…' : 'Decrypt Locally'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Encrypted ciphertext preview */}
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 lg:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">
                      Encrypted result envelope ({purchase.encryptedKeyAlgorithm})
                    </p>
                    <pre className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-600 break-all whitespace-pre-wrap">
                      {purchase.encryptedResultBase64.slice(0, 420)}…
                    </pre>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">
                      {decrypted
                        ? 'Decrypted output (local browser memory only)'
                        : 'Output status'}
                    </p>
                    {decrypted ? (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5">
                        <p className="text-xs font-medium text-blue-950">
                          {decrypted.summary}
                        </p>
                        <pre className="mt-2 max-h-40 overflow-auto rounded border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-900">
                          {JSON.stringify(decrypted.value, null, 2)}
                        </pre>
                      </div>
                    ) : (
                      <div className="flex h-[108px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-500">
                        <Lock className="mb-1.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                        Ciphertext locked to buyer public key{' '}
                        <span className="font-mono text-slate-700">
                          {purchase.buyerPublicKeyFingerprint}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {errMsg && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
                  >
                    {errMsg}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <SimulationNotice />
    </div>
  );
}
