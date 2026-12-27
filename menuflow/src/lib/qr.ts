import QRCode from 'qrcode';
import { z } from 'zod';
import { contrast } from './design';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Colore non valido');
export const QrStyleSchema = z.object({
  dark: hex.default('#111111'), light: hex.default('#FFFFFF'), shape: z.enum(['square', 'round']).default('square'),
  logo: z.boolean().default(false), text: z.string().trim().max(60).default('Inquadra per leggere il menù'),
}).refine((s) => contrast(s.dark, s.light) >= 4.5 && contrast(s.dark, '#FFFFFF') > contrast(s.light, '#FFFFFF'), 'Questi colori rendono il QR difficile da leggere: usa un segno scuro su fondo chiaro.');
export type QrStyle = z.infer<typeof QrStyleSchema>;
export const readQrStyle = (raw: unknown): QrStyle => { const p = QrStyleSchema.safeParse(raw ?? {}); return p.success ? p.data : QrStyleSchema.parse({}); };

export type QrShape = { size: number; dark: string; hole: { at: number; side: number } | null };
const QUIET = 4;

/** Disegna i moduli come un unico tracciato, in unità di modulo: resta nitido a qualunque misura di stampa. */
export function qrShape(url: string, style: Pick<QrStyle, 'shape'>, withLogo: boolean): QrShape {
  // Correzione massima quando il logo copre il centro.
  const { modules } = QRCode.create(url, { errorCorrectionLevel: withLogo ? 'H' : 'Q' });
  const n = modules.size, size = n + QUIET * 2;
  const side = withLogo ? Math.round(n * .25) | 1 : 0, from = (n - side) / 2;
  const hidden = (x: number, y: number) => side > 0 && x >= from && x < from + side && y >= from && y < from + side;
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const box = (x: number, y: number, w: number, h: number, r: number, reverse = false) => r === 0
    ? (reverse ? `M${x} ${y}v${h}h${w}v${-h}z` : `M${x} ${y}h${w}v${h}h${-w}z`)
    : reverse ? `M${x + r} ${y}a${r} ${r} 0 0 0 ${-r} ${r}v${h - 2 * r}a${r} ${r} 0 0 0 ${r} ${r}h${w - 2 * r}a${r} ${r} 0 0 0 ${r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 0 ${-r} ${-r}z`
      : `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const round = style.shape === 'round';
  let d = '';
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    const [a, b] = [x + QUIET, y + QUIET];
    d += box(a, b, 7, 7, round ? 2 : 0) + box(a + 1, b + 1, 5, 5, round ? 1.3 : 0, true) + box(a + 2, b + 2, 3, 3, round ? 1 : 0);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const on = (k: number) => k < n && !!modules.get(y, k) && !hidden(k, y) && !finder(k, y);
    if (!on(x)) continue;
    let w = 1;
    while (on(x + w)) w++;
    d += box(x + QUIET, y + QUIET, w, 1, round ? .5 : 0);
    x += w;
  }
  return { size, dark: d, hole: side ? { at: from + QUIET, side } : null };
}
