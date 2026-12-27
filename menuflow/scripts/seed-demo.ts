/**
 * Crea tre locali dimostrativi, uno per piano. Sono segnati come demo: non entrano nelle
 * metriche dell'amministratore e il loro menù non viene indicizzato.
 * Uso: npm run db:demo            (aggiungi -- --reset per ricrearli)
 */
import './env.mjs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Lang } from '@/lib/langs';
import type { TemplateId } from '@/lib/design';
import { TAG_KEYS } from '@/lib/allergens';
import { designFor } from '@/lib/design';
import { buildSnapshot } from '@/lib/menu';
import { asAdmin, pool } from '@/server/db';
import { hashPassword, newCode } from '@/server/crypto';
import { readDraft } from '@/server/menu';
import { purgeVenue } from '@/server/privacy';
import { saveImage } from '@/server/storage';
import { createVenue, NewVenueSchema } from '@/server/venues';

const actor = { id: null, label: 'Dati dimostrativi' };
// Nessuna password nel codice: se non la scegli tu, se ne crea una a caso e si legge qui sotto a fine esecuzione.
const PASSWORD = process.env.DEMO_PASSWORD || newCode(14);

type Dish = [name: string, price: number, description: string, extra?: { ing?: string; all?: string[]; tags?: string[]; photo?: string; star?: boolean; off?: boolean; en?: [string, string]; opts?: [group: string, type: 'single' | 'multi', required: boolean, choices: [string, number][]][] }];
type Demo = { name: string; kind: string; owner: string; email: string; plan: string; template: TemplateId; address: string; phone: string; tagline: string; description: string; tables: number; cover?: string; langs: Lang[]; menu: [string, string, string, Dish[]][] };

