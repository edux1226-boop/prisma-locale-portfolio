import 'server-only';
import sharp from 'sharp';
import { AppError } from '@/lib/errors';
import { fromTable, fromText, parseCsv, type ImportResult } from '@/lib/import';
import { aiReady, extractMenu } from './ai';
import type { Workspace } from './workspace';

export const MAX_IMPORT = 20 * 1024 * 1024;
const starts = (b: Buffer, sig: string) => b.subarray(0, sig.length).toString('latin1') === sig;
const count = (c: ImportResult['categories']) => c.reduce((n, x) => n + x.items.length, 0);

/** Legge un menù esistente. Non salva nulla: restituisce righe da controllare. */
export async function readMenuFile(w: Workspace, name: string, file: Buffer): Promise<ImportResult> {
  if (!file.length) throw new AppError('Il file è vuoto.');
  const ext = name.toLowerCase().split('.').pop() ?? '';
  try {
    if (starts(file, '%PDF')) return await fromPdf(w, file);
    if (ext === 'xlsx' && starts(file, 'PK')) {
      const { default: readSheets } = await import('read-excel-file/node');
      const sheets = await readSheets(file);
      const rows = sheets.map((s) => ({ name: s.sheet, rows: s.data.map((r) => r.map((c) => (c == null ? '' : typeof c === 'number' ? String(c).replace('.', ',') : String(c)))) }));
      const found = rows.flatMap((s) => fromTable(s.rows, s.name) ?? []);
      if (found.length) return { method: 'table', categories: found, notes: [] };
      return await fromPlain(w, rows.flatMap((s) => [s.name.toUpperCase(), ...s.rows.map((r) => r.filter(Boolean).join('  '))]).join('\n'));
    }
    if (ext === 'docx' && starts(file, 'PK')) {
      const { default: mammoth } = await import('mammoth');
      return await fromPlain(w, (await mammoth.extractRawText({ buffer: file })).value);
    }
    if (['csv', 'tsv', 'txt'].includes(ext)) {
      let text = new TextDecoder('utf-8').decode(file).replace(/^\uFEFF/, '');
      // I file salvati da Excel su Windows spesso non sono in UTF-8.
      if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(file);
      if (text.includes('\0')) throw new AppError('Questo file non contiene testo.');
      const table = ext === 'txt' ? null : fromTable(parseCsv(text));
      return table ? { method: 'table', categories: table, notes: [] } : await fromPlain(w, text);
    }
    const meta = await sharp(file).metadata().catch(() => null);
    if (meta?.format) {
      if (!aiReady()) throw new AppError('Per leggere una fotografia serve l\'assistente AI, che non è ancora configurato. Puoi importare un PDF con testo, un file Word, Excel o CSV.');
      const data = await sharp(file, { limitInputPixels: 80_000_000 }).rotate().resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
      return done('ai', await extractMenu(w, { type: 'image', data, media: 'image/jpeg' }));
    }
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError('Il file è danneggiato o in un formato che non riconosco. Prova a salvarlo di nuovo o a esportarlo in PDF.');
  }
  if (['xls', 'doc', 'pages', 'numbers', 'odt', 'ods'].includes(ext)) throw new AppError(`Il formato .${ext} non è supportato. Salva il file come ${['xls', 'numbers', 'ods'].includes(ext) ? 'Excel (.xlsx) o CSV' : 'Word (.docx) o PDF'}.`);
  throw new AppError('Formato non supportato. Vanno bene PDF, fotografie, Word (.docx), Excel (.xlsx), CSV e testo.');
}

const done = (method: ImportResult['method'], r: { categories: ImportResult['categories']; notes: string[] }): ImportResult => {
  if (!count(r.categories)) throw new AppError('Non ho trovato piatti in questo file. Controlla che sia il menù e che si legga bene.');
  return { method, ...r };
};

async function fromPlain(w: Workspace, text: string): Promise<ImportResult> {
  if (text.trim().length < 3) throw new AppError('Il documento non contiene testo.');
  if (aiReady()) return done('ai', await extractMenu(w, { type: 'text', text: text.slice(0, 200_000) }, text));
  return done('text', { categories: fromText(text), notes: [] });
}

async function fromPdf(w: Workspace, file: Buffer): Promise<ImportResult> {
  const { extractText, getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(file));
  if (pdf.numPages > 60) throw new AppError('Il PDF ha più di 60 pagine: carica solo quelle del menù.');
  const text = (await extractText(pdf, { mergePages: false })).text.join('\n');
  if (aiReady()) return done('ai', await extractMenu(w, { type: 'pdf', data: file }, text.trim().length > 60 ? text : undefined));
  if (text.trim().length < 20) throw new AppError('Questo PDF è una scansione: per leggerla serve l\'assistente AI, che non è ancora configurato.');
  return done('text', { categories: fromText(text), notes: [] });
}
