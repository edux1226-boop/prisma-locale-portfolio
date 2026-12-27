import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { invented } from '@/lib/ingredients';
import { describeAction, organizeAction, translateAction } from '@/server/actions/menu';
import { asTenant } from '@/server/db';
import { getDraft } from '@/server/menu';
import { readMenuFile } from '@/server/import';
import { dish, ownerOf, venue } from './helpers/world';

/** Un server che risponde come l'API Claude: nessuna chiamata esce da qui. */
let server: Server, replies: (unknown | { stop: string } | { http: number })[] = [], seen: { model: string; messages: { content: { type: string; text?: string }[] }[] }[] = [];
beforeAll(async () => {
  server = createServer((req, res) => {
    let body = ''; req.on('data', (d) => (body += d)); req.on('end', () => {
      seen.push(JSON.parse(body));
      const r = replies.shift() as { stop?: string; http?: number };
      if (r?.http) { res.writeHead(r.http, { 'content-type': 'application/json', 'x-should-retry': 'false' }); res.end(JSON.stringify({ type: 'error', error: { type: 'x', message: 'x' } })); return; }
      const send = (type: string, x: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      send('message_start', { message: { id: 'msg', type: 'message', role: 'assistant', model: 'finto', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
      send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: r?.stop ? '' : JSON.stringify(r) } });
      send('content_block_stop', { index: 0 });
      send('message_delta', { delta: { stop_reason: r?.stop ?? 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      send('message_stop', {}); res.end();
    });
  });
  await new Promise<void>((d) => server.listen(0, '127.0.0.1', d));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`; process.env.ANTHROPIC_API_KEY = 'finta';
});
afterAll(() => { process.env.ANTHROPIC_API_KEY = ''; server.close(); });
beforeEach(() => { replies = []; seen = []; process.env.ANTHROPIC_API_KEY = 'finta'; });
const input = { name: 'Diavola', ingredients: 'pomodoro, mozzarella, salame piccante', description: '', category: 'Pizze' };

describe('l\'assistente non inventa', () => {
  it('riconosce ciò che non è stato scritto', () => {
    const given = 'Diavola pomodoro mozzarella salame piccante';
    expect(invented('Pomodoro, mozzarella e salame piccante.', given)).toEqual([]);
    expect(invented('Con olive e basilico fresco', given)).toEqual(expect.arrayContaining(['olive', 'basilico']));
    expect(invented('Senza glutine', given)).toEqual(['glutine']);
    expect(invented('Stagionato 24 mesi', given)).toContain('24');
  });
  it('un testo con ingredienti aggiunti viene rifatto, e se insiste scartato', async () => {
    const v = await venue(); await ownerOf(v);
    const bad = { text: 'Pomodoro, mozzarella e olive nere.', ingredients_mentioned: ['pomodoro', 'mozzarella', 'olive nere'] }, good = { text: 'Pomodoro, mozzarella e salame piccante.', ingredients_mentioned: ['pomodoro', 'mozzarella', 'salame piccante'] };
    replies = [bad, good]; expect(await describeAction(v.rid, 'write', input)).toEqual({ ok: true, data: good.text });
    expect(JSON.stringify(seen[1])).toContain('Nel tentativo precedente');
    replies = [bad, bad]; expect(await describeAction(v.rid, 'write', input)).toMatchObject({ ok: false, error: expect.stringContaining('scartato') });
  });
  it('propone e basta: la bozza non cambia', async () => {
    const v = await venue(); const [id, b, c] = [await dish(v.rid), await dish(v.rid, { name: 'Marinara' }), await dish(v.rid, { name: 'Diavola' })]; await ownerOf(v); const before = await getDraft(v.rid);
    replies = [{ categories: [{ name: 'Classiche', item_ids: [id, b, id, 'inesistente', c] }] }];
    expect(await organizeAction(v.rid)).toEqual({ ok: true, data: [{ name: 'Classiche', item_ids: [id, b, c] }] });
    expect(await getDraft(v.rid)).toEqual(before);
  });
  it('riorganizzando nessun piatto si perde', async () => {
    const v = await venue(); const [a, b, c] = [await dish(v.rid), await dish(v.rid, { name: 'Marinara' }), await dish(v.rid, { name: 'Diavola' })]; await ownerOf(v);
    replies = [{ categories: [{ name: 'Rosse', item_ids: [a] }] }]; const r = await organizeAction(v.rid);
    expect(r.ok && r.data.flatMap((c) => c.item_ids).sort()).toEqual([a, b, c].sort());
  });
  it('una traduzione con numeri diversi arriva segnalata', async () => {
    const v = await venue({ plan_id: 'advance', langs: ['it', 'en'] }), id = await dish(v.rid, { name: 'Tagliere per 2', description: '' }); await ownerOf(v);
    replies = [{ items: [{ id, name: 'Board for 4', description: 'Invented', ingredients: '', note: '', options: [] }] }];
    expect(await translateAction(v.rid, 'en', [id])).toMatchObject({ ok: true, data: [{ description: '', doubts: [expect.stringContaining('numeri')] }] });
  });
  it('gli errori diventano frasi comprensibili', async () => {
    const v = await venue(); await ownerOf(v);
    for (const [r, m] of [[{ stop: 'refusal' }, 'non ha voluto'], [{ stop: 'max_tokens' }, 'troppo lungo'], [{ http: 401 }, 'ANTHROPIC_API_KEY'], [{ http: 429 }, 'molto richiesto'], [{ http: 400 }, 'non è riuscito']] as const) { replies = Array(4).fill(r); expect(await describeAction(v.rid, 'write', input), m).toMatchObject({ ok: false, error: expect.stringContaining(m) }); }
  });
  it('senza chiave lo dice', async () => { const v = await venue(); await ownerOf(v); process.env.ANTHROPIC_API_KEY = ''; expect(await describeAction(v.rid, 'write', input)).toMatchObject({ ok: false, error: expect.stringContaining('non è ancora configurato') }); });
  it('registra il consumo per locale', async () => {
    const v = await venue(); await ownerOf(v); replies = [{ text: 'Pomodoro e mozzarella.', ingredients_mentioned: [] }]; await describeAction(v.rid, 'write', input);
    expect(await asTenant(v.rid, (sql) => sql`select input_tokens from ai_usage`)).toEqual([{ input_tokens: 10 }]);
  });
});

describe('import', () => {
  const read = async (name: string, data: string | Buffer) => readMenuFile(await ownerOf(await venue()), name, Buffer.from(data));
  it('CSV: prezzi italiani, allergeni riconosciuti, dubbi segnalati', async () => {
    const r = await read('menu.csv', 'Categoria;Nome;Prezzo;Allergeni\nPizze;Margherita;7,50;Latte, Glutine\n;Capricciosa;9;boh\nDolci;Tiramisù;;Uova');
    expect(r.categories.map((c) => c.name)).toEqual(['Pizze', 'Dolci']);
    expect(r.categories[0].items[0]).toMatchObject({ price_cents: 750, allergens: expect.arrayContaining(['latte', 'glutine']), doubts: [] });
    expect(r.categories[0].items[1].doubts[0]).toContain('boh'); expect(r.categories[1].items[0]).toMatchObject({ price_cents: null, doubts: ['Prezzo non trovato'] });
  });
  it('CSV di Excel su Windows: gli accenti restano', async () => { expect((await read('m.csv', Buffer.from('Nome;Prezzo\nTiramisù;5', 'latin1'))).categories[0].items[0].name).toBe('Tiramisù'); });
  it('testo semplice senza AI', async () => {
    const w = await ownerOf(await venue()); process.env.ANTHROPIC_API_KEY = '';
    const r = await readMenuFile(w, 'm.txt', Buffer.from('PRIMI\nCarbonara ..... 12,00\nuova, guanciale, pecorino\nAmatriciana € 11\n'));
    expect(r.method).toBe('text'); expect(r.categories[0].items.map((i) => [i.name, i.price_cents])).toEqual([['Carbonara', 1200], ['Amatriciana', 1100]]);
  });
  it('AI: un prezzo che non compare nell\'originale viene segnalato', async () => {
    const base = { description: '', ingredients: '', price_note: '', variants: [], allergens: [], source_text: '', unsure: '' };
    const w = await ownerOf(await venue()); replies = [{ categories: [{ name: 'Primi', items: [{ ...base, name: 'Carbonara', price: '12,00' }, { ...base, name: 'Gricia', price: '99,00' }, { ...base, name: 'Cacio e pepe', price: '' }] }], notes: ['Coperto 2 €'] }];
    const r = await readMenuFile(w, 'm.txt', Buffer.from('Carbonara 12,00\nGricia 11,00\nCacio e pepe'));
    expect(r.categories[0].items.map((i) => i.doubts.length)).toEqual([0, 1, 1]); expect(r.notes).toEqual(['Coperto 2 €']);
  });
  it('file illeggibili: errore chiaro', async () => { for (const [n, d] of [['x.pdf', '%PDF-rotto'], ['x.xlsx', 'PKrotto'], ['x.xls', 'abc'], ['x.exe', 'MZ'], ['x.csv', '']] as const) await expect(read(n, d), n).rejects.toThrow(/[a-z]{4}/); });
});
