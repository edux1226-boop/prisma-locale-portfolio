import 'server-only';
import { AppError } from '@/lib/errors';
import { readDesign, type Design } from '@/lib/design';
import { isLang, type Lang } from '@/lib/langs';
import { buildSnapshot, checkDraft, diffSnapshots, type DraftCategory, type DraftItem, type ItemInput, type Snapshot } from '@/lib/menu';
import { money } from '@/lib/money';
import { changesWindow } from '@/lib/plans';
import { audit, type Actor } from './audit';
import { asTenant, type Tx } from './db';
import { KEY_RE } from './storage';
import { menuQuota, type Workspace } from './workspace';

export const actorOf = (w: Pick<Workspace, 'session'>): Actor => ({ id: w.session.kind === 'device' ? null : w.session.id, label: w.session.label });

export async function readDraft(sql: Tx): Promise<DraftCategory[]> {
  // Nessun filtro sul ristorante: ci pensa la RLS dell'ambito tenant.
  const cats = await sql<Omit<DraftCategory, 'items'>[]>`select id, name, description, hidden, position, i18n from categories order by position, name`;
  const items = await sql<DraftItem[]>`
    select id, category_id, name, description, price_cents, price_note, ingredients, allergens, tags, note, photo_key,
           options, available, featured, hidden, needs_review, position, i18n
    from items order by position, name`;
  return cats.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) }));
}
export const getDraft = (rid: string) => asTenant(rid, readDraft);

/** Blocca chi non può modificare: per esempio il piano Base dopo la configurazione iniziale. */
export async function assertCanEdit(w: Workspace) {
  if (w.isAdmin) return;
  const q = await menuQuota(w);
  if (!q.canEdit) throw new AppError(`Il piano ${w.plan.name} non comprende modifiche al menù dopo la configurazione iniziale.`, 403);
}

/** Campi che il piano non comprende: si ignorano in scrittura, qualunque cosa mandi il client. */
function planned(w: Workspace, i: ItemInput): ItemInput {
  const f = w.plan.features;
  return { ...i, allergens: f.allergens ? i.allergens : [], featured: f.featured && i.featured };
}

export async function saveItem(w: Workspace, id: string | null, input: ItemInput): Promise<DraftItem> {
  await assertCanEdit(w);
  const i = planned(w, input);
  if (i.photo_key && !(KEY_RE.test(i.photo_key) && i.photo_key.startsWith(`${w.rid}/photo-`))) throw new AppError('Fotografia non valida: caricala di nuovo.');
  return asTenant(w.rid, async (sql) => {
    const row = {
      category_id: i.category_id, name: i.name, description: i.description, price_cents: i.price_cents, price_note: i.price_note,
      ingredients: i.ingredients, allergens: i.allergens, tags: i.tags, note: i.note, options: sql.json(i.options as never),
      featured: i.featured, hidden: i.hidden, photo_key: i.photo_key, i18n: sql.json(i.i18n as never), needs_review: false, updated_at: new Date(),
    };
    const [cat] = await sql`select 1 from categories where id = ${i.category_id}`;
    if (!cat) throw new AppError('La categoria non esiste più. Ricarica la pagina.');
    const [saved] = id
      ? await sql<DraftItem[]>`update items set ${sql(row as Record<string, unknown>)} where id = ${id} returning *`
      : await sql<DraftItem[]>`insert into items ${sql({ ...row, restaurant_id: w.rid } as Record<string, unknown>)} returning *`;
    if (!saved) throw new AppError('Il piatto non esiste più. Ricarica la pagina.');
    if (!id) await sql`update items set position = (select coalesce(max(position), 0) + 1 from items where category_id = ${i.category_id}) where id = ${saved.id}`;
    return saved;
  });
}

export async function reorder(w: Workspace, order: { category: string; items: string[] }[]) {
  await assertCanEdit(w);
  await asTenant(w.rid, async (sql) => {
    for (const [p, c] of order.entries()) {
      await sql`update categories set position = ${p} where id = ${c.category}`;
      if (c.items.length)
        await sql`update items set position = o.p, category_id = ${c.category}
          from unnest(${c.items}::uuid[]) with ordinality o(id, p) where items.id = o.id`;
    }
  });
}

