/** Ogni schermo della dimostrazione: i componenti veri dell'applicazione, con la rete sostituita da messaggi alla pagina. */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MenuApp } from '@/components/menu/menu-app';
import { Floor } from '@/components/service/floor';
import { Kitchen } from '@/components/service/kitchen';
import { Toasts } from '@/components/ui/feedback';
import { designFor, type TemplateId } from '@/lib/design';
import type { Snapshot } from '@/lib/menu';
import type { GuestState } from '@/lib/order-types';
import type { ServiceSnapshot } from '@/server/orders';
import menu from './menu.json';

const kind = document.documentElement.dataset.schermo as 'menu' | 'cucina' | 'sala';
const say = (m: object) => parent.postMessage({ mf: true, from: kind, ...m }, '*');

// ---------------------------------------------------------------- rete finta
const memory = new Map<string, string>([[`mf-suono-${kind}`, '{"repeat":false}']]);
Object.defineProperty(window, 'localStorage', { value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) } });
let online = true;
Object.defineProperty(navigator, 'onLine', { get: () => online });
navigator.sendBeacon = () => true;
const waiting = new Map<number, (r: Response) => void>();
let n = 0;
window.fetch = async (url, init) => {
  if (!online) throw new TypeError('senza rete');
  const id = ++n, key = new Headers(init?.headers).get('idempotency-key') ?? '';
  say({ ask: id, method: init?.method ?? 'GET', url: String(url), key, body: init?.body ? JSON.parse(String(init.body)) : null });
  return new Promise<Response>((ok) => waiting.set(id, ok));
};
class Live {
  static CLOSED = 2; static all = new Set<Live>();
  readyState = 1; onmessage: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor() { Live.all.add(this); setTimeout(() => this.onmessage?.(), 30); }
  close() { this.readyState = 2; Live.all.delete(this); }
}
Object.assign(window, { EventSource: Live });

// Senza un tocco il browser tiene l'audio in sospeso all'infinito: qui lo schermo si apre lo stesso e il suono arriva dopo.
const resume = AudioContext.prototype.resume;
AudioContext.prototype.resume = function () { return Promise.race([resume.call(this), new Promise<void>((ok) => setTimeout(ok, 50))]); };

let restyle = (_: TemplateId) => {}, reseat = () => {};
addEventListener('message', (e) => {
  if (e.source !== parent || !e.data?.mf) return;
  const m = e.data;
  if (m.answer) { waiting.get(m.answer)?.(new Response(JSON.stringify(m.data), { status: m.status })); waiting.delete(m.answer); }
  if (m.changed) { if (kind === 'menu') document.dispatchEvent(new Event('visibilitychange')); else if (online) Live.all.forEach((l) => l.onmessage?.()); }
  if (m.template) restyle(m.template);
  if (m.reseat) reseat();
  if ('online' in m && m.online !== online) { online = m.online; dispatchEvent(new Event(online ? 'online' : 'offline')); }
});

// ---------------------------------------------------------------- schermi
const base = menu as unknown as Snapshot;
function Phone({ first }: { first: GuestState }) {
  const [snap, setSnap] = useState(base);
  const [seat, setSeat] = useState({ n: 0, guest: first });
  useEffect(() => {
    restyle = (t) => { setSnap({ ...base, design: { ...designFor(t), tagline: base.design.tagline } }); scrollTo(0, 0); };
    reseat = () => { memory.clear(); fetch('/state').then((r) => r.json()).then((guest) => setSeat((s) => ({ n: s.n + 1, guest }))); };
  }, []);
  return <MenuApp key={seat.n} slug="pizzeria-lanterna" snap={snap} soldOut={seat.guest.sold_out} showAllergens guest={seat.guest} preview />;
}

const get = async <T,>(url: string) => (await fetch(url)).json() as Promise<T>;
const root = createRoot(document.getElementById('app')!);
async function start() {
if (kind === 'menu') root.render(<Phone first={await get<GuestState>('/state')} />);
else {
  const initial = await get<ServiceSnapshot>('/api/service/demo');
  root.render(<Toasts>{kind === 'cucina' ? <Kitchen rid="demo" venue={base.restaurant.name} initial={initial} back="#pannelli" /> : <Floor rid="demo" venue={base.restaurant.name} currency="EUR" initial={initial} back="#pannelli" />}</Toasts>);
  // Nella dimostrazione il servizio è già iniziato; l'audio parte al primo tocco, come vuole il browser.
  const wait = setInterval(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Inizia il servizio'); if (b) { b.click(); clearInterval(wait); } }, 40);
}
}
document.addEventListener('click', (e) => { const a = (e.target as Element).closest('a'); if (a?.getAttribute('href') === '#pannelli') { e.preventDefault(); say({ goto: 'pannelli' }); } });
start().then(() => say({ ready: true }));
