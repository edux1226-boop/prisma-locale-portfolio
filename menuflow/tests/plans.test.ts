import { describe, expect, it } from 'vitest';
import { addMonths } from '@/lib/dates';
import { accessState } from '@/lib/plans';
import { savePlanAction } from '@/server/actions/admin';
import { availabilityAction, importAction, publishAction, restoreAction, saveItemAction } from '@/server/actions/menu';
import { asAdmin, asTenant, system } from '@/server/db';
import { getDraft, listVersions, setLanguages } from '@/server/menu';
import { liveMenu } from '@/server/public';
import { getPlans } from '@/server/settings';
import { openTicket, ticketQuota } from '@/server/tickets';
import { menuQuota } from '@/server/workspace';
import { admin, as, dish, itemInput, ownerOf, venue, venueNow } from './helpers/world';

const go = (rid: string, kind: 'change' | 'technical' = 'change') => publishAction(rid, { kind, note: '' });
const touch = (id: string, rid: string, price: number) => asTenant(rid, (sql) => sql`update items set price_cents = ${price} where id = ${id}`);

describe('modifiche al menù', () => {
  it('Base: configura e pubblica una volta, poi serve l\'assistenza', async () => {
    const v = await venue({ plan_id: 'base' }), id = await dish(v.rid);
    await ownerOf(v);
    expect(await go(v.rid)).toMatchObject({ ok: true, data: { kind: 'setup' } });
    const [c] = await getDraft(v.rid);
    expect(await saveItemAction(v.rid, id, itemInput(c.id))).toMatchObject({ ok: false, error: expect.stringContaining('Base') });
    await touch(id, v.rid, 900);
    expect(await go(v.rid)).toMatchObject({ ok: false });
    await as({ user_id: await admin() });
    expect(await go(v.rid)).toMatchObject({ ok: false });
    expect(await go(v.rid, 'technical')).toMatchObject({ ok: true, data: { kind: 'technical' } });
  });
  it('Advance: due modifiche al mese, le correzioni tecniche non contano, al rinnovo si riparte', async () => {
    const v = await venue({ plan_id: 'advance' }), id = await dish(v.rid), boss = await admin();
    await ownerOf(v); await go(v.rid);
    await touch(id, v.rid, 801); expect((await go(v.rid)).ok).toBe(true);
    await as({ user_id: boss }); await touch(id, v.rid, 802); expect((await go(v.rid, 'technical')).ok).toBe(true);
    await as({ user_id: v.userId });
    expect(await menuQuota(await venueNow(v.rid))).toMatchObject({ used: 1, left: 1 });
    await touch(id, v.rid, 803); expect((await go(v.rid)).ok).toBe(true);
    await touch(id, v.rid, 804); expect(await go(v.rid)).toMatchObject({ ok: false, error: expect.stringContaining('2 modifiche') });
    expect(await go(v.rid, 'technical')).toMatchObject({ ok: false });
    // Un mese dopo: le stesse pubblicazioni appartengono al periodo precedente.
    await system((sql) => sql`update menu_versions set published_at = published_at - interval '32 days' where restaurant_id = ${v.rid}`);
    await system((sql) => sql`update subscriptions set activated_at = activated_at - interval '32 days' where restaurant_id = ${v.rid}`);
    expect(await go(v.rid)).toMatchObject({ ok: true });
    expect((await listVersions(v.rid)).map((x) => x.kind)).toEqual(['change', 'change', 'technical', 'change', 'setup']);
  });
  it('due clic insieme non superano il limite', async () => {
    const v = await venue({ plan_id: 'advance' }), id = await dish(v.rid);
    await ownerOf(v); await go(v.rid); await touch(id, v.rid, 801); await go(v.rid); await touch(id, v.rid, 802);
    const r = await Promise.all([go(v.rid), go(v.rid), go(v.rid)]);
    expect(r.filter((x) => x.ok)).toHaveLength(1);
  });
  it('Premium: nessun limite', async () => {
    const v = await venue(), id = await dish(v.rid);
    await ownerOf(v);
    for (let i = 0; i < 5; i++) { await touch(id, v.rid, 700 + i); expect((await go(v.rid)).ok).toBe(true); }
  });
  it('segnare un piatto finito vale subito e non consuma modifiche', async () => {
    const v = await venue({ plan_id: 'advance' }), id = await dish(v.rid);
    await ownerOf(v); await go(v.rid); await availabilityAction(v.rid, id, false);
    const l = await liveMenu(v.slug);
    expect(typeof l === 'object' && l.soldOut).toEqual([id]);
    expect((await menuQuota(await venueNow(v.rid))).used).toBe(0);
  });
  it('non si pubblica nulla che non sia stato controllato', async () => {
    const v = await venue(); await ownerOf(v);
    const row = { name: 'Lasagna', description: '', price_cents: 900, price_note: '', ingredients: '', allergens: [], checked: false, variants: [] };
    await importAction(v.rid, [{ name: 'Primi', items: [row] }]);
    expect(await go(v.rid)).toMatchObject({ ok: false, error: expect.stringContaining('Lasagna') });
    const [c] = await getDraft(v.rid);
    await saveItemAction(v.rid, c.items[0].id, itemInput(c.id, { name: 'Lasagna' }));
    expect((await go(v.rid)).ok).toBe(true);
  });
  it('un piatto senza prezzo blocca la pubblicazione', async () => {
    const v = await venue(); await ownerOf(v); await dish(v.rid, { name: 'Tagliata', price_cents: null as never });
    expect(await go(v.rid)).toMatchObject({ ok: false, error: expect.stringContaining('Tagliata') });
  });
  it('la bozza non si vede online; ripristinare una versione non pubblica', async () => {
    const v = await venue(), id = await dish(v.rid); await ownerOf(v); await go(v.rid); await touch(id, v.rid, 990);
    const price = async () => { const l = await liveMenu(v.slug); return typeof l === 'object' ? l.snap.categories[0].items[0].price : null; };
    expect(await price()).toBe(750);
    await go(v.rid); expect(await price()).toBe(990);
    await restoreAction(v.rid, (await listVersions(v.rid)).at(-1)!.id);
    expect(await price()).toBe(990);
    expect((await getDraft(v.rid))[0].items[0].price_cents).toBe(750);
  });
});