export async function publish(w: Workspace, opts: { kind: 'change' | 'technical'; note: string }) {
  if (opts.kind === 'technical' && !w.isAdmin) throw new AppError('Solo l\'assistenza può registrare una correzione tecnica.', 403);
  const quota = await menuQuota(w);
  const kind = quota.firstPublish ? 'setup' : opts.kind;
  if (kind === 'change' && quota.left === 0) {
    throw new AppError(quota.limit === 0
      ? `Il piano ${w.plan.name} non comprende modifiche ordinarie al menù.${w.isAdmin ? ' Se è una correzione tecnica, pubblicala come tale.' : ''}`
      : `Hai già usato le ${quota.limit} modifiche di questo mese. Potrai pubblicare di nuovo dal ${quota.resets.toLocaleDateString('it-IT')}.`, 403);
  }
  return asTenant(w.rid, async (sql) => {
    // Il blocco sulla riga serializza due pubblicazioni contemporanee: il limite non si aggira con un doppio clic.
    const [r] = await sql<(Workspace['restaurant'])[]>`select * from restaurants for update`;
    const [{ used, last }] = await sql<{ used: number; last: number }[]>`
      select count(*) filter (where kind = 'change' and published_at >= ${changesWindow(w.sub).start})::int used, coalesce(max(number), 0)::int last from menu_versions`;
    if (kind === 'change' && quota.limit !== null && used >= quota.limit) throw new AppError('Le modifiche di questo mese sono già state usate.', 403);
    if (kind === 'setup' && last > 0) throw new AppError('Il menù è stato appena pubblicato. Ricarica la pagina.');
    const draft = await readDraft(sql);
    const blockers = checkDraft(draft, r.langs, r.default_lang).filter((p) => p.level === 'block');
    if (blockers.length) throw new AppError(blockers.length === 1 ? blockers[0].text : `${blockers[0].text} E altri ${blockers.length - 1} punti da sistemare.`);

    const snapshot = buildSnapshot(r, readDesign(r.design), draft);
    const [live] = await sql<{ snapshot: Snapshot }[]>`select snapshot from menu_versions where id = ${r.live_version_id}`;
    const changes = diffSnapshots(live?.snapshot ?? null, snapshot, (c) => money(c, r.currency));
    if (!changes.length) throw new AppError('Non ci sono modifiche da pubblicare: il menù online è già aggiornato.');
    const actor = actorOf(w);
    const [v] = await sql<{ id: string; number: number }[]>`
      insert into menu_versions ${sql({ restaurant_id: w.rid, number: last + 1, kind, snapshot: sql.json(snapshot as never), changes: sql.json(changes), note: opts.note, author_id: actor.id, author_label: actor.label } as Record<string, unknown>)}
      returning id, number`;
    await sql`update restaurants set live_version_id = ${v.id}`;
    await audit(sql, actor, w.rid, 'menu.publish', `Menù pubblicato, versione ${v.number}${kind === 'technical' ? ' (correzione tecnica)' : ''}`, { kind, changes: changes.slice(0, 50) });
    return { number: v.number, kind, changes };
  });
}

export type VersionRow = { id: string; number: number; kind: 'setup' | 'change' | 'technical'; changes: string[]; note: string; author_label: string; published_at: Date };
export const listVersions = (rid: string, limit = 50) =>
  asTenant(rid, (sql) => sql<VersionRow[]>`
    select id, number, kind, changes, note, author_label, published_at from menu_versions order by number desc limit ${limit}`);

/** Riporta una versione passata nella bozza. Non pubblica nulla. */
export async function restoreVersion(w: Workspace, versionId: string) {
  await assertCanEdit(w);
  await asTenant(w.rid, async (sql) => {
    const [v] = await sql<{ number: number; snapshot: Snapshot }[]>`select number, snapshot from menu_versions where id = ${versionId}`;
    if (!v) throw new AppError('Versione non trovata.');
    const soldOut = new Set((await sql<{ id: string }[]>`select id from items where not available`).map((i) => i.id));
    await sql`delete from categories`;
    for (const [p, c] of v.snapshot.categories.entries()) {
      await sql`insert into categories ${sql({ id: c.id, restaurant_id: w.rid, name: c.name, description: c.description, position: p, i18n: sql.json(c.i18n as never) } as Record<string, unknown>)}`;
      for (const [q, i] of c.items.entries())
        await sql`insert into items ${sql({
          id: i.id, restaurant_id: w.rid, category_id: c.id, name: i.name, description: i.description, price_cents: i.price, price_note: i.price_note,
          ingredients: i.ingredients, allergens: i.allergens, tags: i.tags, note: i.note, photo_key: i.photo, options: sql.json(i.options as never),
          featured: i.featured, position: q, available: !soldOut.has(i.id), i18n: sql.json(i.i18n as never),
        } as Record<string, unknown>)}`;
    }
    await sql`update restaurants set design = ${sql.json(v.snapshot.design as never)}`;
    await audit(sql, actorOf(w), w.rid, 'menu.restore', `Bozza ripristinata dalla versione ${v.number}`);
  });
}

export async function setLanguages(w: Workspace, langs: Lang[]) {
  const def = w.restaurant.default_lang as Lang;
  const clean = [def, ...langs.filter((l) => isLang(l) && l !== def)];
  if (clean.length > 1 && !w.plan.features.multilingual) throw new AppError(`Il menù multilingua non è compreso nel piano ${w.plan.name}.`, 403);
  if (clean.length > w.plan.limits.languages) throw new AppError(`Il piano ${w.plan.name} comprende fino a ${w.plan.limits.languages} lingue.`, 403);
  await assertCanEdit(w);
  await asTenant(w.rid, (sql) => sql`update restaurants set langs = ${clean}`);
}

export async function saveDesign(w: Workspace, design: Design) {
  await assertCanEdit(w);
  await asTenant(w.rid, (sql) => sql`update restaurants set design = ${sql.json(design as never)}`);
}

/** Ciò che serve all'anteprima: la bozza, resa come se fosse già pubblicata. */
export async function draftSnapshot(w: Workspace): Promise<Snapshot> {
  return buildSnapshot(w.restaurant, readDesign(w.restaurant.design), await getDraft(w.rid));
}