const pizza: Dish[3] = { opts: [['Impasto', 'single', true, [['Classico', 0], ['Integrale', 100], ['Senza glutine', 200]]], ['Aggiunte', 'multi', false, [['Mozzarella di bufala', 250], ['Prosciutto crudo', 300], ['Funghi', 150], ['Olive', 100]]]] };
const DEMOS: Demo[] = [
  {
    name: 'Pizzeria Lanterna', kind: 'pizzeria', owner: 'Demo Premium', email: 'premium@demo.menuflow.test', plan: 'premium', template: 'pizzeria', address: 'Via dei Forni 12, Lucca', phone: '+39 0583 000000',
    tagline: 'Forno a legna, dal 1984', description: 'Pizzeria di quartiere con forno a legna e una trentina di coperti.', tables: 12, langs: ['it', 'en'],
    menu: [
      ['Per iniziare', 'Starters', 'Da dividere al centro del tavolo.', [
        ['Bruschette al pomodoro', 600, 'Pane di casa tostato, pomodoro a cubetti e basilico.', { ing: 'Pane, pomodoro, basilico, aglio, olio extravergine', all: ['glutine'], tags: ['vegano'], photo: 'bruschette', en: ['Tomato bruschetta', 'Toasted house bread with diced tomato and basil.'] }],
        ['Supplì al telefono', 250, 'Riso al sugo e cuore di mozzarella, fritto al momento.', { ing: 'Riso, sugo di pomodoro, mozzarella, pangrattato, uova', all: ['glutine', 'latte', 'uova'], en: ['Rice croquette', 'Rice in tomato sauce with a mozzarella heart, fried to order.'] }],
        ['Insalata dell\'orto', 700, 'Foglie miste, pomodorini, cetriolo e olive.', { ing: 'Insalata mista, pomodorini, cetriolo, olive', tags: ['vegano'], photo: 'insalata', en: ['Garden salad', 'Mixed leaves, cherry tomatoes, cucumber and olives.'] }],
      ]],
      ['Pizze rosse', 'Red pizzas', '', [
        ['Margherita', 750, 'Pomodoro, fiordilatte, basilico fresco.', { ing: 'Pomodoro San Marzano, fiordilatte, basilico, olio extravergine', all: ['glutine', 'latte'], tags: ['vegetariano'], photo: 'pizza-margherita', star: true, en: ['Margherita', 'Tomato, fiordilatte mozzarella, fresh basil.'], ...pizza }],
        ['Diavola', 900, 'Pomodoro, fiordilatte, salame piccante.', { ing: 'Pomodoro, fiordilatte, salame piccante', all: ['glutine', 'latte'], tags: ['piccante'], photo: 'pizza-diavola', en: ['Diavola', 'Tomato, fiordilatte mozzarella, spicy salami.'], ...pizza }],
        ['Marinara', 600, 'Pomodoro, aglio, origano. Senza formaggio.', { ing: 'Pomodoro, aglio, origano, olio extravergine', all: ['glutine'], tags: ['vegano'], en: ['Marinara', 'Tomato, garlic, oregano. No cheese.'], ...pizza }],
      ]],
      ['Pizze bianche', 'White pizzas', '', [
        ['Pomodorini e rucola', 950, 'Fiordilatte, pomodorini, rucola a crudo.', { ing: 'Fiordilatte, pomodorini, rucola', all: ['glutine', 'latte'], tags: ['vegetariano'], photo: 'pizza-pomodorini', en: ['Cherry tomato and rocket', 'Fiordilatte mozzarella, cherry tomatoes, fresh rocket.'], ...pizza }],
        ['Patate e rosmarino', 850, 'Patate a fette sottili, rosmarino, fiordilatte.', { ing: 'Patate, rosmarino, fiordilatte', all: ['glutine', 'latte'], tags: ['vegetariano'], off: true, en: ['Potato and rosemary', 'Thinly sliced potatoes, rosemary, fiordilatte mozzarella.'], ...pizza }],
      ]],
      ['Dolci', 'Desserts', '', [
        ['Tiramisù', 550, 'Savoiardi, caffè della moka, mascarpone.', { ing: 'Savoiardi, caffè, mascarpone, uova, cacao', all: ['glutine', 'latte', 'uova'], photo: 'tiramisu', star: true, en: ['Tiramisù', 'Ladyfingers, moka coffee, mascarpone.'] }],
      ]],
      ['Bevande', 'Drinks', '', [
        ['Birra alla spina', 350, 'Chiara, piccola o media.', { all: ['glutine'], photo: 'birra', en: ['Draught beer', 'Lager, small or medium.'], opts: [['Misura', 'single', true, [['Piccola 0,2 l', 0], ['Media 0,4 l', 200]]]] }],
        ['Acqua in bottiglia', 250, '', { en: ['Bottled water', ''], opts: [['Tipo', 'single', true, [['Naturale', 0], ['Frizzante', 0]]]] }],
      ]],
    ],
  },
  {
    name: 'Officina Burger', kind: 'hamburgeria', owner: 'Demo Advance', email: 'advance@demo.menuflow.test', plan: 'advance', template: 'pub', address: 'Viale Gramsci 48, Pisa', phone: '+39 050 000000',
    tagline: 'Piastra accesa fino a mezzanotte', description: 'Hamburger, costine e birre artigianali in un\'ex officina.', tables: 8, langs: ['it', 'en'],
    menu: [
      ['Hamburger', 'Burgers', 'Con patate della casa.', [
        ['Il Meccanico', 1200, 'Manzo da 180 grammi, cheddar, cipolla, insalata.', { ing: 'Manzo, cheddar, cipolla, insalata, pane al sesamo', all: ['glutine', 'latte', 'sesamo'], photo: 'burger', star: true, en: ['The Mechanic', '180 g beef patty, cheddar, onion, lettuce.'] }],
        ['Il Verde', 1100, 'Burger di ceci, pomodoro, maionese vegetale.', { ing: 'Ceci, pomodoro, maionese vegetale, pane al sesamo', all: ['glutine', 'sesamo'], tags: ['vegano'], en: ['The Green', 'Chickpea patty, tomato, plant-based mayonnaise.'] }],
      ]],
      ['Alla brace', 'From the grill', '', [
        ['Costine di maiale', 1500, 'Cotte otto ore, glassa barbecue.', { ing: 'Costine di maiale, salsa barbecue', all: ['senape', 'sedano'], photo: 'costine', en: ['Pork ribs', 'Cooked for eight hours, barbecue glaze.'] }],
      ]],
      ['Dolci', 'Desserts', '', [['Brownie', 500, 'Cioccolato fondente e noci.', { ing: 'Cioccolato, burro, uova, farina, noci', all: ['glutine', 'latte', 'uova', 'frutta_a_guscio'], photo: 'brownie', en: ['Brownie', 'Dark chocolate and walnuts.'] }]]],
      ['Birre', 'Beers', '', [['Artigianale alla spina', 600, 'Chiedi quale c\'è oggi.', { all: ['glutine'], photo: 'birra', en: ['Craft draught', 'Ask what is on today.'] }]]],
    ],
  },
  {
    name: 'Trattoria da Nives', kind: 'trattoria', owner: 'Demo Base', email: 'base@demo.menuflow.test', plan: 'base', template: 'trattoria', address: 'Piazza del Pozzo 3, Montalcino', phone: '+39 0577 000000',
    tagline: 'Cucina di casa, a pranzo e a cena', description: 'Trattoria a gestione familiare.', tables: 0, cover: 'sala', langs: ['it'],
    menu: [
      ['Antipasti', '', '', [['Bruschette miste', 700, 'Tre assaggi su pane toscano.', { ing: 'Pane toscano, pomodoro, basilico', photo: 'bruschette' }]]],
      ['Primi', '', 'Pasta tirata a mano ogni mattina.', [
        ['Penne al pomodoro', 900, 'Pomodoro fresco e basilico.', { ing: 'Penne, pomodoro, basilico', photo: 'penne' }],
        ['Pici cacio e pepe', 1100, 'Pecorino di Pienza e pepe nero.', { ing: 'Pici, pecorino, pepe nero' }],
        ['Pappardelle al cinghiale', 1300, 'Ragù cotto quattro ore.', { ing: 'Pappardelle, cinghiale, vino rosso, sedano, carota, cipolla' }],
      ]],
      ['Secondi', '', '', [['Costine alla brace', 1400, 'Con patate arrosto.', { ing: 'Costine di maiale, patate', photo: 'costine' }], ['Tagliata di manzo', 1900, 'Rucola e scaglie di grana.', { ing: 'Manzo, rucola, grana' }]]],
      ['Dolci', '', '', [['Tiramisù della nonna', 500, 'Fatto ogni giorno.', { ing: 'Savoiardi, caffè, mascarpone, uova', photo: 'tiramisu' }]]],
    ],
  },
];

