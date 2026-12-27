import 'server-only';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { addMonths } from '@/lib/dates';
import { designFor, TEMPLATE_FOR_KIND, TEMPLATE_IDS } from '@/lib/design';
import { KIND_KEYS } from '@/lib/kinds';
import { LANGS } from '@/lib/langs';
import { setupPrice, type Plan } from '@/lib/plans';
import { audit, type Actor } from './audit';
import { newCode } from './crypto';
import { asAdmin, type Tx } from './db';
import { freeSlug } from './slug';
import { parsePlan } from './settings';

const text = (max: number) => z.string().trim().max(max).default('');
export const VenueInfoSchema = z.object({
  name: z.string().trim().min(2, 'Scrivi il nome del locale').max(80),
  kind: z.enum(KIND_KEYS),
  owner_name: text(80),
  email: z.union([z.literal(''), z.email('L\'email non è valida')]).default(''),
  phone: text(40),
  address: text(200),
  description: text(600),
});
export const NewVenueSchema = VenueInfoSchema.extend({
  email: z.email('Scrivi l\'email del proprietario: serve per l\'accesso'),
  plan_id: z.string(),
  hardware: z.boolean().default(false),
  setup_cents: z.number().int().min(0).nullable().default(null),
  monthly_cents: z.number().int().min(0).nullable().default(null),
  billing: z.enum(['manual', 'stripe']),
  setup_paid: z.boolean().default(false),
  template: z.enum(TEMPLATE_IDS).nullable().default(null),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
  langs: z.array(z.enum(LANGS)).default(['it']),
  tables: z.number().int().min(0).max(200).default(0),
});
export type NewVenue = z.input<typeof NewVenueSchema>;

export async function createVenue(actor: Actor, input: z.output<typeof NewVenueSchema>, opts: { demo?: boolean; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  return asAdmin(async (sql) => {
    const [raw] = await sql<Plan[]>`select * from plans where id = ${input.plan_id}`;
    if (!raw) throw new AppError('Scegli un piano.');
    const plan = parsePlan(raw);
    const email = input.email.toLowerCase();
    const [taken] = await sql`select 1 from users where email = ${email}`;
    if (taken) throw new AppError('Questa email è già usata da un altro account.');
    const langs = plan.features.multilingual ? ['it', ...input.langs.filter((l) => l !== 'it')].slice(0, plan.limits.languages) : ['it'];
    const template = input.template ?? TEMPLATE_FOR_KIND[input.kind];

    const [r] = await sql<{ id: string; slug: string }[]>`insert into restaurants ${sql({
      slug: await freeSlug(sql, input.name), name: input.name, kind: input.kind, owner_name: input.owner_name, email, phone: input.phone,
      address: input.address, description: input.description, langs, design: sql.json(designFor(template, input.accent ?? undefined) as never),
      settings: sql.json({ ordering: plan.features.ordering } as never), is_demo: !!opts.demo, created_at: now,
    } as Record<string, unknown>)} returning id, slug`;

    const setup = input.setup_cents ?? setupPrice(plan, input.hardware);
    const monthly = input.monthly_cents ?? plan.monthly_cents;
    const online = input.billing === 'stripe';
    await sql`insert into subscriptions ${sql({
      restaurant_id: r.id, plan_id: plan.id, status: online ? 'pending' : 'active', billing: input.billing, setup_cents: setup,
      monthly_cents: monthly, hardware_included: input.hardware, activated_at: now, period_end: online ? null : addMonths(now, 1),
    } as Record<string, unknown>)}`;
    if (!online) {
      const status = input.setup_paid ? 'paid' : 'pending';
      const row = { restaurant_id: r.id, status, method: 'transfer', due_at: now, paid_at: input.setup_paid ? now : null, created_at: now };
      await sql`insert into payments ${sql([
        { ...row, kind: 'setup', amount_cents: setup, description: `Installazione ${plan.name}${input.hardware ? ' con tablet' : ''}` },
        { ...row, kind: 'subscription', amount_cents: monthly, description: `Abbonamento ${plan.name}, primo mese` },
      ] as Record<string, unknown>[])}`;
    }
    const [user] = await sql<{ id: string }[]>`insert into users ${sql({ email, name: input.owner_name, role: 'owner', restaurant_id: r.id })} returning id`;
    await sql`insert into qr_codes (code, restaurant_id) values (${newCode()}, ${r.id})`;
    if (plan.features.table_qr) await addTables(sql, r.id, input.tables);
    await audit(sql, actor, r.id, 'venue.create', `Cliente creato con piano ${plan.name}`, { plan: plan.id, setup, monthly });
    return { id: r.id, slug: r.slug, userId: user.id };
  });
}

/** Aggiunge tavoli numerati in automatico, ciascuno con il proprio codice permanente. */
export async function addTables(sql: Tx, rid: string, count: number, area = '') {
  if (count <= 0) return 0;
  const [{ last, n }] = await sql<{ last: number; n: number }[]>`select coalesce(max(number), 0)::int last, count(*)::int n from dining_tables where restaurant_id = ${rid}`;
  if (n + count > 300) throw new AppError('Si possono gestire al massimo 300 tavoli per locale.');
  const tables = await sql<{ id: string }[]>`insert into dining_tables ${sql(Array.from({ length: count }, (_, i) => ({ restaurant_id: rid, number: last + i + 1, area })))} returning id`;
  await sql`insert into qr_codes ${sql(tables.map((t) => ({ code: newCode(), restaurant_id: rid, table_id: t.id })))}`;
  return count;
}
