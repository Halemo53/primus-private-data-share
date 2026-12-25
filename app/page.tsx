import { LandingView } from '@/components/LandingView';
import { listPublicListings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const listings = listPublicListings();
  return <LandingView featuredListings={listings} />;
}
