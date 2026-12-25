'use client';

import Link from 'next/link';
import { Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBytes, formatShortAddress } from '@/lib/crypto-client';
import type { PublicListing, SaleSummary } from '@/lib/types';
import { useAppContext } from './AppProvider';
import { Logo } from './Logo';
import { SimulationNotice } from './SimulationNotice';
import { WalletToolbar } from './WalletToolbar';

export function ListingsView() {
  const { wallet, createdListingIds, hydrated } = useAppContext();

  const [listings, setListings] = useState<PublicListing[]>([]);
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [scope, setScope] = useState<'mine' | 'all'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    Promise.all([
      fetch('/api/listings').then((r) => (r.ok ? r.json() : { listings: [] })),
      fetch('/api/sales').then((r) => (r.ok ? r.json() : { sales: [] })),
    ])
      .then(([listingRes, salesRes]) => {
        if (!active) return;
        setListings((listingRes.listings || []) as PublicListing[]);
        setSales((salesRes.sales || []) as SaleSummary[]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrated]);

  const myListings = listings.filter((item) => {
    const matchesWallet =
      wallet && item.creatorAddress.toLowerCase() === wallet.address.toLowerCase();
    const matchesLocal = createdListingIds.includes(item.id);
    return matchesWallet || matchesLocal;
  });

  const visibleListings = scope === 'mine' ? myListings : listings;
  const visibleListingIds = new Set(visibleListings.map((l) => l.id));
  const visibleSales =
    scope === 'mine' ? sales.filter((s) => visibleListingIds.has(s.listingId)) : sales;

  const totalRevenue = visibleSales.reduce((acc, s) => acc + s.priceTokens, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-6 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Logo size={32} showText={false} variant="light" />
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
              My Listings &amp; Sales History
            </h1>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Monitor uploaded AES-256-GCM dataset envelopes and attested buyer computations.
            Buyer computation results are never exposed to creators or other participants.
          </p>
        </div>

        <Link
          href="/upload"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload &amp; List Data
        </Link>
      </div>

      <WalletToolbar compact />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter listing scope"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'all'}
            onClick={() => setScope('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              scope === 'all'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            All Platform Listings ({listings.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'mine'}
            onClick={() => setScope('mine')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              scope === 'mine'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Uploaded by Me ({myListings.length})
          </button>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-600">
          <span>
            Attested sales:{' '}
            <strong className="font-mono tabular-nums text-slate-950">
              {visibleSales.length}
            </strong>
          </span>
          <span>
            Volume:{' '}
            <strong className="font-mono tabular-nums text-slate-950">
              {totalRevenue.toLocaleString()} USDC
            </strong>
          </span>
        </div>
      </div>

      {/* Listings Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-slate-950">
            Encrypted Dataset Envelopes
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading dataset records…</div>
        ) : visibleListings.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600">
              {scope === 'mine'
                ? 'You have not uploaded any datasets under the current address yet.'
                : 'No datasets listed.'}
            </p>
            <Link
              href="/upload"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-slate-950 px-4 text-xs font-medium text-white hover:bg-blue-700"
            >
              Upload First Dataset
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-6 py-3">Dataset</th>
                  <th className="px-4 py-3">Schema</th>
                  <th className="px-4 py-3">AES-GCM Envelope</th>
                  <th className="px-4 py-3">Creator</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-6 py-3 text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleListings.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-slate-950">{item.title}</p>
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.fileName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-700">
                      {item.schema.format.toUpperCase()} · {item.schema.recordCount} rows ·{' '}
                      {formatBytes(item.schema.byteSize)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      hash {item.ciphertextHash.slice(0, 10)}… · iv {item.ivPreview.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {formatShortAddress(item.creatorAddress)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-950">
                      {item.priceTokens} {item.tokenSymbol}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-950">
                      {item.salesCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sales Ledger */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-slate-950">
            Verified Sales History
          </h2>
        </div>

        {visibleSales.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Completed purchases and zkTLS payment attestations will appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-4 py-3">Dataset</th>
                  <th className="px-4 py-3">Computation</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">zkTLS Status</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleSales.map((sale) => (
                  <tr key={sale.purchaseId} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                      {new Date(sale.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-950">
                      {sale.listingTitle}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {sale.computationLabel}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {formatShortAddress(sale.buyerAddress)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span
                        className={
                          sale.attestationVerified
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-red-700'
                        }
                      >
                        {sale.attestationVerified ? 'Verified' : 'Unverified'}
                      </span>{' '}
                      <span className="font-mono text-slate-500">
                        ({sale.attestationId})
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-950">
                      {sale.priceTokens} {sale.tokenSymbol}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SimulationNotice />
    </div>
  );
}
