'use client';

import Link from 'next/link';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  decryptResultLocally,
  formatShortAddress,
} from '@/lib/crypto-client';
import type {
  ComputationType,
  DecryptedComputationResult,
  PublicListing,
  PurchaseRecord,
} from '@/lib/types';
import { useAppContext } from './AppProvider';

interface PurchaseModalProps {
  listing: PublicListing | null;
  onClose: () => void;
  onPurchaseComplete?: (record: PurchaseRecord) => void;
}

const COMPUTATION_LABELS: Record<ComputationType, string> = {
  count_rows: 'Count total records',
  sum_column: 'Sum numeric column',
  avg_column: 'Average numeric column',
  min_max_column: 'Min / Max bounds',
  extract_field: 'Extract field distribution',
  keyword_count: 'Count keyword occurrences',
};

export function PurchaseModal({
  listing,
  onClose,
  onPurchaseComplete,
}: PurchaseModalProps) {
  if (!listing) return null;
  return (
    <PurchaseModalContent
      key={listing.id}
      listing={listing}
      onClose={onClose}
      onPurchaseComplete={onPurchaseComplete}
    />
  );
}

function PurchaseModalContent({
  listing,
  onClose,
  onPurchaseComplete,
}: {
  listing: PublicListing;
  onClose: () => void;
  onPurchaseComplete?: (record: PurchaseRecord) => void;
}) {
  const {
    wallet,
    walletError,
    connectMetaMask,
    bindDemoWallet,
    activeKey,
    generateNewKeyPair,
    addPurchaseRecord,
    serverInfo,
  } = useAppContext();

  const defaultComp: ComputationType = listing.availableComputations.includes('sum_column')
    ? 'sum_column'
    : listing.availableComputations[0] || 'count_rows';

  const [computationType, setComputationType] = useState<ComputationType>(defaultComp);
  const [targetField, setTargetField] = useState(
    listing.schema.numericColumns[0] || listing.schema.columns[0] || ''
  );
  const [keyword, setKeyword] = useState('');
  const [txHashInput, setTxHashInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultRecord, setResultRecord] = useState<PurchaseRecord | null>(null);
  const [decrypted, setDecrypted] = useState<DecryptedComputationResult | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [generatingKey, setGeneratingKey] = useState(false);

  const needsNumericField =
    computationType === 'sum_column' ||
    computationType === 'avg_column' ||
    computationType === 'min_max_column';
  const needsAnyField = computationType === 'extract_field';
  const needsKeyword = computationType === 'keyword_count';

  const selectableColumns = needsNumericField
    ? listing.schema.numericColumns
    : listing.schema.columns;

  const handleGenerateKey = async () => {
    setGeneratingKey(true);
    setError(null);
    try {
      await generateNewKeyPair();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate browser key pair.');
    } finally {
      setGeneratingKey(false);
    }
  };

  const handlePayAndCompute = async () => {
    setError(null);

    if (!wallet) {
      setError('Connect MetaMask or bind a demo EVM address before paying.');
      return;
    }

    let keyToUse = activeKey;
    if (!keyToUse) {
      setGeneratingKey(true);
      try {
        keyToUse = await generateNewKeyPair();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to create RSA key pair.');
        setGeneratingKey(false);
        return;
      }
      setGeneratingKey(false);
    }

    if (needsKeyword && !keyword.trim()) {
      setError('Enter a keyword to search inside the encrypted dataset.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          buyerAddress: wallet.address,
          buyerPublicKeyJwk: keyToUse.publicKeyJwk,
          computation: {
            type: computationType,
            targetField: needsNumericField || needsAnyField ? targetField : undefined,
            keyword: needsKeyword ? keyword.trim() : undefined,
          },
          txHash: txHashInput.trim() || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Purchase verification failed.');
        return;
      }

      const record = data.purchase as PurchaseRecord;
      addPurchaseRecord(record);
      setResultRecord(record);
      onPurchaseComplete?.(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecryptNow = async () => {
    if (!resultRecord || !activeKey) return;
    setDecrypting(true);
    setError(null);
    try {
      const output = await decryptResultLocally(
        resultRecord.encryptedResultBase64,
        activeKey.privateKeyJwk
      );
      setDecrypted(output);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to decrypt result with the currently selected private key.'
      );
    } finally {
      setDecrypting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5">
          <div>
            <p className="text-xs text-slate-500">
              {listing.category}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono font-medium tabular-nums text-slate-900">
                {listing.priceTokens} {listing.tokenSymbol}
              </span>
            </p>
            <h2
              id="purchase-modal-title"
              className="mt-1 font-display text-xl font-semibold text-slate-950"
            >
              {listing.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close purchase modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 px-6 py-6">
          {!resultRecord ? (
            <>
              {/* Step 1: Wallet Binding */}
              <div className="space-y-3 border-b border-slate-100 pb-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <Wallet className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    01. Bind Buyer EVM Address
                  </div>
                  {wallet && (
                    <span className="font-mono text-xs text-emerald-700">
                      {formatShortAddress(wallet.address)} ({wallet.source})
                    </span>
                  )}
                </div>

                {!wallet ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => connectMetaMask().catch(() => {})}
                      className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
                    >
                      Connect MetaMask
                    </button>
                    <button
                      type="button"
                      onClick={bindDemoWallet}
                      className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Use Demo Address
                    </button>
                    {walletError && (
                      <p className="w-full text-xs text-red-700">{walletError}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    Your EVM address will be bound into the Primus zkTLS payment attestation receipt.
                  </p>
                )}
              </div>

              {/* Step 2: Buyer Public Key */}
              <div className="space-y-3 border-b border-slate-100 pb-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <KeyRound className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    02. Buyer RSA-OAEP-256 Public Key
                  </div>
                  {activeKey && (
                    <span className="font-mono text-xs text-slate-600">
                      fp: {activeKey.fingerprint}
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  Only the public key (JWK) is sent to the server. Your private key stays inside
                  browser storage so only you can decrypt the computation result.
                </p>

                <button
                  type="button"
                  onClick={handleGenerateKey}
                  disabled={generatingKey}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-50"
                >
                  {generatingKey
                    ? 'Generating RSA-2048 key pair…'
                    : activeKey
                    ? 'Generate New Key Pair'
                    : 'Generate Browser Key Pair'}
                </button>
              </div>

              {/* Step 3: Computation Selection */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                  <Lock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  03. Select Private Computation
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm">
                    <span className="text-xs font-medium text-slate-700">Computation</span>
                    <select
                      value={computationType}
                      onChange={(e) => {
                        const next = e.target.value as ComputationType;
                        setComputationType(next);
                        if (
                          next === 'sum_column' ||
                          next === 'avg_column' ||
                          next === 'min_max_column'
                        ) {
                          setTargetField(listing.schema.numericColumns[0] || '');
                        } else if (next === 'extract_field') {
                          setTargetField(listing.schema.columns[0] || '');
                        }
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      {listing.availableComputations.map((comp) => (
                        <option key={comp} value={comp}>
                          {COMPUTATION_LABELS[comp]}
                        </option>
                      ))}
                    </select>
                  </label>

                  {(needsNumericField || needsAnyField) && (
                    <label className="block space-y-1.5 text-sm">
                      <span className="text-xs font-medium text-slate-700">Target field</span>
                      <select
                        value={targetField}
                        onChange={(e) => setTargetField(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 focus:border-blue-700 focus:outline-none"
                      >
                        {selectableColumns.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {needsKeyword && (
                    <label className="block space-y-1.5 text-sm">
                      <span className="text-xs font-medium text-slate-700">Keyword</span>
                      <input
                        type="text"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="e.g. Rotterdam or active_high"
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                      />
                    </label>
                  )}
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-slate-700">
                    Payment transaction hash (optional — auto-generated in demo mode)
                  </span>
                  <input
                    type="text"
                    value={txHashInput}
                    onChange={(e) => setTxHashInput(e.target.value)}
                    placeholder="0x..."
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </label>

                <p className="text-xs text-slate-500">
                  Demo Simulation — server-side computation, not real FHE. Verification mode:{' '}
                  <span className="font-mono">
                    {serverInfo?.primusMode === 'live' ? 'Live Primus SDK' : 'MOCK_PRIMUS=true'}
                  </span>
                  .
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePayAndCompute}
                  disabled={submitting}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {submitting
                    ? 'Attesting & Computing…'
                    : `Pay ${listing.priceTokens} ${listing.tokenSymbol} & Request Computation`}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div>
                    <p className="text-sm font-semibold">
                      Payment attested and result encrypted for your public key
                    </p>
                    <p className="mt-1 font-mono text-xs text-emerald-900">
                      Attestation: {resultRecord.attestation.attestationId} · Mode:{' '}
                      {resultRecord.attestation.mode}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  Encrypted result ciphertext ({resultRecord.encryptedKeyAlgorithm})
                </p>
                <pre className="max-h-28 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700 break-all whitespace-pre-wrap">
                  {resultRecord.encryptedResultBase64.slice(0, 360)}…
                </pre>
              </div>

              {decrypted ? (
                <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-blue-950">
                    <Unlock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    Decrypted locally in your browser
                  </div>
                  <p className="text-sm text-slate-800">{decrypted.summary}</p>
                  <pre className="overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-900">
                    {JSON.stringify(decrypted.value, null, 2)}
                  </pre>
                  <p className="text-xs text-slate-500">{decrypted.simulationNotice}</p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDecryptNow}
                    disabled={decrypting}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Unlock className="h-4 w-4" aria-hidden="true" />
                    {decrypting ? 'Decrypting locally…' : 'Decrypt Result Locally'}
                  </button>
                  <span className="text-xs text-slate-500">
                    Uses private key fp:{' '}
                    <span className="font-mono">{activeKey?.fingerprint}</span>
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                <Link
                  href={`/verify?id=${encodeURIComponent(resultRecord.id)}`}
                  className="text-sm font-medium text-blue-700 hover:text-blue-900"
                >
                  Verify zkTLS attestation →
                </Link>
                <div className="flex items-center gap-3">
                  <Link
                    href="/purchases"
                    className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
                  >
                    Open My Purchases
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-10 items-center rounded-lg bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
