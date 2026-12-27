'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, HandPlatter, Languages, ReceiptText, Search, SlidersHorizontal, X } from 'lucide-react';
import { ALLERGEN_KEYS, ALLERGENS, TAGS } from '@/lib/allergens';
import { LANG_LOCALE, LANG_NAMES, type Lang } from '@/lib/langs';
import { mediaUrl } from '@/lib/media';
import type { SnapItem, Snapshot } from '@/lib/menu';
import { tr } from '@/lib/menu';
import { money } from '@/lib/money';
import type { GuestState } from '@/lib/order-types';
import { STRINGS } from '@/lib/ui-strings';
import { ItemDetail } from './item-sheet';
import { CartView, lineCents, OrdersView, ReceivedView, whyNot } from './order-sheets';
import { Sheet } from './sheet';
import { HEADERS } from './skins/headers';
import { fontCss, themeVars } from './theme';
import { useOrder } from './use-order';
import './menu.css';
import './skins/index.css';

type Panel = 'cart' | 'table' | 'filters' | 'langs' | null;

export function MenuApp({ slug, snap, soldOut, showAllergens, guest: initial = null, preview, startLang }: {
  slug: string; snap: Snapshot; soldOut: string[]; showAllergens: boolean; guest?: GuestState | null; preview?: boolean; startLang?: Lang;
}) {
  const { restaurant: r, design: d } = snap;
  const [lang, setLang] = useState<Lang>(startLang && r.langs.includes(startLang) ? startLang : r.default_lang);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [avoid, setAvoid] = useState<string[]>([]);
  const [open, setOpen] = useState<SnapItem | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [here, setHere] = useState(snap.categories[0]?.id);
  const [notice, setNotice] = useState('');
  const o = useOrder(slug, initial);
  const t = STRINGS[lang];
  const vars = themeVars(d);
  const Header = HEADERS[d.template];
  const price = (c: number) => money(c, r.currency, LANG_LOCALE[lang]);
  const off = o.guest?.sold_out ?? soldOut;
  const items = useMemo(() => new Map(snap.categories.flatMap((c) => c.items.map((i) => [i.id, i] as const))), [snap]);
  const track = useTracker(slug, !!preview);
  const nav = useRef<HTMLElement>(null);

  const present = useMemo(() => ALLERGEN_KEYS.filter((a) => [...items.values()].some((i) => i.allergens.includes(a))), [items]);
  const q = query.trim().toLowerCase();
  const cats = snap.categories.map((c) => ({
    ...c,
    items: c.items.filter((i) => !i.allergens.some((a) => avoid.includes(a)) &&
      (!q || [i.name, i.description, i.ingredients, i.i18n[lang]?.name, i.i18n[lang]?.description].some((x) => x?.toLowerCase().includes(q)))),
  })).filter((c) => c.items.length);

  // Categoria visibile: evidenzia la voce giusta mentre si scorre.
  const ids = cats.map((c) => c.id).join();
  useEffect(() => {
    const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setHere((e.target as HTMLElement).dataset.cat!); }, { rootMargin: '-20% 0px -70% 0px' });
    document.querySelectorAll('[data-cat]').forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [ids]);
  useEffect(() => {
    const a = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (a && nav.current) nav.current.scrollTo({ left: a.offsetLeft - nav.current.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
    const c = snap.categories.find((x) => x.id === here);
    // Conta solo se ci si ferma davvero, non mentre si scorre.
    const id = setTimeout(() => c && track('view_category', c.id, c.name), 1500);
    return () => clearTimeout(id);
  }, [here, snap, track]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (!notice) return; const id = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(id); }, [notice]);

  const show = (i: SnapItem) => { setOpen(i); track('view_item', i.id, i.name); };
  const ordering = !!o.guest?.can_order;
  const count = o.cart.reduce((s, l) => s + (items.has(l.item_id) ? l.quantity : 0), 0);
  const total = o.cart.reduce((s, l) => { const i = items.get(l.item_id); return s + (i ? lineCents(i, l.choices) * l.quantity : 0); }, 0);
  const ask = async (kind: 'waiter' | 'bill') => { const e = await o.request(kind); setNotice(e === 'offline' ? t.offline.split('.')[0] : e ?? (kind === 'waiter' ? t.called : t.billAsked)); };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: fontCss(d.font) }} />
      <div className="menu" style={vars} data-tpl={d.template} data-layout={d.layout} data-price={d.price}>
        <Header r={r} tagline={d.tagline} cover={d.cover} ornaments={d.ornaments} />
        <div className="m-bar">
          {searching ? (
            <input className="m-input" style={{ margin: '.5rem .5rem .5rem var(--m-pad)' }} type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} />
          ) : (
            <nav className="m-nav" ref={nav} aria-label={t.menu}>{cats.map((c) => <a key={c.id} href={`#c-${c.id}`} aria-current={c.id === here ? 'true' : undefined}>{tr(c, lang, 'name')}</a>)}</nav>
          )}
          <div className="m-tools">
            <button aria-label={searching ? t.close : t.search} onClick={() => { setSearching(!searching); setQuery(''); }}>{searching ? <X size={20} /> : <Search size={20} />}</button>
            {showAllergens && present.length > 0 && <button aria-label={t.filters} aria-pressed={avoid.length > 0} onClick={() => setPanel('filters')}><SlidersHorizontal size={20} /></button>}
            {r.langs.length > 1 && <button aria-label={t.language} onClick={() => setPanel('langs')}><Languages size={20} /></button>}
          </div>
        </div>
        <main className="m-body m-cats">
          {cats.map((c) => (
            <section key={c.id} id={`c-${c.id}`} data-cat={c.id} className="m-cat">
              <header><h2>{tr(c, lang, 'name')}</h2>{tr(c, lang, 'description') && <p className="m-cat-d">{tr(c, lang, 'description')}</p>}</header>
              <ul className="m-items">{c.items.map((i) => <Item key={i.id} i={i} />)}</ul>
            </section>
          ))}
          {!cats.length && <p className="m-empty">{t.noResults}</p>}
        </main>
        <footer className="m-foot">
          <p>{t.allergensAsk}</p>
          {initial && !ordering && <p>{whyNot(o.guest?.reason, t)}</p>}
          <p>{preview ? t.privacy : <a href={`/m/${slug}/privacy`}>{t.privacy}</a>}</p>
        </footer>
        {o.guest?.table != null && (
          <div className="m-dock">
            <button className="m-round" onClick={() => setPanel('table')}><HandPlatter size={22} aria-hidden /><b>{t.table} {o.guest.table}</b></button>
            {count > 0 && <button className="m-btn" onClick={() => setPanel('cart')}><span>{t.viewOrder}</span><span>{count}</span><span>{price(total)}</span></button>}
          </div>
        )}
        {notice && <p role="status" style={{ position: 'fixed', insetInline: '1rem', bottom: '5.5rem', zIndex: 30, maxWidth: '26rem', margin: 'auto', padding: '.9rem 1.1rem', borderRadius: '.7rem', background: 'var(--m-text)', color: 'var(--m-bg)', textAlign: 'center', fontWeight: 700 }}>{notice}</p>}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} label={open ? tr(open, lang, 'name') : ''} closeLabel={t.close} style={vars}>
        {open && <ItemDetail key={open.id} item={open} lang={lang} t={t} price={price} soldOut={off.includes(open.id)} showAllergens={showAllergens} onAdd={ordering && open.price != null ? (p) => { o.add(open, p); setOpen(null); } : null} />}
      </Sheet>
      <Sheet open={panel === 'cart' || !!o.received} onClose={() => { setPanel(null); o.setReceived(null); }} label={t.cart} closeLabel={t.close} style={vars}>
        {o.received ? <ReceivedView order={o.received} t={t} price={price} onClose={() => { setPanel(null); o.setReceived(null); }} /> : <CartView o={o} items={items} lang={lang} t={t} price={price} />}
      </Sheet>
      <Sheet open={panel === 'table'} onClose={() => setPanel(null)} label={`${t.table} ${o.guest?.table ?? ''}`} closeLabel={t.close} style={vars}>
        <div className="m-sheet-b"><h2>{t.table} {o.guest?.table}</h2>
          {!ordering && <p className="m-soft" style={{ marginTop: '.6rem' }}>{whyNot(o.guest?.reason, t)}</p>}
          <div style={{ display: 'grid', gap: '.6rem', marginTop: '1.1rem' }}>
            {o.guest?.waiter && <button className="m-btn" disabled={o.guest.open_requests.includes('waiter')} onClick={() => { ask('waiter'); setPanel(null); }}><BellRing size={20} aria-hidden /><span>{o.guest.open_requests.includes('waiter') ? t.called : t.callWaiter}</span></button>}
            {o.guest?.bill && <button className="m-btn" disabled={o.guest.open_requests.includes('bill')} onClick={() => { ask('bill'); setPanel(null); }}><ReceiptText size={20} aria-hidden /><span>{o.guest.open_requests.includes('bill') ? t.billAsked : t.askBill}</span></button>}
          </div></div>
        {!!o.guest?.orders.length && <OrdersView orders={o.guest.orders} t={t} price={price} />}
      </Sheet>
      <Sheet open={panel === 'langs'} onClose={() => setPanel(null)} label={t.language} closeLabel={t.close} style={vars}>
        <div className="m-sheet-b"><h2>{t.language}</h2><div style={{ marginTop: '1rem' }}>{r.langs.map((l) => <label key={l} className="m-opt"><input type="radio" name="lang" checked={l === lang} onChange={() => { setLang(l); setPanel(null); }} /><span lang={l}>{LANG_NAMES[l]}</span></label>)}</div></div>
      </Sheet>
      <Sheet open={panel === 'filters'} onClose={() => setPanel(null)} label={t.filters} closeLabel={t.close} style={vars}>
        <div className="m-sheet-b"><h2>{t.avoid}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem', marginTop: '1rem' }}>{present.map((a) => <button key={a} className="m-chip" aria-pressed={avoid.includes(a)} onClick={() => setAvoid(avoid.includes(a) ? avoid.filter((x) => x !== a) : [...avoid, a])}>{ALLERGENS[a][lang]}</button>)}</div>
          <p className="m-soft" style={{ marginTop: '1.25rem' }}>{t.allergensAsk}</p></div>
      </Sheet>
    </>
  );

  function Item({ i }: { i: SnapItem }) {
    const gone = off.includes(i.id);
    const cost = <span className="it-price">{i.price != null && price(i.price)}{i.price_note && <> {i.price_note}</>}</span>;
    const desc = tr(i, lang, 'description');
    return (
      <li className="it" data-off={gone || undefined}>
        <button className="it-b" onClick={() => show(i)}>
          {d.photos && i.photo && <img className="it-ph" src={mediaUrl(i.photo, d.layout === 'list')} alt="" loading="lazy" decoding="async" />}
          <span className="it-main">
            <span className="it-head"><span className="it-name">{tr(i, lang, 'name')}</span><i className="it-dots" />{d.price !== 'below' && cost}</span>
            {desc && <span className="it-desc">{desc}</span>}
            {(gone || i.featured || i.tags.length > 0) && <span className="it-meta">{gone && <span className="it-off">{t.soldOut}</span>}{i.featured && !gone && <span className="it-star">{t.recommended}</span>}{i.tags.map((x) => <span key={x}>{TAGS[x]?.[lang]}</span>)}</span>}
            {d.price === 'below' && <span className="it-price-b it-price">{i.price != null && price(i.price)}{i.price_note && <> {i.price_note}</>}</span>}
          </span>
        </button>
      </li>
    );
  }
}

/** Visite anonime: ogni voce conta una volta per apertura del menù, senza identificare nessuno. */
function useTracker(slug: string, silent: boolean) {
  const done = useRef(new Set<string>());
  const send = useRef((type: string, id?: string, label?: string) => {
    const key = `${type}:${id ?? ''}`;
    if (silent || done.current.has(key)) return;
    done.current.add(key);
    navigator.sendBeacon?.(`/api/m/${slug}/events`, new Blob([JSON.stringify({ type, id, label })], { type: 'application/json' }));
  });
  useEffect(() => { send.current('view_menu'); }, []);
  return send.current;
}
