import { NextRequest, NextResponse } from 'next/server';
import { listSalesForCreator } from '@/lib/store';

export async function GET(req: NextRequest) {
  const creator = req.nextUrl.searchParams.get('creator') || undefined;
  if (creator && !/^0x[a-fA-F0-9]{40}$/.test(creator)) {
    return NextResponse.json(
      { error: 'Invalid creator EVM address filter.' },
      { status: 400 }
    );
  }

  const sales = listSalesForCreator(creator);
  return NextResponse.json({ sales });
}
