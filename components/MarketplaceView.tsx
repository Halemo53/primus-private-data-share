'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Lock, Search, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { formatBytes, formatShortAddress } from '@/lib/crypto-client';
import type { DatasetCategory, PublicListing } from '@/lib/types';
import { PurchaseModal } from './PurchaseModal';
import { SimulationNotice } from './SimulationNotice';
import { WalletToolbar } from './WalletToolbar';

const CATEGORIES: Array<'All' | DatasetCategory> = [
  'All',
  'Finance',
  'Healthcare',
  'Supply Chain',
  'Research',
];

export function MarketplaceView() {
  const searchParams = useSearchParams();
  const initialListingId = searchParams.get('listing');

  const [listings, setListings] = useState<PublicListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<'All' | DatasetCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedListing, setSelectedListing] = useState<PublicListing | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/listings')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load encrypted marketplace listings.');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        const loaded = (data.listings || []) as PublicListing[];
        setListings(loaded);
        if (initialListingId) {
          const match = loaded.find((item) => item.id === initialListingId);
          if (match) setSelectedListing(match);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load listings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialListingId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        item.schema.columns.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [listings, category, query]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-6 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
            Encrypted Data Marketplace
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Browse AES-256-GCM encrypted listings. Purchase a verified computation to receive
            an output encrypted exclusively for your browser-generated RSA public key.
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload &amp; List Data
        </Link>
      </div>

      <WalletToolbar compact />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter datasets by category"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-1"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <label className="relative block w-full lg:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search datasets or fields…"
            aria-label="Search datasets"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-950">
            No encrypted datasets match your filter
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search term or upload a new encrypted dataset to the marketplace.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setQuery('');
              }}
              className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-900 hover:bg-slate-50"
            >
              Clear filters
            </button>
            <Link
              href="/upload"
              className="inline-flex h-9 items-center rounded-lg bg-slate-950 px-4 text-xs font-medium text-white hover:bg-blue-700"
            >
              Upload Data
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-400"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <Image
                  src={item.imageUrl}
                  alt={item.title}
                  fill
                  referrerPolicy="no-referrer"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover"
                />
              </div>

              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs text-slate-500">
                  {item.category}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  {item.schema.format.toUpperCase()}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">{item.schema.recordCount}</span>{' '}
                  rows
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(item.schema.byteSize)}
                  </span>
                </p>

                <h2 className="mt-2 font-display text-lg font-semibold leading-snug text-slate-950">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-3">
                  {item.description}
                </p>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <p className="truncate">
                    Fields:{' '}
                    <span className="font-mono text-slate-700">
                      {item.schema.columns.slice(0, 5).join(', ')}
                      {item.schema.columns.length > 5 ? '…' : ''}
                    </span>
                  </p>
                  <p className="truncate">
                    Creator:{' '}
                    <span className="font-mono text-slate-700">
                      {formatShortAddress(item.creatorAddress)}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">{item.salesCount}</span> sales
                  </p>
                  <p className="truncate">
                    Ciphertext SHA-256:{' '}
                    <span className="font-mono text-slate-700">
                      {item.ciphertextHash.slice(0, 14)}…
                    </span>
                  </p>
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <div>
                    <p className="font-mono text-lg font-semibold tabular-nums text-slate-950">
                      {item.priceTokens}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        {item.tokenSymbol}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedListing(item)}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-950 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                  >
                    Purchase &amp; Compute
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <SimulationNotice />

      <PurchaseModal
        listing={selectedListing}
        onClose={() => setSelectedListing(null)}
        onPurchaseComplete={() => {
          setListings((prev) =>
            prev.map((item) =>
              item.id === selectedListing?.id
                ? { ...item, salesCount: item.salesCount + 1 }
                : item
            )
          );
        }}
      />
    </div>
  );
}
