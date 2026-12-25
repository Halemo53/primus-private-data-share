import { Suspense } from 'react';
import { VerifyView } from '@/components/VerifyView';

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-slate-500">
          Loading verifier…
        </div>
      }
    >
      <VerifyView />
    </Suspense>
  );
}
