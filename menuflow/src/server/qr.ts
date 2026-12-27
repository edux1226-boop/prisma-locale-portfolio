import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { AppError } from '@/lib/errors';
import { qrShape, readQrStyle, type QrStyle } from '@/lib/qr';
import { asTenant } from './db';
import { env } from './env';
import { readImage } from './storage';
import type { Workspace } from './workspace';

export type QrRow = { id: string; code: string; active: boolean; table_id: string | null; number: number | null; label: string; area: string; scans: number; last_scan: Date | null };
export const qrUrl = (code: string) => `${env.appUrl}/q/${code}`;

export const listQr = (rid: string) => asTenant(rid, (sql) => sql<QrRow[]>`
  select q.id, q.code, q.active, q.table_id, t.number, coalesce(t.label, '') as label, coalesce(t.area, '') as area,
    count(e.id)::int scans, max(e.at) last_scan
  from qr_codes q left join dining_tables t on t.id = q.table_id
    left join menu_events e on e.type = 'scan' and e.at > now() - interval '30 days' and e.table_number is not distinct from t.number
  group by q.id, t.id order by t.number nulls first`);

export const fontFile = (name: string) => path.join(process.cwd(), 'assets/pdf-fonts', `${name}.ttf`);
let face: fontkit.Font | undefined;
/** Testo trasformato in tracciato: chi stampa non deve avere il carattere installato. */
function textPath(text: string, size: number, centerX: number, baseline: number, maxWidth: number) {
  face ??= fontkit.create(readFileSync(fontFile('albert-sans-700'))) as fontkit.Font;
  const run = face.layout(text);
  const k = Math.min(size / face.unitsPerEm, maxWidth / run.advanceWidth);
  let x = centerX - (run.advanceWidth * k) / 2;
  return run.glyphs.map((g, i) => { const p = `<path transform="translate(${x.toFixed(3)} ${baseline.toFixed(3)}) scale(${k.toFixed(6)} ${(-k).toFixed(6)})" d="${g.path.toSVG()}"/>`; x += run.positions[i].xAdvance * k; return p; }).join('');
}

export async function logoPng(w: Workspace): Promise<Buffer | null> {
  const key = w.restaurant.logo_key;
  const img = key ? await readImage(key) : null;
  return img ? sharp(img).resize({ width: 400, height: 400, fit: 'inside' }).png().toBuffer() : null;
}

export async function qrSvg(url: string, style: QrStyle, opts: { title?: string; logo: Buffer | null; caption: boolean }): Promise<string> {
  const logo = style.logo ? opts.logo : null;
  const s = qrShape(url, style, !!logo);
  const lines = opts.caption ? [opts.title ? { t: opts.title, size: s.size * .13 } : null, style.text ? { t: style.text, size: s.size * .062 } : null].filter((x) => x !== null) : [];
  let y = s.size - 1, caption = '';
  for (const l of lines) { y += l.size * 1.05; caption += textPath(l.t, l.size, s.size / 2, y, s.size * .88); y += l.size * .25; }
  const height = lines.length ? y + 2 : s.size;
  const pad = s.hole && { at: s.hole.at + .6, side: s.hole.side - 1.2 };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.size} ${height.toFixed(3)}" width="${s.size * 20}" height="${(height * 20).toFixed(0)}"><rect width="100%" height="100%" fill="${style.light}"/><g fill="${style.dark}"><path d="${s.dark}"/>${caption}</g>${pad && logo ? `<image x="${pad.at}" y="${pad.at}" width="${pad.side}" height="${pad.side}" href="data:image/png;base64,${logo.toString('base64')}"/>` : ''}</svg>`;
}

/** Un singolo QR pronto da scaricare. PNG a 2400 pixel: 20 centimetri a 300 dpi. */
export async function qrFile(w: Workspace, id: string, format: 'svg' | 'png', caption: boolean) {
  const q = (await listQr(w.rid)).find((x) => x.id === id);
  if (!q) throw new AppError('QR non trovato.', 404);
  const svg = await qrSvg(qrUrl(q.code), readQrStyle(w.restaurant.qr_style), { title: q.number ? tableName(q) : undefined, logo: await logoPng(w), caption });
  const name = `qr-${w.restaurant.slug}${q.number ? `-tavolo-${q.number}` : ''}.${format}`;
  return { name, type: format === 'svg' ? 'image/svg+xml' : 'image/png', body: format === 'svg' ? Buffer.from(svg) : await sharp(Buffer.from(svg), { density: 72 * 6 }).resize({ width: 2400 }).png().toBuffer() };
}
export const tableName = (q: Pick<QrRow, 'number' | 'label'>) => q.label || `Tavolo ${q.number}`;
