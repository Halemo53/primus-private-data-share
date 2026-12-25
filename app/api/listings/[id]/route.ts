import { NextResponse } from 'next/server';
import { getStoredListingById, listSalesForCreator, toPublicListing } from '@/lib/store';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const stored = getStoredListingById(id);
  if (!stored) {
    return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  }

  const allSales = listSalesForCreator();
  const sales = allSales.filter((s) => s.listingId === id);

  return NextResponse.json({
    listing: toPublicListing(stored),
    sales,
  });
}
