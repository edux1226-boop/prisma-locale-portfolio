import { ALLERGENS } from './allergens';
import { fold } from './ingredients';
import { parseCents } from './money';

export type ImportItem = {
  name: string; description: string; price_cents: number | null; price_note: string; ingredients: string; allergens: string[];
  variants: { name: string; price_cents: number }[];
  /** Testo letterale da cui viene la riga: chi controlla lo confronta con l'originale. */
  source: string; doubts: string[];
};
export type ImportCategory = { name: string; items: ImportItem[] };
export type ImportResult = { method: 'table' | 'text' | 'ai'; categories: ImportCategory[]; notes: string[] };

const COLUMNS: Record<string, RegExp> = {
  name: /^(nome|piatto|nome piatto|prodotto|voce|articolo|name|dish|item)$/, price: /^(prezzo|prezzi|costo|importo|euro|€|price)( .*)?$/,
  category: /^(categoria|sezione|portata|reparto|category|section)$/, description: /^(descrizione|dettagli|description)$/,
  ingredients: /^(ingredienti|composizione|ingredients)$/, allergens: /^(allergeni|allergene|allergens)$/, note: /^(note|nota|unita|formato|notes)$/,
};

/** Riconosce gli allergeni scritti per esteso. I numeri senza legenda non si interpretano. */
export function readAllergens(text: string): { keys: string[]; unknown: string[] } {
  const keys = new Set<string>(), unknown: string[] = [];
  for (const part of text.split(/[,;/\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const hit = Object.entries(ALLERGENS).find(([k, v]) => fold(part) === k.replaceAll('_', ' ') || Object.values(v).some((n) => fold(n) === fold(part)));
    if (hit) keys.add(hit[0]); else unknown.push(part);
  }
  return { keys: [...keys], unknown };
}

const item = (x: Partial<ImportItem> & { name: string; source: string }): ImportItem => {
  const i: ImportItem = { description: '', price_cents: null, price_note: '', ingredients: '', allergens: [], variants: [], doubts: [], ...x };
  if (i.price_cents == null && !i.price_note && !i.variants.length) i.doubts.push('Prezzo non trovato');
  return i;
};
const group = (rows: { category: string; item: ImportItem }[]): ImportCategory[] => {
  const m = new Map<string, ImportItem[]>();
  for (const r of rows) m.set(r.category, [...(m.get(r.category) ?? []), r.item]);
  return [...m].map(([name, items]) => ({ name, items }));
};

/** Righe di un foglio. null se non si riconosce una colonna con il nome dei piatti. */
export function fromTable(rows: string[][], sheet = 'Menù'): ImportCategory[] | null {
  const at = rows.slice(0, 15).findIndex((r) => r.some((c) => COLUMNS.name.test(fold(c.trim()))));
  if (at < 0) return null;
  const col = Object.fromEntries(Object.entries(COLUMNS).map(([k, re]) => [k, rows[at].findIndex((c) => re.test(fold(c.trim())))]));
  let current = sheet;
  const out: { category: string; item: ImportItem }[] = [];
  for (const r of rows.slice(at + 1)) {
    const get = (k: string) => (col[k] >= 0 ? (r[col[k]] ?? '').trim() : '');
    const name = get('name');
    if (get('category')) current = get('category');
    if (!name) continue;
    const raw = get('price'), cents = parseCents(raw), all = readAllergens(get('allergens'));
    out.push({ category: current, item: item({
      name, description: get('description'), ingredients: get('ingredients'), allergens: all.keys, price_cents: cents, price_note: cents == null ? raw : get('note'),
      source: r.filter(Boolean).join(' | '), doubts: all.unknown.length ? [`Allergeni non riconosciuti: ${all.unknown.join(', ')}`] : [],
    }) });
  }
  return out.length ? group(out) : null;
}

export function parseCsv(text: string): string[][] {
  const first = text.slice(0, text.indexOf('\n') < 0 ? undefined : text.indexOf('\n'));
  const sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  const push = () => { rows.at(-1)!.push(cell); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) push();
    else if (c === '\n') { push(); rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  push();
  return rows.filter((r) => r.some((c) => c.trim()));
}

const PRICE = /(?:€|eur(?:o)?)?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur(?:o)?)?\s*$/i;
/** Testo semplice: una riga che finisce con un prezzo è un piatto, quella sotto lo descrive. */
export function fromText(text: string): ImportCategory[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => /[\p{L}\d]/u.test(l));
  const priced = (l: string) => { const m = PRICE.exec(l); return m && m.index > 1 && (/€|eur/i.test(l) || /[.,]\d{1,2}\s*€?$/.test(l) || /[.\s…_-]{2,}\d+$/.test(l) || /\s\d{1,3}$/.test(l)) ? m : null; };
  const rows: { category: string; item: ImportItem }[] = [];
  let category = 'Menù', last: ImportItem | null = null;
  for (const [i, l] of lines.entries()) {
    const m = priced(l);
    if (m) {
      const name = l.slice(0, m.index).replace(/[\s.…_:€-]+$/u, '').trim();
      if (!name) continue;
      last = item({ name, price_cents: parseCents(m[1]), source: l });
      rows.push({ category, item: last });
      continue;
    }
    const next = lines[i + 1];
    const title = l.length <= 40 && !/[.,;]$/.test(l) && (l === l.toUpperCase() || (!!next && !!priced(next) && !!last?.description) || !last);
    if (title) { category = l === l.toUpperCase() ? l[0] + l.slice(1).toLowerCase() : l; last = null; }
    else if (last) { last.description = [last.description, l].filter(Boolean).join(' '); last.source += `\n${l}`; }
  }
  return group(rows);
}
