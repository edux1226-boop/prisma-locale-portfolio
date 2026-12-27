import { z } from 'zod';
import { ALLERGEN_KEYS, TAG_KEYS } from './allergens';
import { LANGS, type Lang } from './langs';
import type { Design } from './design';
import type { Features } from './plans';

// ---------------------------------------------------------------- traduzioni
export const TrSchema = z.object({
  name: z.string().max(160).default(''),
  description: z.string().max(1000).default(''),
  ingredients: z.string().max(1000).default(''),
  note: z.string().max(400).default(''),
  /** Traduzioni delle varianti: id del gruppo o della scelta → testo */
  options: z.record(z.string(), z.string().max(120)).default({}),
  /** Le traduzioni non confermate non vengono mai pubblicate. */
  ok: z.boolean().default(false),
});
export type Tr = z.infer<typeof TrSchema>;
export const I18nSchema = z.partialRecord(z.enum(LANGS), TrSchema).default({});
export type I18n = Partial<Record<Lang, Tr>>;

// ---------------------------------------------------------------- varianti
export const OptionGroupSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1, 'Dai un nome al gruppo di varianti').max(80),
  type: z.enum(['single', 'multi']),
  required: z.boolean().default(false),
  choices: z.array(z.object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1, 'Dai un nome a ogni scelta').max(80),
    delta_cents: z.number().int().min(-100_000).max(100_000),
  })).min(1, 'Aggiungi almeno una scelta').max(40),
});
export type OptionGroup = z.infer<typeof OptionGroupSchema>;

export const ItemInputSchema = z.object({
  category_id: z.uuid(),
  name: z.string().trim().min(1, 'Scrivi il nome del piatto').max(160),
  description: z.string().trim().max(1000).default(''),
  price_cents: z.number().int().min(0).max(10_000_00).nullable(),
  price_note: z.string().trim().max(60).default(''),
  ingredients: z.string().trim().max(1000).default(''),
  allergens: z.array(z.enum(ALLERGEN_KEYS)).default([]),
  tags: z.array(z.enum(TAG_KEYS)).default([]),
  note: z.string().trim().max(400).default(''),
  options: z.array(OptionGroupSchema).max(12).default([]),
  featured: z.boolean().default(false),
  hidden: z.boolean().default(false),
  photo_key: z.string().max(120).nullable().default(null),
  i18n: I18nSchema,
});
export type ItemInput = z.infer<typeof ItemInputSchema>;

export type DraftItem = ItemInput & {
  id: string; available: boolean; needs_review: boolean; position: number;
};
export type DraftCategory = {
  id: string; name: string; description: string; hidden: boolean; position: number; i18n: I18n; items: DraftItem[];
};

// ---------------------------------------------------------------- versione pubblicata
export type SnapItem = {
  id: string; name: string; description: string; price: number | null; price_note: string; ingredients: string;
  allergens: string[]; tags: string[]; note: string; photo: string | null; options: OptionGroup[]; featured: boolean; i18n: I18n;
};
export type SnapCategory = { id: string; name: string; description: string; i18n: I18n; items: SnapItem[] };
export type Snapshot = {
  v: 1;
  restaurant: {
    name: string; kind: string; address: string; phone: string; description: string;
    logo: string | null; cover: string | null; currency: string; default_lang: Lang; langs: Lang[];
  };
  design: Design;
  categories: SnapCategory[];
};

type RestaurantForSnap = {
  name: string; kind: string; address: string; phone: string; description: string; logo_key: string | null;
  cover_key: string | null; currency: string; default_lang: string; langs: string[];
};

export function buildSnapshot(r: RestaurantForSnap, design: Design, categories: DraftCategory[]): Snapshot {
  const okOnly = (i18n: I18n): I18n =>
    Object.fromEntries(Object.entries(i18n).filter(([l, tr]) => tr?.ok && r.langs.includes(l))) as I18n;
  return {
    v: 1,
    restaurant: {
      name: r.name, kind: r.kind, address: r.address, phone: r.phone, description: r.description,
      logo: r.logo_key, cover: r.cover_key, currency: r.currency, default_lang: r.default_lang as Lang, langs: r.langs as Lang[],
    },
    design,
    categories: categories.filter((c) => !c.hidden).map((c) => ({
      id: c.id, name: c.name, description: c.description, i18n: okOnly(c.i18n),
      items: c.items.filter((i) => !i.hidden).map((i) => ({
        id: i.id, name: i.name, description: i.description, price: i.price_cents, price_note: i.price_note,
        ingredients: i.ingredients, allergens: i.allergens, tags: i.tags, note: i.note, photo: i.photo_key,
        options: i.options, featured: i.featured, i18n: okOnly(i.i18n),
      })),
    })).filter((c) => c.items.length > 0),
  };
}

/** Toglie dal menù pubblicato ciò che il piano attuale non comprende (per esempio dopo un cambio di piano). */
export function applyPlan(s: Snapshot, f: Features): Snapshot {
  return {
    ...s,
    restaurant: { ...s.restaurant, langs: f.multilingual ? s.restaurant.langs : [s.restaurant.default_lang] },
    categories: s.categories.map((c) => ({
      ...c,
      items: c.items.map((i) => ({ ...i, allergens: f.allergens ? i.allergens : [], featured: f.featured && i.featured })),
    })),
  };
}