const photo = (rid: string, name: string, kind: 'photo' | 'cover' = 'photo') => readFile(new URL(`../db/demo/${name}.webp`, import.meta.url)).then((b) => saveImage(rid, kind, b));

async function build(d: Demo) {
  const now = new Date(), start = new Date(now.getTime() - 40 * 86_400_000);
  const v = await createVenue(actor, NewVenueSchema.parse({ name: d.name, kind: d.kind, owner_name: d.owner, email: d.email, phone: d.phone, address: d.address, description: d.description, plan_id: d.plan, billing: 'manual', setup_paid: true, template: d.template, langs: d.langs, tables: d.tables }), { demo: true, now: start });
  const photos = new Map<string, string>();
  for (const n of new Set(d.menu.flatMap((c) => c[3].map((x) => x[3]?.photo)).filter((x) => x !== undefined))) photos.set(n, await photo(v.id, n));
  const cover = d.cover ? await photo(v.id, d.cover, 'cover') : null;
  await asAdmin(async (sql) => {
    await sql`update users set password_hash = ${await hashPassword(PASSWORD)} where id = ${v.userId}`;
    await sql`update subscriptions set period_end = now() + interval '20 days' where restaurant_id = ${v.id}`;
    await sql`update restaurants set cover_key = ${cover}, design = ${sql.json({ ...designFor(d.template), tagline: d.tagline } as never)} where id = ${v.id}`;
    for (const [p, [name, en, description, dishes]] of d.menu.entries()) {
      const [c] = await sql<{ id: string }[]>`insert into categories ${sql({ restaurant_id: v.id, name, description, position: p, i18n: sql.json((d.langs.includes('en') ? { en: { name: en, description: '', ingredients: '', note: '', options: {}, ok: true } } : {}) as never) })} returning id`;
      for (const [q, [n, price, desc, x = {}]] of dishes.entries())
        await sql`insert into items ${sql({
          restaurant_id: v.id, category_id: c.id, name: n, description: desc, price_cents: price, position: q, ingredients: x.ing ?? '', allergens: x.all ?? [], tags: (x.tags ?? []).filter((t) => TAG_KEYS.includes(t)),
          photo_key: x.photo ? photos.get(x.photo)! : null, featured: !!x.star, available: !x.off,
          options: sql.json((x.opts ?? []).map(([g, type, required, ch]) => ({ id: randomUUID(), name: g, type, required, choices: ch.map(([cn, delta]) => ({ id: randomUUID(), name: cn, delta_cents: delta })) })) as never),
          i18n: sql.json((d.langs.includes('en') && x.en ? { en: { name: x.en[0], description: x.en[1], ingredients: '', note: '', options: {}, ok: true } } : {}) as never),
        } as Record<string, unknown>)}`;
    }
  });
  await asAdmin(async (sql) => {
    // La RLS dell'ambito tenant limita la lettura al solo locale appena creato.
    await sql`select set_config('app.scope', 'tenant', true), set_config('app.rid', ${v.id}, true)`;
    const [r] = await sql`select * from restaurants`;
    const snapshot = buildSnapshot(r as never, r.design as never, await readDraft(sql));
    const [ver] = await sql<{ id: string }[]>`insert into menu_versions ${sql({ restaurant_id: v.id, number: 1, kind: 'setup', snapshot: sql.json(snapshot as never), changes: sql.json(['Prima pubblicazione del menù']), author_label: actor.label, published_at: start } as Record<string, unknown>)} returning id`;
    await sql`update restaurants set live_version_id = ${ver.id}`;
    if (d.plan !== 'base') await activity(sql, v.id, d.plan === 'premium');
  });
  return v;
}

