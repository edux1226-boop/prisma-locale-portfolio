import { mkdirSync, writeFileSync } from 'node:fs';
import jsQR from 'jsqr';
import sharp from 'sharp';
import { getDocumentProxy } from 'unpdf';
import { describe, expect, it } from 'vitest';
import { designFor, TEMPLATE_IDS } from '@/lib/design';
import type { SnapItem, Snapshot } from '@/lib/menu';
import { QrStyleSchema } from '@/lib/qr';
import { menuPdf } from '@/server/pdf/menu-pdf';
import { qrPdf } from '@/server/pdf/qr-pdf';
import { qrSvg } from '@/server/qr';

const OUT = process.env.PRINT_OUT;
const keep = (name: string, b: Buffer) => { if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${name}`, b); } };
const url = 'https://menuflow.example/q/Ab3dEf7hJk';
const read = async (png: Buffer) => { const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data; };
const logo = await sharp({ create: { width: 300, height: 300, channels: 4, background: '#C8201C' } }).png().toBuffer();

describe('QR', () => {
  it.each([
    ['base', {}, false], ['tondo a colori', { shape: 'round', dark: '#7A1610', light: '#FFF6E5' }, false],
    ['con logo', { logo: true }, true], ['tondo con logo', { shape: 'round', logo: true, dark: '#0A3D62' }, true],
  ] as const)('si legge da un telefono: %s', async (_, style, withLogo) => {
    const svg = await qrSvg(url, QrStyleSchema.parse(style), { title: 'Tavolo 12', logo: withLogo ? logo : null, caption: true });
    const png = await sharp(Buffer.from(svg)).resize({ width: 500 }).png().toBuffer();
    keep(`qr-${_}.png`, png);
    expect(await read(png)).toBe(url);
  });
  it('rifiuta colori che non si leggono', () => {
    expect(QrStyleSchema.safeParse({ dark: '#FFD21F', light: '#FFFFFF' }).success).toBe(false);
    expect(QrStyleSchema.safeParse({ dark: '#FFFFFF', light: '#111111' }).success).toBe(false);
  });
  it('impagina i fogli da ritagliare', async () => {
    const tags = Array.from({ length: 14 }, (_, i) => ({ url: `${url}${i}`, title: `Tavolo ${i + 1}` }));
    const pdf = await qrPdf('Pizzeria Lanterna', tags, QrStyleSchema.parse({ logo: true, shape: 'round' }), logo, 6);
    keep('fogli.pdf', pdf);
    expect((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBe(3);
  });
});

async function readable(pdf: Buffer) {
  // Ogni riga di testo ha il suo posto: niente sovrapposizioni e niente fuori dal foglio.
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  for (let n = 1; n <= doc.numPages; n++) {
    const runs = (await (await doc.getPage(n)).getTextContent()).items.flatMap((i) => ('str' in i && i.str.trim() ? [{ t: i.str, x: i.transform[4], y: i.transform[5], w: i.width }] : []));
    for (const [k, a] of runs.entries()) {
      expect(a.x + a.w, `«${a.t}» esce dal foglio`).toBeLessThan(595 - 30);
      for (const b of runs.slice(k + 1)) expect(Math.abs(a.y - b.y) < 5 && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1, `«${a.t}» copre «${b.t}»`).toBe(false);
    }
  }
  return doc.numPages;
}

describe('PDF del menù', () => {
  const item = (n: number): SnapItem => ({ id: String(n), name: ['Margherita', 'Pappardelle al ragù di cinghiale', 'Tiramisù della casa', 'Acqua'][n % 4], description: n % 3 ? 'Pomodoro, fiordilatte, basilico fresco e olio extravergine.' : '', price: 750 + n * 50, price_note: n % 7 === 6 ? 'a persona' : '', ingredients: '', allergens: n % 2 ? ['glutine', 'latte'] : [], tags: n % 5 ? [] : ['vegetariano'], note: '', photo: null, options: [], featured: false, i18n: {} });
  const snap: Snapshot = { v: 1, restaurant: { name: 'Pizzeria Lanterna', kind: 'pizzeria', address: 'Via dei Forni 12, Lucca', phone: '+39 0583 000000', description: '', logo: null, cover: null, currency: 'EUR', default_lang: 'it', langs: ['it'] }, design: designFor('minimal'), categories: ['Antipasti', 'Pizze rosse', 'Pizze bianche', 'Dolci', 'Bevande'].map((name, k) => ({ id: name, name, description: k ? '' : 'Da dividere al centro del tavolo.', i18n: {}, items: Array.from({ length: 3 + k % 3 }, (_, i) => item(k * 4 + i)) })) };
  it.each(TEMPLATE_IDS)('modello %s', async (id) => {
    const pdf = await menuPdf({ ...snap, design: { ...designFor(id), tagline: 'Forno a legna, dal 1984' } }, { lang: 'it', white: false, allergens: true });
    keep(`menu-${id}.pdf`, pdf);
    await readable(pdf);
  });
  it('regge un menù di 300 piatti', async () => {
    const big = { ...snap, categories: Array.from({ length: 12 }, (_, k) => ({ ...snap.categories[0], id: String(k), name: `Categoria ${k + 1}`, items: Array.from({ length: 25 }, (_, i) => item(i)) })) };
    const pages = await readable(await menuPdf(big, { lang: 'it', white: true, allergens: true }));
    expect(pages).toBeGreaterThan(8);
    expect(pages).toBeLessThan(20);
  });
});
