'use client';

import { ShieldAlert } from 'lucide-react';
import { useAppContext } from './AppProvider';

interface SimulationNoticeProps {
  compact?: boolean;
}

export function SimulationNotice({ compact = false }: SimulationNoticeProps) {
  const { serverInfo } = useAppContext();
  const modeLabel =
    serverInfo?.primusMode === 'live'
      ? 'Live Primus zkTLS SDK'
      : 'Simulated zkTLS (MOCK_PRIMUS=true)';

  return (
    <div
      role="note"
      className={`rounded-lg border border-amber-200 bg-amber-50/70 text-amber-950 ${
        compact ? 'px-4 py-3 text-xs' : 'px-5 py-4 text-sm'
      }`}
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium">
            Demo Simulation — server-side computation, not real FHE. Buyer result is encrypted end-to-end.
          </p>
          {!compact && (
            <p className="text-xs leading-relaxed text-amber-900/90">
              Uploaded files are encrypted at rest with AES-256-GCM. During a purchase request, the
              server transiently decrypts data in memory to execute the computation, then seals the
              output under your browser-generated RSA-OAEP-256 public key. Payment verification mode:{' '}
              <span className="font-mono">{modeLabel}</span>.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