/** Trenta giorni di scansioni e ordini verosimili, sempre uguali a ogni esecuzione. */
async function activity(sql: Parameters<Parameters<typeof asAdmin>[0]>[0], rid: string, orders: boolean) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tables = await sql<{ id: string; number: number }[]>`select id, number from dining_tables`;
  const items = await sql<{ id: string; name: string; price_cents: number; category_id: string }[]>`select id, name, price_cents, category_id from items`;
  const cats = await sql<{ id: string; name: string }[]>`select id, name from categories`;
  const events: Record<string, unknown>[] = [];
  for (let day = 30; day >= 1; day--) {
    const base = new Date(Date.now() - day * 86_400_000);
    const weekend = [0, 5, 6].includes(base.getDay());
    const visits = Math.round((weekend ? 34 : 15) * (.7 + rnd() * .6));
    let number = 0;
    for (let k = 0; k < visits; k++) {
      const at = new Date(base); at.setUTCHours(rnd() < .3 ? 11 + Math.floor(rnd() * 2) : 17 + Math.floor(rnd() * 4), Math.floor(rnd() * 60), 0, 0);
      const t = tables[Math.floor(rnd() * tables.length)];
      const row = { restaurant_id: rid, table_number: t?.number ?? null, at, target_id: null as string | null, target_label: null as string | null };
      events.push({ ...row, type: 'scan' }, { ...row, type: 'view_menu' });
      const c = cats[Math.floor(rnd() ** 1.6 * cats.length)], i = items[Math.floor(rnd() ** 1.4 * items.length)];
      events.push({ ...row, type: 'view_category', target_id: c.id, target_label: c.name }, { ...row, type: 'view_item', target_id: i.id, target_label: i.name });
      if (orders && t && rnd() < .55) {
        const lines = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ i: items[Math.floor(rnd() ** 1.5 * items.length)], q: 1 + Math.floor(rnd() * 2) }));
        const [o] = await sql<{ id: string }[]>`insert into orders ${sql({ restaurant_id: rid, table_id: t.id, table_number: t.number, number: ++number, day: at.toISOString().slice(0, 10), status: 'delivered', total_cents: lines.reduce((s, l) => s + l.i.price_cents * l.q, 0), idempotency_key: randomUUID(), created_at: at, preparing_at: at, ready_at: new Date(at.getTime() + 14 * 60_000), delivered_at: new Date(at.getTime() + 18 * 60_000) })} returning id`;
        await sql`insert into order_items ${sql(lines.map((l, position) => ({ restaurant_id: rid, order_id: o.id, item_id: l.i.id, name: l.i.name, quantity: l.q, unit_cents: l.i.price_cents, position })))}`;
      }
    }
  }
  for (let k = 0; k < events.length; k += 500) await sql`insert into menu_events ${sql(events.slice(k, k + 500))}`;
}

const reset = process.argv.includes('--reset');
for (const d of DEMOS) {
  const [old] = await asAdmin((sql) => sql<{ id: string }[]>`select r.id from restaurants r join users u on u.restaurant_id = r.id where u.email = ${d.email} and r.is_demo`);
  if (old && !reset) { console.log(`${d.name}: esiste già`); continue; }
  if (old) await purgeVenue(old.id, actor);
  const v = await build(d);
  console.log(`${d.name}: /m/${v.slug}   accesso ${d.email}`);
}
console.log(`Password dei locali dimostrativi: ${PASSWORD}`);
await pool().end();
