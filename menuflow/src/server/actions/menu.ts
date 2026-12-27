'use server';
import { z } from 'zod';
import { DesignSchema } from '@/lib/design';
import { AppError } from '@/lib/errors';
import { ALLERGEN_KEYS } from '@/lib/allergens';
import { LANGS, type Lang } from '@/lib/langs';
import { I18nSchema, ItemInputSchema, type ItemInput } from '@/lib/menu';
import { act } from '../action';
import { describeDish, organize, suggestLook, translate, type DescribeInput, type TrSource } from '../ai';
import { audit } from '../audit';
import { asTenant } from '../db';
import { actorOf, assertCanEdit, getDraft, publish, reorder, restoreVersion, saveDesign, saveItem, setLanguages } from '../menu';
import { KEY_RE } from '../storage';
import { workspaceFor } from '../workspace';

const uuid = z.uuid('Elemento non valido.');
const editor = async (rid: string) => { const w = await workspaceFor(rid); await assertCanEdit(w); return w; };

export async function saveItemAction(rid: string, id: string | null, input: ItemInput) {
  return act('item.save', async () => saveItem(await workspaceFor(rid), id && uuid.parse(id), ItemInputSchema.parse(input)));
}
export async function deleteItemAction(rid: string, id: string) {
  return act('item.delete', async () => {
    await editor(rid);
    await asTenant(rid, (sql) => sql`delete from items where id = ${uuid.parse(id)}`);
  });
}

const CategoryInput = z.object({ name: z.string().trim().min(1, 'Dai un nome alla categoria').max(80), description: z.string().trim().max(300).default(''), hidden: z.boolean().default(false), i18n: I18nSchema.optional() });
export async function saveCategoryAction(rid: string, id: string | null, input: z.input<typeof CategoryInput>) {
  return act('category.save', async () => {
    await editor(rid);
    const { i18n, ...d } = CategoryInput.parse(input);
    return asTenant(rid, async (sql) => {
      const row = { ...d, ...(i18n ? { i18n: sql.json(i18n as never) } : {}), updated_at: new Date() } as Record<string, unknown>;
      const [c] = id ? await sql<{ id: string }[]>`update categories set ${sql(row)} where id = ${uuid.parse(id)} returning id`
        : await sql<{ id: string }[]>`insert into categories ${sql({ ...row, restaurant_id: rid })} returning id`;
      if (!c) throw new AppError('La categoria non esiste più.');
      if (!id) await sql`update categories set position = (select coalesce(max(position), -1) + 1 from categories) where id = ${c.id}`;
      return c.id;
    });
  });
}
export async function deleteCategoryAction(rid: string, id: string) {
  return act('category.delete', async () => {
    await editor(rid);
    await asTenant(rid, (sql) => sql`delete from categories where id = ${uuid.parse(id)}`);
  });
}

const Order = z.array(z.object({ category: z.uuid(), items: z.array(z.uuid()) })).max(200);
export async function reorderAction(rid: string, order: z.input<typeof Order>) {
  return act('menu.reorder', async () => reorder(await workspaceFor(rid), Order.parse(order)));
}

/** Vale subito, senza pubblicare e senza consumare modifiche: un piatto finito è un fatto, non un cambio di menù. */
export async function availabilityAction(rid: string, id: string, available: boolean) {
  return act('item.availability', async () => {
    const w = await workspaceFor(rid, { feature: 'availability', devices: true });
    await asTenant(rid, async (sql) => {
      const [i] = await sql<{ name: string }[]>`update items set available = ${available} where id = ${uuid.parse(id)} returning name`;
      if (!i) throw new AppError('Il piatto non esiste più.');
      await audit(sql, actorOf(w), rid, 'item.availability', `«${i.name}» ${available ? 'di nuovo disponibile' : 'segnato come finito'}`);
    });
  });
}

export async function publishAction(rid: string, input: { kind: 'change' | 'technical'; note: string }) {
  return act('menu.publish', async () => {
    const d = z.object({ kind: z.enum(['change', 'technical']), note: z.string().trim().max(300) }).parse(input);
    return publish(await workspaceFor(rid), d);
  });
}
export async function restoreAction(rid: string, versionId: string) {
  return act('menu.restore', async () => restoreVersion(await workspaceFor(rid), uuid.parse(versionId)));
}
export async function languagesAction(rid: string, langs: Lang[]) {
  return act('menu.languages', async () => setLanguages(await workspaceFor(rid), z.array(z.enum(LANGS)).parse(langs)));
}

