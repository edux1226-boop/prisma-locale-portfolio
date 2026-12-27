'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import { Button, LinkButton } from '@/components/ui/button';
import { Dialog, useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Notice } from '@/components/ui/kit';
import { contrast, designFor, FONTS, inkOn, LAYOUTS, PRICES, TEMPLATE_IDS, TEMPLATES, type Colors, type Design, type FontId } from '@/lib/design';
import type { Snapshot } from '@/lib/menu';
import { designAction, suggestLookAction } from '@/server/actions/menu';
import { LivePreview } from './editor/live-preview';
import { ImageUpload } from './upload';

const COLORS: Record<keyof Colors, string> = { accent: 'Colore principale', bg: 'Sfondo', surface: 'Schede', text: 'Testo', muted: 'Testo secondario' };
const face = (id: FontId, k: 'display' | 'text') => ({ fontFamily: `look-${id}-${k}` });

export function LookEditor({ rid, snap, design, logo, cover, ai, canEdit }: { rid: string; snap: Snapshot; design: Design; logo: string | null; cover: string | null; ai: boolean; canEdit: boolean }) {
  const [f, setF] = useState({ design, logo, cover });
  const [saved, setSaved] = useState(f);
  const [why, setWhy] = useState('');
  const [open, setOpen] = useState(false);
  const [run, busy] = useAct();
  const [ask, thinking] = useAct();
  const d = f.design;
  const set = (x: Partial<Design>) => setF((o) => ({ ...o, design: { ...o.design, ...x } }));
  const live = useMemo(() => ({ ...snap, design: f.design, restaurant: { ...snap.restaurant, logo: f.logo, cover: f.cover } }), [snap, f]);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const weak = [
    contrast(d.colors.text, d.colors.bg) < 4.5 && 'Il testo si legge male sullo sfondo.',
    contrast(d.colors.text, d.colors.surface) < 4.5 && 'Il testo si legge male sulle schede.',
    contrast(d.colors.muted, d.colors.bg) < 4.5 && 'Il testo secondario si legge male sullo sfondo.',
  ].filter((x) => x !== false);
  // Le anteprime dei caratteri usano gli stessi file del menù pubblico.
  const fonts = Object.entries(FONTS).map(([id, x]) => `@font-face{font-family:"look-${id}-display";src:url(/fonts/${x.display[1]}-${x.display[2]}.woff2) format("woff2");font-display:swap}`).join('');

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <style>{fonts}</style>
      <div className="min-w-0">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">Aspetto</h1>
          <div className="flex flex-wrap gap-2">{ai && canEdit && <Button busy={thinking} onClick={() => ask(() => suggestLookAction(rid), { refresh: false, done: (p) => { setWhy(p.reason); setF((o) => ({ ...o, design: { ...designFor(p.template, p.accent), font: p.font, tagline: p.tagline || o.design.tagline } })); } })}><Sparkles size={18} aria-hidden />Suggerisci</Button>}{canEdit && !dirty && <LinkButton href={`/locale/${rid}/menu`}>Vai al menù per pubblicare</LinkButton>}<Button className="xl:hidden" onClick={() => setOpen(true)}><Eye size={18} aria-hidden />Anteprima</Button></div></header>
        {!canEdit && <div className="mb-5"><Notice title="L'aspetto è gestito dall'assistenza" action={<LinkButton href={`/locale/${rid}/assistenza`}>Chiedi una modifica</LinkButton>}>Qui puoi provare i modelli nell&apos;anteprima, ma non salvarli.</Notice></div>}
        {why && <div className="mb-5"><Notice title="Proposta dell'assistente">{why} Se ti piace, salva; altrimenti continua a cambiare.</Notice></div>}
        <div className="space-y-5">
          <Box title="Modello">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{TEMPLATE_IDS.map((id) => {
              const t = TEMPLATES[id], c = id === d.template ? d.colors : t.defaults.colors;
              return (
                <button key={id} aria-pressed={id === d.template} onClick={() => set({ ...designFor(id), tagline: d.tagline })} className={`overflow-hidden rounded-lg border-2 text-left ${id === d.template ? 'border-accent' : 'border-line hover:border-soft'}`}>
                  <span aria-hidden className="block h-24 overflow-hidden p-3 leading-tight" style={{ background: c.bg, color: c.text }}><span className="block truncate text-[1.35rem]" style={{ ...face(t.defaults.font, 'display'), color: contrast(c.accent, c.bg) >= 3 ? c.accent : c.text }}>{snap.restaurant.name}</span><i className="mt-3 block h-1.5 w-3/4 rounded-full" style={{ background: c.muted, opacity: .5 }} /><i className="mt-1.5 block h-1.5 w-1/2 rounded-full" style={{ background: c.muted, opacity: .3 }} /></span>
                  <span className="block border-t border-line p-3"><b className="block font-semibold">{t.name}</b><span className="block text-sm text-soft">{t.blurb}</span></span>
                </button>);
            })}</div>
          </Box>
          <Box title="Colori">
            <div className="grid gap-3 sm:grid-cols-2">{(Object.keys(COLORS) as (keyof Colors)[]).map((k) => <ColorField key={k} label={COLORS[k]} value={d.colors[k]} onChange={(v) => set({ colors: { ...d.colors, [k]: v } })} />)}</div>
            {weak.length > 0 && <div className="mt-4"><Notice tone="warn" title="Attenzione alla lettura">{weak.join(' ')}</Notice></div>}
            <Button look="quiet" size="sm" className="mt-3" onClick={() => set({ colors: TEMPLATES[d.template].defaults.colors })}>Torna ai colori del modello</Button>
          </Box>
          <Box title="Caratteri"><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{(Object.keys(FONTS) as FontId[]).map((id) => <button key={id} aria-pressed={d.font === id} aria-label={FONTS[id].name} onClick={() => set({ font: id })} className={`min-h-14 truncate rounded-lg border-2 px-3 text-xl ${d.font === id ? 'border-accent bg-raise' : 'border-line'}`} style={face(id, 'display')}>{FONTS[id].display[0]}</button>)}</div></Box>
          <Box title="Logo e copertina">
            <div className="space-y-5"><div><p className="mb-2 font-medium">Logo</p><ImageUpload rid={rid} kind="logo" contain label="Logo del locale" value={f.logo} onChange={(k) => setF({ ...f, logo: k })} /></div>
              <div><p className="mb-2 font-medium">Copertina</p><ImageUpload rid={rid} kind="cover" label="Copertina" value={f.cover} onChange={(k) => setF({ ...f, cover: k })} /></div>
              <Field label="Riga sotto al nome" hint="Facoltativa, massimo 120 caratteri"><Input maxLength={120} value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field></div>
          </Box>
          <Box title="Disposizione">
            <Pick label="Piatti" all={LAYOUTS} value={d.layout} onChange={(layout) => set({ layout })} /><Pick label="Prezzo" all={PRICES} value={d.price} onChange={(price) => set({ price })} />
            <Check label="Mostra le foto dei piatti" checked={d.photos} onChange={(e) => set({ photos: e.target.checked })} />
            <Check label="Mostra la copertina" checked={d.cover} disabled={!f.cover} hint={f.cover ? undefined : 'Prima carica un\'immagine.'} onChange={(e) => set({ cover: e.target.checked })} />
            <Check label="Mostra gli elementi decorativi del modello" checked={d.ornaments} onChange={(e) => set({ ornaments: e.target.checked })} />
          </Box>
        </div>
        {canEdit && dirty && <div className="sticky bottom-16 z-10 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel p-3 lg:bottom-4"><Button size="lg" look="primary" busy={busy} disabled={!dirty} onClick={() => run(() => designAction(rid, f), { ok: 'Aspetto salvato nella bozza', done: () => setSaved(f) })}>Salva l&apos;aspetto</Button><Button size="lg" onClick={() => { setF(saved); setWhy(''); }}>Annulla</Button></div>}
      </div>
      <aside className="hidden xl:block"><LivePreview rid={rid} snap={live} className="sticky top-6 h-[calc(100dvh-3rem)] max-h-[52rem]" /></aside>
      <Dialog open={open} onClose={() => setOpen(false)} title="Anteprima"><LivePreview rid={rid} snap={live} className="h-[72dvh]" /></Dialog>
    </div>
  );
}
const Box = ({ title, children }: { title: string; children: ReactNode }) => <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</section>;
function Pick<K extends string>({ label, all, value, onChange }: { label: string; all: Record<K, string>; value: K; onChange: (k: K) => void }) {
  return <div className="mb-4" role="group" aria-label={label}><p className="mb-1.5 font-medium">{label}</p><div className="flex flex-wrap gap-2">{(Object.entries(all) as [K, string][]).map(([k, v]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)} className={`min-h-11 rounded-lg border px-4 ${k === value ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-raise'}`}>{v}</button>)}</div></div>;
}
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value), [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setText(value); }
  return (
    <div className="flex items-center gap-3">
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="size-11 shrink-0 cursor-pointer rounded-lg border border-line bg-transparent p-1" style={{ color: inkOn(value) }} />
      <Field label={label} className="grow"><Input value={text} spellCheck={false} maxLength={7} onChange={(e) => { const v = e.target.value; setText(v); if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toUpperCase()); }} onBlur={() => setText(value)} /></Field>
    </div>
  );
}
