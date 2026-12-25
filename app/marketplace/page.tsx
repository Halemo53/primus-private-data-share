import { Suspense } from 'react';
import { MarketplaceView } from '@/components/MarketplaceView';

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-6 py-10 text-sm text-slate-500">
          Loading encrypted marketplace…
        </div>
      }
    >
      <MarketplaceView />
    </Suspense>
  );
}
