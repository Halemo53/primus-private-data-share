'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, KeyRound, Lock, ShieldCheck, Upload } from 'lucide-react';
import type { PublicListing } from '@/lib/types';
import { Logo } from './Logo';
import { SimulationNotice } from './SimulationNotice';

interface LandingViewProps {
  featuredListings: PublicListing[];
}

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Encrypt & List Dataset',
    description:
      'Data creators upload CSV, JSON, or text files. The server immediately generates a unique 256-bit AES-GCM key K, stores only ciphertext metadata publicly, and records the listing price.',
  },
  {
    index: '02',
    title: 'Generate Local Buyer Key Pair',
    description:
      'Before purchasing, buyers generate an RSA-OAEP-256 key pair directly in the browser via the Web Crypto API. The private key stays inside local browser storage and never leaves the device.',
  },
  {
    index: '03',
    title: 'Verify Payment with Primus zkTLS',
    description:
      'When a buyer pays and requests a computation, the backend verifies payment status through Primus zkTLS attestation (or verifiable HMAC simulation when MOCK_PRIMUS=true) before running the job.',
  },
  {
    index: '04',
    title: 'Compute & Re-Encrypt Output',
    description:
      'The server computes the requested aggregate (row count, sum, average, min/max, or field summary), seals the result under the buyer’s RSA public key, and returns ciphertext only the buyer can open.',
  },
];

export function LandingView({ featuredListings }: LandingViewProps) {
  return (
    <div className="bg-[#f7f8fa]">
      {/* Hero Split */}
      <section className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center"
          >
            <div className="flex items-center gap-2.5">
              <Logo size={26} showText={false} variant="light" />
              <p className="text-xs font-medium tracking-wide text-sky-700">
                Privacy-preserving data exchange · Primus zkTLS
              </p>
            </div>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.08] tracking-tight text-slate-950 text-balance">
              Sell insights from private files without exposing raw data on-chain.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
              Public blockchains broadcast every uploaded byte forever. Primus Private Data
              Share lets creators encrypt files at rest, verify buyer payments with zkTLS
              attestations, and deliver encrypted computation results that only the buyer’s
              private key can decrypt.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/upload"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Upload &amp; List Data
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Browse Marketplace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 max-w-2xl">
              <SimulationNotice compact />
            </div>
          </motion.div>
        </div>

        {/* Clean full-width summary strip */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-b border-slate-200 py-7 lg:grid-cols-4">
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-950">
              AES-256-GCM
            </p>
            <p className="mt-1 text-xs text-slate-600">At-rest file envelope encryption</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-950">
              RSA-OAEP-256
            </p>
            <p className="mt-1 text-xs text-slate-600">Browser-side buyer key wrapping</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-950">
              zkTLS Proof
            </p>
            <p className="mt-1 text-xs text-slate-600">Primus payment verification layer</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-950">
              {featuredListings.length} datasets
            </p>
            <p className="mt-1 text-xs text-slate-600">Encrypted &amp; ready for computation</p>
          </div>
        </div>
      </section>

      {/* Problem vs Solution comparison */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-950 text-balance">
            Why transparent ledgers break private data monetization
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Data creators lose exclusivity the moment a file lands on public storage. Buyers
            only need verified answers, not custody of sensitive underlying records.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-7">
            <p className="text-xs font-medium text-slate-500">Transparent blockchains</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-slate-950">
              Raw file exposure and trust bottlenecks
            </h3>
            <ul className="mt-5 space-y-3 text-sm leading-relaxed text-slate-600">
              <li>Uploading datasets directly reveals proprietary records to every node.</li>
              <li>Sharing a decryption link lets one buyer copy and resell the entire file.</li>
              <li>Manual invoice checks slow down automated API-to-buyer settlement.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-blue-200 bg-white p-7">
            <p className="text-xs font-medium text-blue-700">Primus Private Data Share</p>
            <h3 className="mt-2 font-display text-xl font-semibold text-slate-950">
              Attested payments and single-recipient results
            </h3>
            <ul className="mt-5 space-y-3 text-sm leading-relaxed text-slate-700">
              <li>Files remain encrypted with per-listing AES-256-GCM keys and metadata only.</li>
              <li>Primus zkTLS verifies payment status before the computation step executes.</li>
              <li>Output is sealed under the buyer’s RSA public key for local decryption only.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4-Step Cryptographic Workflow */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-950 text-balance">
                How the simulated zkFHE &amp; zkTLS workflow runs
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Every stage uses real Web Crypto and Node.js cryptography, with explicit
                disclosure where server-side computation replaces full homomorphic evaluation.
              </p>
            </div>
            <Link
              href="/verify"
              className="text-sm font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
            >
              Inspect payment verifier →
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.index} className="border-t border-slate-200 pt-5">
                <p className="font-mono text-xs font-medium tabular-nums text-blue-700">
                  {step.index}.
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Encrypted Datasets */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
              Featured encrypted datasets
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Pre-encrypted CSV and JSON vaults ready for private aggregate computation.
            </p>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-medium text-slate-950 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            View all listings →
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {featuredListings.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              href={`/marketplace?listing=${encodeURIComponent(item.id)}`}
              className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-400"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <Image
                  src={item.imageUrl}
                  alt={item.title}
                  fill
                  referrerPolicy="no-referrer"
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
                  records
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-950 group-hover:text-blue-700 transition-colors">
                  {item.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                  <span className="font-mono font-semibold tabular-nums text-slate-950">
                    {item.priceTokens} {item.tokenSymbol}
                  </span>
                  <span className="font-medium text-blue-700">Purchase &amp; Compute</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  End-to-end verification sandbox included
                </h3>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                  Every purchase produces a downloadable zkTLS attestation receipt. Paste it
                  into the verifier to confirm payment status and signer integrity—or alter
                  a single byte to watch verification reject the tampered proof.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/verify"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                Verify a Proof
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-950 px-4 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Start Buying
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
