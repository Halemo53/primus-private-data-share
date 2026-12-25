'use client';

import Link from 'next/link';
import { CheckCircle2, FileText, Lock, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { formatBytes } from '@/lib/crypto-client';
import type { DatasetCategory, PublicListing } from '@/lib/types';
import { useAppContext } from './AppProvider';
import { SimulationNotice } from './SimulationNotice';
import { WalletToolbar } from './WalletToolbar';

const SAMPLE_CSV = [
  'invoice_id,region,amount_usd,units,quarter',
  'INV-201,EMEA,14200,12,Q4',
  'INV-202,APAC,9850,8,Q4',
  'INV-203,AMER,21400,19,Q4',
  'INV-204,EMEA,11600,10,Q4',
  'INV-205,AMER,18300,15,Q4',
  'INV-206,APAC,12950,11,Q4',
].join('\n');

export function UploadStudio() {
  const { wallet, bindDemoWallet, addCreatedListingId } = useAppContext();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DatasetCategory>('Finance');
  const [priceTokens, setPriceTokens] = useState('15');
  const [tokenSymbol, setTokenSymbol] = useState('USDC');
  const [fileName, setFileName] = useState('');
  const [content, setContent] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdListing, setCreatedListing] = useState<PublicListing | null>(null);

  const readFile = (file: File) => {
    setError(null);
    if (!/\.(csv|json|txt)$/i.test(file.name)) {
      setError('Unsupported file type. Upload a .csv, .json, or .txt dataset.');
      return;
    }
    if (file.size > 1_000_000) {
      setError('File exceeds the 1 MB demo limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setContent(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => setError('Failed to read file locally.');
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setError(null);
    setTitle('Regional SaaS Invoice Batch Q4');
    setDescription(
      'Anonymized quarterly invoice records across EMEA, APAC, and AMER regions for revenue sum and average computations.'
    );
    setCategory('Finance');
    setPriceTokens('15');
    setFileName('regional_invoices_q4.csv');
    setContent(SAMPLE_CSV);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const creatorAddress = wallet?.address;
    if (!creatorAddress) {
      setError('Bind a MetaMask or demo EVM address first so buyers can pay your listing.');
      return;
    }

    if (!content.trim() || !fileName.trim()) {
      setError('Upload a CSV, JSON, or TXT file (or load the sample dataset).');
      return;
    }

    const numericPrice = Number(priceTokens);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Enter a valid listing price greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          creatorAddress,
          priceTokens: numericPrice,
          tokenSymbol,
          fileName,
          content,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Failed to encrypt and list dataset.');
        return;
      }

      const listing = data.listing as PublicListing;
      addCreatedListingId(listing.id);
      setCreatedListing(listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error uploading dataset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-10">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
          Upload &amp; List Encrypted Data
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Files are encrypted server-side with a fresh 256-bit AES-GCM key K immediately upon
          upload. Only ciphertext metadata and column names are exposed in the marketplace.
        </p>
      </div>

      <WalletToolbar compact />

      {createdListing ? (
        <div className="space-y-6 rounded-2xl border border-emerald-200 bg-white p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-950">
                Dataset encrypted and published to the marketplace
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Key K stays strictly in server memory. Buyers receive only encrypted computation
                outputs sealed to their RSA-OAEP public key.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Listing ID</p>
              <p className="mt-1 font-mono text-sm text-slate-950">{createdListing.id}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Price</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-950">
                {createdListing.priceTokens} {createdListing.tokenSymbol}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Detected Schema</p>
              <p className="mt-1 font-mono text-xs text-slate-800">
                {createdListing.schema.format.toUpperCase()} · {createdListing.schema.recordCount}{' '}
                rows · {formatBytes(createdListing.schema.byteSize)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Ciphertext SHA-256</p>
              <p className="mt-1 truncate font-mono text-xs text-slate-800">
                {createdListing.ciphertextHash}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">AES-256-GCM IV (preview)</p>
              <p className="mt-1 font-mono text-xs text-slate-800">
                {createdListing.ivPreview}…
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">GCM Auth Tag (preview)</p>
              <p className="mt-1 font-mono text-xs text-slate-800">
                {createdListing.authTagPreview}…
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/marketplace?listing=${encodeURIComponent(createdListing.id)}`}
              className="inline-flex h-10 items-center rounded-lg bg-slate-950 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              View in Marketplace
            </Link>
            <Link
              href="/listings"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              Open My Listings
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedListing(null);
                setTitle('');
                setDescription('');
                setFileName('');
                setContent('');
              }}
              className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Upload Another
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          {/* File Dropzone */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-950">
                Dataset File (.csv, .json, .txt)
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs font-medium text-blue-700 hover:text-blue-900"
              >
                Load sample CSV dataset
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) readFile(file);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
                dragActive
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
              }`}
            >
              <UploadCloud className="h-7 w-7 text-slate-500" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                {fileName ? fileName : 'Drag and drop a file here, or browse'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Max 1 MB · Plaintext is encrypted on arrival with AES-256-GCM
              </p>
              <label className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-900 hover:bg-slate-50">
                Choose File
                <input
                  type="file"
                  accept=".csv,.json,.txt,text/csv,application/json,text/plain"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readFile(file);
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            {content && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="flex items-center gap-1.5 font-mono">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {fileName}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(new Blob([content]).size)}
                  </span>
                </div>
                <pre className="mt-2 max-h-28 overflow-auto font-mono text-[11px] leading-relaxed text-slate-700">
                  {content.slice(0, 600)}
                  {content.length > 600 ? '\n…' : ''}
                </pre>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-slate-900">Listing title</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q4 Merchant Chargeback Benchmarks"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-slate-900">Description</span>
              <textarea
                required
                minLength={10}
                maxLength={600}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what insights buyers can compute without seeing raw rows."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-900">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DatasetCategory)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="Finance">Finance</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Supply Chain">Supply Chain</option>
                <option value="Research">Research</option>
              </select>
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-2 block space-y-1.5">
                <span className="text-sm font-medium text-slate-900">Price (test tokens)</span>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={priceTokens}
                  onChange={(e) => setPriceTokens(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-900">Token</span>
                <select
                  value={tokenSymbol}
                  onChange={(e) => setTokenSymbol(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                >
                  <option value="USDC">USDC</option>
                  <option value="ETH">ETH</option>
                  <option value="TEST">TEST</option>
                </select>
              </label>
            </div>
          </div>

          {!wallet && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              <span>Bind a creator payout address before encrypting and publishing.</span>
              <button
                type="button"
                onClick={bindDemoWallet}
                className="font-medium text-blue-700 hover:text-blue-900"
              >
                Use demo address
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
            <Link
              href="/marketplace"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Encrypting & Listing…' : 'Encrypt & Publish Listing'}
            </button>
          </div>
        </form>
      )}

      <SimulationNotice />
    </div>
  );
}
