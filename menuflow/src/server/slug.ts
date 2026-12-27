import 'server-only';
import type { Tx } from './db';

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

export async function freeSlug(sql: Tx, name: string): Promise<string> {
  const base = slugify(name).padEnd(2, 'x');
  const taken = new Set((await sql<{ slug: string }[]>`select slug from restaurants where slug = ${base} or slug like ${base + '-%'}`).map((r) => r.slug));
  for (let n = 1; ; n++) {
    const s = n === 1 ? base : `${base}-${n}`;
    if (!taken.has(s)) return s;
  }
}
