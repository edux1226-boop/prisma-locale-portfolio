import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { AppError } from '@/lib/errors';
import { accessState, changesWindow, FEATURES, type Access, type Feature, type Plan, type Subscription } from '@/lib/plans';
import { getSession, homeFor, type Session } from './auth';
import { system } from './db';
import { getSettings, parsePlan } from './settings';

export type Restaurant = {
  id: string; slug: string; name: string; kind: string; owner_name: string; email: string; phone: string; address: string;
  description: string; logo_key: string | null; cover_key: string | null; default_lang: string; langs: string[]; currency: string;
  timezone: string; design: unknown; qr_style: unknown; settings: Record<string, unknown>; status: 'active' | 'suspended' | 'deleted';
  suspended_reason: string | null; is_demo: boolean; live_version_id: string | null; internal_notes: string; created_at: Date; deleted_at: Date | null;
};

export type Venue = { restaurant: Restaurant; sub: Subscription; plan: Plan; access: Access };

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export async function loadVenue(by: { id: string } | { slug: string }): Promise<Venue | null> {
  if ('id' in by && !isUuid(by.id)) return null;
  const settings = await getSettings();
  return system(async (sql) => {
    const [restaurant] = await sql<Restaurant[]>`select * from restaurants where ${'id' in by ? sql`id = ${by.id}` : sql`slug = ${by.slug}`}`;
    if (!restaurant) return null;
    const [sub] = await sql<Subscription[]>`select * from subscriptions where restaurant_id = ${restaurant.id}`;
    const [plan] = await sql<Plan[]>`select * from plans where id = ${sub.plan_id}`;
    return { restaurant, sub, plan: parsePlan(plan), access: accessState(restaurant, sub, settings.grace_days) };
  });
}

export type Workspace = Venue & { rid: string; session: Session; isAdmin: boolean };

const allowed = (s: Session, rid: string, devices: boolean) =>
  s.kind === 'admin' || (s.rid === rid && (s.kind === 'owner' || devices));

/** Pagine del locale. L'amministratore entra ovunque, il ristoratore solo a casa propria. */
export const workspacePage = cache(async (rid: string, devices = false): Promise<Workspace> => {
  const session = await getSession();
  if (!session) redirect(devices ? '/dispositivo' : '/accedi');
  if (!allowed(session, rid, devices)) redirect(homeFor(session));
  const venue = await loadVenue({ id: rid });
  if (!venue || (venue.restaurant.status === 'deleted' && session.kind !== 'admin')) notFound();
  return { ...venue, rid, session, isAdmin: session.kind === 'admin' };
});

/** Come workspacePage, ma un locale bloccato vede solo abbonamento e assistenza, e una funzione fuori piano riporta all'inizio. */
export async function venuePage(rid: string, need: { feature?: Feature; evenIfBlocked?: boolean } = {}): Promise<Workspace> {
  const w = await workspacePage(rid);
  if (w.access.state === 'blocked' && !w.isAdmin && !need.evenIfBlocked) redirect(`/locale/${rid}/abbonamento`);
  if (need.feature && !w.plan.features[need.feature]) redirect(`/locale/${rid}`);
  return w;
}

type Need = { feature?: Feature; devices?: boolean; evenIfBlocked?: boolean };

/** Stesso controllo per azioni ed endpoint: qui un accesso negato è un errore, non un redirect. */
export async function workspaceFor(rid: string, need: Need = {}): Promise<Workspace> {
  const session = await getSession();
  if (!session) throw new AppError('Sessione scaduta: accedi di nuovo.', 401);
  if (!allowed(session, rid, !!need.devices)) throw new AppError('Non hai accesso a questo locale.', 403);
  const venue = await loadVenue({ id: rid });
  if (!venue) throw new AppError('Locale non trovato.', 404);
  const isAdmin = session.kind === 'admin';
  if (venue.access.state === 'blocked' && !isAdmin && !need.evenIfBlocked) throw new AppError(`${venue.access.reason} Contatta l'assistenza per riattivarlo.`, 403);
  if (need.feature) requireFeature(venue, need.feature);
  return { ...venue, rid, session, isAdmin };
}

export function requireFeature(v: Venue, feature: Feature): void {
  if (!v.plan.features[feature]) throw new AppError(`«${FEATURES[feature]}» non è compreso nel piano ${v.plan.name}.`, 403);
}

export type Quota = { limit: number | null; used: number; left: number | null; resets: Date; firstPublish: boolean; canEdit: boolean };

/** Modifiche del menù: contano solo le pubblicazioni ordinarie del mese di abbonamento in corso. */
export async function menuQuota(v: Venue): Promise<Quota> {
  const limit = v.plan.limits.menu_changes_per_month;
  const { start, end } = changesWindow(v.sub);
  const [r] = await system((sql) => sql<{ used: number; total: number }[]>`
    select count(*) filter (where kind = 'change' and published_at >= ${start})::int used, count(*)::int total
    from menu_versions where restaurant_id = ${v.restaurant.id}`);
  const firstPublish = r.total === 0;
  return {
    limit, used: r.used, left: limit === null ? null : Math.max(0, limit - r.used),
    resets: end, firstPublish, canEdit: firstPublish || limit === null || limit > 0,
  };
}
