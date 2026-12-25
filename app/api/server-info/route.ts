import { NextResponse } from 'next/server';
import { getServerKeyPair } from '@/lib/crypto-server';
import { getPrimusMode } from '@/lib/primus';

export async function GET() {
  const serverKey = getServerKeyPair();
  const primus = getPrimusMode();

  return NextResponse.json({
    serverRsaFingerprint: serverKey.fingerprint,
    serverKeyCreatedAt: serverKey.createdAt,
    primusMode: primus.mode,
    primusConfigured: primus.configured,
    primusNote: primus.reason,
  });
}