describe('funzioni del piano', () => {
  it('allergeni e consigliati si ignorano dove il piano non li prevede', async () => {
    const v = await venue({ plan_id: 'base' }); await dish(v.rid); await ownerOf(v);
    const [c] = await getDraft(v.rid);
    await saveItemAction(v.rid, null, itemInput(c.id, { allergens: ['latte'] as never, featured: true }));
    const saved = (await getDraft(v.rid))[0].items.find((i) => i.name === 'Marinara')!;
    expect(saved).toMatchObject({ allergens: [], featured: false });
  });
  it('lingue solo da Advance', async () => {
    const b = await venue({ plan_id: 'base' }); await expect(setLanguages(await ownerOf(b), ['it', 'en'])).rejects.toThrow(/multilingua/);
    const a = await venue({ plan_id: 'advance' }); await setLanguages(await ownerOf(a), ['it', 'en']);
    expect((await venueNow(a.rid)).restaurant.langs).toEqual(['it', 'en']);
  });
  it('Base: due interventi tecnici, le altre domande restano libere', async () => {
    const v = await venue({ plan_id: 'base' }), ws = await venueNow(v.rid), t = { subject: 'Guasto', category: 'technical', body: '...' };
    await openTicket(ws, 'x', t); await openTicket(ws, 'x', t);
    await expect(openTicket(ws, 'x', t)).rejects.toThrow(/2 interventi/);
    await openTicket(ws, 'x', { ...t, category: 'billing' });
    expect(await ticketQuota(ws)).toMatchObject({ used: 2, left: 0 });
  });
  it('prezzi, limiti e funzioni si cambiano dal pannello', async () => {
    await as({ user_id: await admin() });
    // Un piano a parte, per non disturbare gli altri test.
    await asAdmin((sql) => sql`insert into plans (id, name, tagline, position, setup_cents, setup_hw_cents, monthly_cents, features, limits) select 'prova', 'Prova', '', 9, 1, null, 1, features, limits from plans where id = 'advance'`);
    const v = await venue({ plan_id: 'prova' });
    const { features, limits } = (await getPlans()).find((x) => x.id === 'prova')!;
    const r = await savePlanAction('prova', { name: 'Prova', tagline: '', monthly_cents: 4200, setup_cents: 9900, setup_hw_cents: null, features: { ...features, ordering: true }, limits: { ...limits, menu_changes_per_month: 7 } });
    expect(r.ok).toBe(true);
    const now = await venueNow(v.rid);
    expect(now.plan.features.ordering).toBe(true); expect(now.plan.limits.menu_changes_per_month).toBe(7);
    expect(now.sub.monthly_cents).toBe(1); // chi è già cliente tiene il suo prezzo
    await asAdmin((sql) => sql`delete from restaurants where id = ${v.rid}`); await asAdmin((sql) => sql`delete from plans where id = 'prova'`);
  });
});

describe('stato dell\'abbonamento', () => {
  const now = new Date('2026-03-10T12:00:00Z'), on = { status: 'active' as const }, day = (n: number) => new Date(now.getTime() + n * 86_400_000);
  const s = (status: 'active' | 'past_due' | 'canceled' | 'pending', end: Date | null, cancel = false) => accessState(on, { status, period_end: end, cancel_at_period_end: cancel }, 7, now).state;
  it('attivo, tolleranza, scaduto', () => { expect([s('active', day(1)), s('active', day(-6)), s('active', day(-8)), s('past_due', day(3)), s('canceled', day(3)), s('canceled', day(-1)), s('active', day(-1), true), s('pending', null)]).toEqual(['ok', 'grace', 'blocked', 'grace', 'ok', 'blocked', 'blocked', 'pending']); });
  it('la sospensione vince su tutto', () => { expect(accessState({ status: 'suspended' }, { status: 'active', period_end: day(30), cancel_at_period_end: false }, 7, now).state).toBe('blocked'); });
  it('il mese parte dal 31 e arriva al 28 febbraio', () => { expect(addMonths(new Date('2026-01-31T10:00:00Z'), 1).toISOString()).toMatch(/^2026-02-28/); });
  it('scaduto: il menù pubblico si spegne, i dati restano', async () => {
    const v = await venue(); await dish(v.rid); await ownerOf(v); await go(v.rid);
    await system((sql) => sql`update subscriptions set period_end = now() - interval '60 days' where restaurant_id = ${v.rid}`);
    expect(await liveMenu(v.slug)).toBe('closed');
    expect((await go(v.rid)).ok).toBe(false);
    expect((await getDraft(v.rid))[0].items).toHaveLength(1);
  });
});
