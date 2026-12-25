import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const tx = req.nextUrl.searchParams.get('tx') || '0x0';
  const amount = Number(req.nextUrl.searchParams.get('amount') || '0');

  return NextResponse.json({
    status: 'CONFIRMED',
    txHash: tx,
    amountTokens: Number.isFinite(amount) ? amount : 0,
    confirmations: 12,
    network: 'sepolia-demo',
    verifiedAt: new Date().toISOString(),
  });
}
