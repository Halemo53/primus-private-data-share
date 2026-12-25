import Link from 'next/link';
import { Logo } from './Logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md space-y-3">
            <Logo size={30} showText showSubtext variant="light" />
            <p className="text-sm leading-relaxed text-slate-600">
              Privacy-preserving peer-to-peer dataset exchange demonstrating encrypted
              computation delivery and Primus zkTLS payment verification.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-600">
            <Link href="/marketplace" className="hover:text-slate-950 transition-colors">
              Marketplace
            </Link>
            <Link href="/upload" className="hover:text-slate-950 transition-colors">
              Upload &amp; List
            </Link>
            <Link href="/purchases" className="hover:text-slate-950 transition-colors">
              My Purchases
            </Link>
            <Link href="/listings" className="hover:text-slate-950 transition-colors">
              My Listings
            </Link>
            <Link href="/verify" className="hover:text-slate-950 transition-colors">
              Verify Payment
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Demo Simulation — server-side computation, not real FHE. Buyer result is encrypted end-to-end.</p>
          <p>© 2026 Primus Private Data Share</p>
        </div>
      </div>
    </footer>
  );
}
