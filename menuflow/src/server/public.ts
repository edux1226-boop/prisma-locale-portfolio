import 'server-only';
import { applyPlan, type Snapshot } from '@/lib/menu';
import { asGuest } from './db';
import { loadVenue, type Venue } from './workspace';

export type Live = { venue: Venue; snap: Snapshot; soldOut: string[] };

/** Il menù online. `closed`: il locale esiste ma il menù ora non si può mostrare. */
export async function liveMenu(slug: string): Promise<Live | 'missing' | 'closed'> {
  const venue = await loadVenue({ slug });
  if (!venue || venue.restaurant.status === 'deleted') return 'missing';
  if (!['ok', 'grace'].includes(venue.access.state) || !venue.restaurant.live_version_id) return 'closed';
  return asGuest(venue.restaurant.id, async (sql) => {
    const [v] = await sql<{ snapshot: Snapshot }[]>`select snapshot from menu_versions where id = ${venue.restaurant.live_version_id}`;
    const off = venue.plan.features.availability ? await sql<{ id: string }[]>`select id from items where not available` : [];
    return { venue, snap: applyPlan(v.snapshot, venue.plan.features), soldOut: off.map((i) => i.id) };
  });
}