export async function designAction(rid: string, input: { design: z.input<typeof DesignSchema>; logo: string | null; cover: string | null }) {
  return act('menu.design', async () => {
    const w = await workspaceFor(rid);
    const key = (kind: string, v: string | null) => { if (v && !(KEY_RE.test(v) && v.startsWith(`${rid}/${kind}-`))) throw new AppError('Immagine non valida: caricala di nuovo.'); return v; };
    await saveDesign(w, DesignSchema.parse(input.design));
    await asTenant(rid, async (sql) => {
      await sql`update restaurants set logo_key = ${key('logo', input.logo)}, cover_key = ${key('cover', input.cover)}`;
      await audit(sql, actorOf(w), rid, 'menu.design', 'Aspetto del menù modificato');
    });
  });
}

const TrInput = z.array(z.object({ kind: z.enum(['item', 'category']), id: z.uuid(), tr: z.object({ name: z.string().trim().max(160), description: z.string().trim().max(1000), ingredients: z.string().trim().max(1000), note: z.string().trim().max(400), options: z.record(z.string(), z.string().max(120)) }) })).max(300);
/** Salva traduzioni lette e confermate da una persona: da qui in poi si possono pubblicare. */
export async function saveTranslationsAction(rid: string, lang: Lang, rows: z.input<typeof TrInput>) {
  return act('menu.translations', async () => {
    const w = await workspaceFor(rid, { feature: 'multilingual' });
    await assertCanEdit(w);
    if (!w.restaurant.langs.includes(z.enum(LANGS).parse(lang))) throw new AppError('Questa lingua non è attiva.');
    const list = TrInput.parse(rows);
    if (list.some((r) => !r.tr.name)) throw new AppError('Ogni traduzione confermata deve avere almeno il nome.');
    await asTenant(rid, async (sql) => {
      for (const r of list) await sql`update ${sql(r.kind === 'item' ? 'items' : 'categories')} set i18n = i18n || ${sql.json({ [lang]: { ...r.tr, ok: true } } as never)} where id = ${r.id}`;
    });
    return list.length;
  });
}

const ImportInput = z.array(z.object({
  name: z.string().trim().min(1).max(80),
  items: z.array(z.object({
    name: z.string().trim().min(1, 'Ogni piatto deve avere un nome').max(160), description: z.string().trim().max(1000), price_cents: z.number().int().min(0).max(10_000_00).nullable(), price_note: z.string().trim().max(60),
    ingredients: z.string().trim().max(1000), allergens: z.array(z.enum(ALLERGEN_KEYS)), checked: z.boolean(),
    variants: z.array(z.object({ name: z.string().trim().max(80), price_cents: z.number().int().min(0) })).max(40),
  })),
})).max(100);
/** Aggiunge alla bozza le righe importate. Quelle non ancora controllate bloccano la pubblicazione. */
export async function importAction(rid: string, input: z.input<typeof ImportInput>) {
  return act('menu.import', async () => {
    const w = await editor(rid);
    const cats = ImportInput.parse(input).filter((c) => c.items.length);
    const total = cats.reduce((n, c) => n + c.items.length, 0);
    if (!total) throw new AppError('Non ci sono piatti da aggiungere.');
    if (total > 1000) throw new AppError('Si possono importare al massimo 1000 piatti alla volta.');
    await asTenant(rid, async (sql) => {
      const have = await sql<{ id: string; name: string }[]>`select id, name from categories`;
      let [{ p }] = await sql<{ p: number }[]>`select coalesce(max(position), -1)::int p from categories`;
      for (const c of cats) {
        let id = have.find((h) => h.name.toLowerCase() === c.name.toLowerCase())?.id;
        if (!id) [{ id }] = await sql<{ id: string }[]>`insert into categories ${sql({ restaurant_id: rid, name: c.name, position: ++p })} returning id`;
        const [{ q }] = await sql<{ q: number }[]>`select coalesce(max(position), -1)::int q from items where category_id = ${id}`;
        await sql`insert into items ${sql(c.items.map((i, k) => {
          // Più formati con prezzi diversi diventano una variante obbligatoria: il prezzo base è il più basso.
          const vs = i.variants.filter((v) => v.name);
          const base = vs.length ? Math.min(...vs.map((v) => v.price_cents)) : i.price_cents;
          return {
            restaurant_id: rid, category_id: id!, name: i.name, description: i.description, price_cents: base, price_note: i.price_note, ingredients: i.ingredients,
            allergens: w.plan.features.allergens ? i.allergens : [], needs_review: !i.checked, position: q + k + 1,
            options: sql.json((vs.length > 1 ? [{ id: crypto.randomUUID(), name: 'Formato', type: 'single', required: true, choices: vs.map((v) => ({ id: crypto.randomUUID(), name: v.name, delta_cents: v.price_cents - base! })) }] : []) as never),
          };
        }) as Record<string, unknown>[])}`;
      }
      await audit(sql, actorOf(w), rid, 'menu.import', `Importati ${total} piatti nella bozza`);
    });
    return total;
  });
}

