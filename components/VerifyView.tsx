'use client';

import {
  CheckCircle2,
  FileJson,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { PurchaseRecord, VerificationResult } from '@/lib/types';
import { useAppContext } from './AppProvider';
import { Logo } from './Logo';
import { SimulationNotice } from './SimulationNotice';

export function VerifyView() {
  const searchParams = useSearchParams();
  const targetPurchaseId = searchParams.get('id');
  const { purchases, hydrated } = useAppContext();

  const [rawJson, setRawJson] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !targetPurchaseId) return;
    let active = true;

    const localMatch = purchases.find((p) => p.id === targetPurchaseId);
    if (localMatch) {
      Promise.resolve().then(() => {
        if (active) setRawJson(JSON.stringify(localMatch.attestation, null, 2));
      });
      return () => {
        active = false;
      };
    }

    fetch('/api/purchases')
      .then((res) => (res.ok ? res.json() : { purchases: [] }))
      .then((data) => {
        if (!active) return;
        const list = (data.purchases || []) as PurchaseRecord[];
        const found = list.find((p) => p.id === targetPurchaseId);
        if (found) {
          setRawJson(JSON.stringify(found.attestation, null, 2));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [hydrated, targetPurchaseId, purchases]);

  const runVerification = async (payloadText: string) => {
    setError(null);
    setResult(null);

    if (!payloadText.trim()) {
      setError('Paste a zkTLS attestation JSON payload to verify.');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attestation: payloadText }),
      });

      const data = (await res.json()) as VerificationResult;
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach verifier API.');
    } finally {
      setVerifying(false);
    }
  };

  const handleLoadRecent = async () => {
    setError(null);
    let latest = purchases[0];
    if (!latest) {
      const res = await fetch('/api/purchases');
      if (res.ok) {
        const data = await res.json();
        latest = (data.purchases || [])[0];
      }
    }
    if (!latest) {
      setError('No purchases recorded yet. Buy a computation first to generate a proof.');
      return;
    }
    const formatted = JSON.stringify(latest.attestation, null, 2);
    setRawJson(formatted);
    setResult(null);
  };

  const handleTamperAmount = () => {
    if (!rawJson.trim()) {
      setError('Load or paste an attestation first before tampering with it.');
      return;
    }
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      parsed.amountTokens = Number(parsed.amountTokens || 0) + 999;
      setRawJson(JSON.stringify(parsed, null, 2));
      setResult(null);
    } catch {
      setError('Current input is not valid JSON.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-10">
      <div>
        <div className="flex items-center gap-3">
          <Logo size={32} showText={false} variant="light" />
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
            Verify Primus zkTLS Payment Proof
          </h1>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Paste any attestation receipt generated during checkout to validate signature
          integrity, resolved payment status (<span className="font-mono">$.status</span>),
          and transaction field consistency.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label
            htmlFor="attestation-json"
            className="flex items-center gap-2 text-sm font-semibold text-slate-950"
          >
            <FileJson className="h-4 w-4 text-blue-700" aria-hidden="true" />
            Attestation JSON Payload
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadRecent}
              className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              Load Recent Proof
            </button>
            <button
              type="button"
              onClick={handleTamperAmount}
              className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              Simulate Tampered Amount
            </button>
          </div>
        </div>

        <textarea
          id="attestation-json"
          rows={12}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder='{\n  "mode": "simulated",\n  "attestationId": "att_...",\n  "paymentStatus": "CONFIRMED",\n  "signatures": ["0x..."]\n}'
          className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
        />

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            In live mode, verification runs <span className="font-mono">PrimusCoreTLS.verifyAttestation</span>. In demo mode, signatures use constant-time HMAC-SHA256 checks.
          </p>
          <button
            type="button"
            onClick={() => runVerification(rawJson)}
            disabled={verifying}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {verifying ? 'Verifying…' : 'Verify Attestation'}
          </button>
        </div>
      </div>

      {result && (
        <section
          aria-live="polite"
          className={`space-y-6 rounded-2xl border p-6 sm:p-8 ${
            result.valid
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-red-200 bg-red-50/40'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.valid ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
            ) : (
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" />
            )}
            <div>
              <h2
                className={`font-display text-xl font-semibold ${
                  result.valid ? 'text-emerald-950' : 'text-red-950'
                }`}
              >
                {result.valid
                  ? 'Attestation Valid — Payment Verified'
                  : 'Verification Failed — Proof Rejected'}
              </h2>
              <p
                className={`mt-1 text-sm ${
                  result.valid ? 'text-emerald-900' : 'text-red-900'
                }`}
              >
                {result.reason}
              </p>
            </div>
          </div>

          {result.checks.length > 0 && (
            <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200 bg-white">
              {result.checks.map((check) => (
                <div
                  key={check.label}
                  className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5 text-sm font-medium text-slate-900">
                    {check.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-red-700" />
                    )}
                    {check.label}
                  </div>
                  <p className="text-xs text-slate-600 sm:text-right">{check.detail}</p>
                </div>
              ))}
            </div>
          )}

          {result.summary && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Attestation ID</p>
                <p className="mt-1 font-mono text-xs text-slate-950">
                  {result.summary.attestationId}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <p className="mt-1 font-mono text-xs font-medium text-slate-950">
                  {result.summary.paymentStatus} ({result.mode})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Amount</p>
                <p className="mt-1 font-mono text-xs font-medium tabular-nums text-slate-950">
                  {result.summary.amountTokens} {result.summary.tokenSymbol}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Transaction Hash</p>
                <p className="mt-1 truncate font-mono text-xs text-slate-900">
                  {result.summary.txHash}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Listing ID</p>
                <p className="mt-1 font-mono text-xs text-slate-900">
                  {result.summary.listingId}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Payer Address</p>
                <p className="mt-1 truncate font-mono text-xs text-slate-900">
                  {result.summary.payerAddress}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Recipient Address</p>
                <p className="mt-1 truncate font-mono text-xs text-slate-900">
                  {result.summary.recipientAddress}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Recovered Signer</p>
                <p className="mt-1 truncate font-mono text-xs text-slate-900">
                  {result.summary.signerAddress}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      <SimulationNotice />
    </div>
  );
}