export type Problem = { level: 'block' | 'warn'; text: string; item_id?: string };

export function checkDraft(categories: DraftCategory[], langs: string[], defaultLang: string): Problem[] {
  const out: Problem[] = [];
  const items = categories.filter((c) => !c.hidden).flatMap((c) => c.items).filter((i) => !i.hidden);
  if (!items.length) out.push({ level: 'block', text: 'Il menù è vuoto: aggiungi almeno un piatto.' });
  for (const i of items) {
    if (i.needs_review) out.push({ level: 'block', text: `«${i.name}» è stato importato e va ancora controllato.`, item_id: i.id });
    if (i.price_cents == null && !i.price_note) out.push({ level: 'block', text: `«${i.name}» non ha un prezzo.`, item_id: i.id });
  }
  for (const lang of langs.filter((l) => l !== defaultLang)) {
    const n = items.filter((i) => !i.i18n[lang as Lang]?.ok).length;
    if (n) out.push({ level: 'warn', text: `${n} ${n === 1 ? 'piatto non ha' : 'piatti non hanno'} una traduzione confermata in ${lang.toUpperCase()}: si vedrà il testo originale.` });
  }
  return out;
}

/** Confronto indipendente dall'ordine delle chiavi: jsonb non lo conserva. */
const canon = (v: unknown): string => JSON.stringify(v, (_, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);

/** Elenco leggibile delle differenze tra due pubblicazioni. */
export function diffSnapshots(a: Snapshot | null, b: Snapshot, fmt: (c: number) => string): string[] {
  if (!a) return ['Prima pubblicazione del menù'];
  const out: string[] = [];
  const flat = (s: Snapshot) => new Map(s.categories.flatMap((c) => c.items.map((i) => [i.id, { ...i, cat: c.name }] as const)));
  const [x, y] = [flat(a), flat(b)];
  for (const [id, i] of y) {
    const old = x.get(id);
    if (!old) { out.push(`Aggiunto «${i.name}»`); continue; }
    if (old.name !== i.name) out.push(`«${old.name}» ora si chiama «${i.name}»`);
    if (old.price !== i.price) out.push(`Prezzo di «${i.name}»: ${old.price == null ? 'nessuno' : fmt(old.price)} → ${i.price == null ? i.price_note || 'nessuno' : fmt(i.price)}`);
    if (old.cat !== i.cat) out.push(`«${i.name}» spostato in ${i.cat}`);
    if (canon(old.allergens) !== canon(i.allergens)) out.push(`Allergeni di «${i.name}» aggiornati`);
    const rest = (z: typeof i) => canon([z.description, z.ingredients, z.note, z.tags, z.options, z.photo, z.featured, z.price_note, z.i18n]);
    if (rest(old) !== rest(i)) out.push(`Dettagli di «${i.name}» aggiornati`);
  }
  for (const [id, i] of x) if (!y.has(id)) out.push(`Tolto «${i.name}»`);
  const cats = (s: Snapshot) => canon(s.categories.map((c) => [c.name, c.description, c.i18n]));
  if (cats(a) !== cats(b)) out.push('Categorie aggiornate');
  const order = (s: Snapshot) => s.categories.flatMap((c) => c.items.map((i) => i.id)).join();
  if (!out.length && order(a) !== order(b)) out.push('Ordine dei piatti cambiato');
  if (canon(a.design) !== canon(b.design)) out.push('Aspetto del menù aggiornato');
  if (canon(a.restaurant) !== canon(b.restaurant)) out.push('Dati del locale aggiornati');
  return out;
}

// ---------------------------------------------------------------- prezzo di una riga d'ordine
export type LineInput = { item_id: string; quantity: number; choices: string[]; note: string };
export type PricedLine = { item_id: string; name: string; quantity: number; unit_cents: number; choices: { group: string; name: string; delta_cents: number }[]; note: string };

/** Calcola il prezzo dal menù pubblicato. Il prezzo mandato dal telefono non viene mai usato. */
export function priceLine(item: SnapItem, line: LineInput): PricedLine | string {
  if (item.price == null) return `«${item.name}» si ordina a voce: chiedi al personale.`;
  const choices: PricedLine['choices'] = [];
  const known = new Set<string>();
  for (const g of item.options) {
    const picked = g.choices.filter((c) => line.choices.includes(c.id));
    g.choices.forEach((c) => known.add(c.id));
    if (g.required && !picked.length) return `Scegli ${g.name.toLowerCase()} per «${item.name}».`;
    if (g.type === 'single' && picked.length > 1) return `Per «${item.name}» si può scegliere un solo valore in ${g.name.toLowerCase()}.`;
    choices.push(...picked.map((c) => ({ group: g.name, name: c.name, delta_cents: c.delta_cents })));
  }
  if (line.choices.some((c) => !known.has(c))) return `Le varianti di «${item.name}» sono cambiate: riapri il piatto e scegli di nuovo.`;
  const unit = Math.max(0, item.price + choices.reduce((s, c) => s + c.delta_cents, 0));
  return { item_id: item.id, name: item.name, quantity: line.quantity, unit_cents: unit, choices, note: line.note };
}

/** Testo nella lingua scelta, con ripiego sull'originale. */
export function tr<T extends { name: string; description: string; i18n: I18n }>(x: T, lang: Lang, key: 'name' | 'description'): string {
  return x.i18n[lang]?.[key] || x[key];
}