// ---------------------------------------------------------------- assistente: propone, non salva mai
export async function describeAction(rid: string, mode: 'write' | 'improve' | 'fix', input: DescribeInput) {
  return act('ai.describe', async () => {
    const w = await editor(rid);
    const s = z.string().trim().max(1000);
    const d = z.object({ name: s.min(1, 'Scrivi prima il nome del piatto'), ingredients: s, description: s, category: s }).parse(input);
    if (mode !== 'write' && !d.description) throw new AppError('Non c\'è ancora una descrizione da correggere.');
    return describeDish(w, z.enum(['write', 'improve', 'fix']).parse(mode), d);
  });
}
export async function translateAction(rid: string, lang: Lang, ids: string[]) {
  return act('ai.translate', async () => {
    const w = await workspaceFor(rid, { feature: 'multilingual' });
    await assertCanEdit(w);
    const want = new Set(z.array(z.uuid()).max(25, 'Traduci al massimo 25 voci per volta.').parse(ids));
    const draft = await getDraft(rid);
    const src: TrSource[] = draft.flatMap((c) => [
      { id: c.id, name: c.name, description: c.description, ingredients: '', note: '', options: [] },
      ...c.items.map((i) => ({ id: i.id, name: i.name, description: i.description, ingredients: i.ingredients, note: i.note, options: i.options })),
    ]).filter((x) => want.has(x.id));
    if (!src.length) throw new AppError('Non c\'è nulla da tradurre.');
    return translate(w, z.enum(LANGS).parse(lang), src);
  });
}
export async function organizeAction(rid: string) {
  return act('ai.organize', async () => {
    const w = await editor(rid);
    const draft = await getDraft(rid);
    if (draft.flatMap((c) => c.items).length < 3) throw new AppError('Aggiungi almeno tre piatti: con meno non c\'è nulla da organizzare.');
    return organize(w, draft);
  });
}
const Groups = z.array(z.object({ name: z.string().trim().min(1).max(80), item_ids: z.array(z.uuid()) })).max(60);
export async function applyGroupsAction(rid: string, input: z.input<typeof Groups>) {
  return act('menu.organize', async () => {
    const w = await editor(rid);
    const groups = Groups.parse(input);
    await asTenant(rid, async (sql) => {
      const all = (await sql<{ id: string }[]>`select id from items`).map((i) => i.id).sort().join();
      if (groups.flatMap((g) => g.item_ids).sort().join() !== all) throw new AppError('Il menù è cambiato nel frattempo: chiedi una nuova proposta.');
      const have = await sql<{ id: string; name: string }[]>`select id, name from categories`;
      const used = new Set<string>();
      for (const [position, g] of groups.entries()) {
        let id = have.find((h) => h.name.toLowerCase() === g.name.toLowerCase() && !used.has(h.id))?.id;
        if (!id) [{ id }] = await sql<{ id: string }[]>`insert into categories ${sql({ restaurant_id: rid, name: g.name })} returning id`;
        used.add(id!);
        await sql`update categories set position = ${position} where id = ${id!}`;
        await sql`update items set category_id = ${id!}, position = o.p from unnest(${g.item_ids}::uuid[]) with ordinality o(id, p) where items.id = o.id`;
      }
      await sql`delete from categories c where not exists (select 1 from items i where i.category_id = c.id)`;
      await audit(sql, actorOf(w), rid, 'menu.organize', 'Categorie riorganizzate');
    });
  });
}
export async function suggestLookAction(rid: string) {
  return act('ai.look', async () => suggestLook(await editor(rid), await getDraft(rid)));
}
