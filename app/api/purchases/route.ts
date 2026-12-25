import { NextRequest, NextResponse } from 'next/server';
import { listPurchasesByBuyer } from '@/lib/store';

export async function GET(req: NextRequest) {
  const buyer = req.nextUrl.searchParams.get('buyer') || undefined;
  if (buyer && !/^0x[a-fA-F0-9]{40}$/.test(buyer)) {
    return NextResponse.json(
      { error: 'Invalid buyer EVM address filter.' },
      { status: 400 }
    );
  }

  const purchases = listPurchasesByBuyer(buyer);
  return NextResponse.json({ purchases });
}
