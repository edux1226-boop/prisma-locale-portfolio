'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Languages, PenLine, Sparkles, SpellCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Confirm, useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Notice, Select, Textarea } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { ImageUpload } from '@/components/venue/upload';
import { ALLERGENS, TAGS } from '@/lib/allergens';
import { LANG_NAMES, type Lang } from '@/lib/langs';
import type { DraftCategory, DraftItem, ItemInput, Tr } from '@/lib/menu';
import type { Features } from '@/lib/plans';
import { deleteItemAction, describeAction, saveItemAction, translateAction } from '@/server/actions/menu';
import { OptionsEditor } from './options-editor';

export const emptyItem = (category_id: string): ItemInput => ({ category_id, name: '', description: '', price_cents: null, price_note: '', ingredients: '', allergens: [], tags: [], note: '', options: [], featured: false, hidden: false, photo_key: null, i18n: {} });
const EMPTY_TR: Tr = { name: '', description: '', ingredients: '', note: '', options: {}, ok: false };

export function ItemForm({ rid, item, categoryId, cats, features, langs, ai, onLive, onDone }: {
  rid: string; item: DraftItem | null; categoryId: string; cats: DraftCategory[]; features: Features; langs: Lang[]; ai: boolean; onLive: (i: ItemInput) => void; onDone: () => void;
}) {
  const [f, setF] = useState<ItemInput>(() => {
    if (!item) return emptyItem(categoryId);
    const { id: _i, available: _a, needs_review: _n, position: _p, ...rest } = item;
    return rest;
  });
  const [dirty, setDirty] = useState(false);
  const [priceOk, setPriceOk] = useState(true);
  const [run, busy] = useAct();
  const [ask, thinking] = useAct();
  const [proposal, setProposal] = useState<string | null>(null);
  const set = (x: Partial<ItemInput>) => { setF((o) => ({ ...o, ...x })); setDirty(true); };
  useEffect(() => { onLive(f); }, [f, onLive]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  const category = cats.find((c) => c.id === f.category_id)?.name ?? '';
  const propose = (mode: 'write' | 'improve' | 'fix') => ask(() => describeAction(rid, mode, { name: f.name, ingredients: f.ingredients, description: f.description, category }), { refresh: false, done: setProposal });
  const toggle = (k: 'allergens' | 'tags', v: string) => set({ [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const save = () => run(() => saveItemAction(rid, item?.id ?? null, f), { ok: `«${f.name}» salvato nella bozza`, done: () => { setDirty(false); onDone(); } });

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (priceOk) save(); }}>
      <div className="mb-5 flex items-center gap-3">
        <Button look="quiet" size="sm" onClick={onDone} aria-label="Torna all'elenco"><ArrowLeft size={20} /></Button>
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-[-0.02em]">{item ? item.name : 'Nuovo piatto'}</h1>
      </div>
      {item?.needs_review && <div className="mb-5"><Notice tone="warn" title="Importato, da controllare">Confronta nome, prezzo e allergeni con il menù originale. Salvando confermi che i dati sono giusti.</Notice></div>}
      <div className="space-y-5">
        <Group>
          <Field label="Nome del piatto"><Input required autoFocus={!item} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Prezzo"><MoneyInput value={f.price_cents} onChange={(v, ok) => { setPriceOk(ok); set({ price_cents: v }); }} placeholder="0,00" /></Field>
            <Field label="Nota sul prezzo" hint="Al kg, a persona, secondo mercato"><Input value={f.price_note} onChange={(e) => set({ price_note: e.target.value })} /></Field>
            <Field label="Categoria"><Select value={f.category_id} onChange={(e) => set({ category_id: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          </div>
          <Field label="Ingredienti" hint="L'assistente usa solo quello che scrivi qui: non aggiunge nulla."><Textarea rows={2} value={f.ingredients} onChange={(e) => set({ ingredients: e.target.value })} /></Field>
          <div>
            <Field label="Descrizione"><Textarea value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" busy={thinking} disabled={!ai || !f.name.trim()} onClick={() => propose('write')}><Sparkles size={16} aria-hidden />Scrivi per me</Button>
              <Button size="sm" disabled={!ai || thinking || !f.description.trim()} onClick={() => propose('improve')}><PenLine size={16} aria-hidden />Migliora</Button>
              <Button size="sm" disabled={!ai || thinking || !f.description.trim()} onClick={() => propose('fix')}><SpellCheck size={16} aria-hidden />Correggi errori</Button>
            </div>
            {!ai && <p className="mt-1 text-sm text-soft">L&apos;assistente AI non è ancora attivo su questa piattaforma.</p>}
            {proposal !== null && (
              <div className="mt-3 rounded-lg border border-accent p-4"><p className="text-sm text-soft">Proposta dell&apos;assistente. Leggila prima di usarla.</p><p className="mt-1">{proposal}</p>
                <div className="mt-3 flex gap-2"><Button size="sm" look="primary" onClick={() => { set({ description: proposal }); setProposal(null); }}>Usa questo testo</Button><Button size="sm" look="quiet" onClick={() => setProposal(null)}>Scarta</Button></div></div>
            )}
          </div>
          <div><p className="mb-1.5 text-[0.95rem] font-medium">Fotografia</p><ImageUpload rid={rid} kind="photo" label="Fotografia del piatto" value={f.photo_key} onChange={(photo_key) => set({ photo_key })} /></div>
        </Group>

        {features.allergens && <Group title="Allergeni" hint="Segna quelli presenti nel piatto. La responsabilità di questi dati è del locale: ricontrollali con la cucina.">
          <Chips all={ALLERGENS} on={f.allergens} toggle={(v) => toggle('allergens', v)} />
        </Group>}
        <Group title="Caratteristiche">
          <Chips all={TAGS} on={f.tags} toggle={(v) => toggle('tags', v)} />
          <Field label="Nota per il cliente" hint="Per esempio: minimo due persone"><Input value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
          {features.featured && <Check label="Piatto consigliato" checked={f.featured} onChange={(e) => set({ featured: e.target.checked })} />}
          <Check label="Nascondi dal menù" hint="Resta nella bozza ma non si pubblica." checked={f.hidden} onChange={(e) => set({ hidden: e.target.checked })} />
        </Group>
        <Group title="Varianti e aggiunte" hint="Formati, impasti, cotture, ingredienti extra. La cifra è la differenza rispetto al prezzo del piatto."><OptionsEditor value={f.options} onChange={(options) => set({ options })} /></Group>
        {langs.length > 1 && <Translations rid={rid} f={f} set={set} langs={langs.slice(1)} ai={ai} id={item?.id ?? null} dirty={dirty} />}
      </div>
      <div className="sticky bottom-16 z-10 mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel p-3 lg:bottom-4">
        <Button type="submit" look="primary" size="lg" busy={busy} disabled={!priceOk}>{item?.needs_review ? 'Confermo, è giusto' : 'Salva piatto'}</Button>
        <Button size="lg" onClick={onDone}>Annulla</Button>
        {item && <span className="ml-auto"><Confirm look="danger" label="Elimina" title={`Eliminare «${item.name}»?`} body="Sparisce dalla bozza. Il menù online non cambia finché non pubblichi." confirm="Elimina piatto" ok="Piatto eliminato" action={() => deleteItemAction(rid, item.id)} done={onDone} /></span>}
      </div>
    </form>
  );
}

const Group = ({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) => (
  <fieldset className="min-w-0 space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5">{title && <div><legend className="float-left w-full text-lg font-semibold">{title}</legend>{hint && <p className="clear-both text-soft">{hint}</p>}</div>}{children}</fieldset>
);
const Chips = ({ all, on, toggle }: { all: Record<string, Record<Lang, string>>; on: string[]; toggle: (k: string) => void }) => (
  <div className="clear-both flex flex-wrap gap-2">{Object.entries(all).map(([k, v]) => <button type="button" key={k} aria-pressed={on.includes(k)} onClick={() => toggle(k)} className={`min-h-11 rounded-lg border px-3.5 ${on.includes(k) ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-raise hover:border-soft'}`}>{v.it}</button>)}</div>
);

function Translations({ rid, f, set, langs, ai, id, dirty }: { rid: string; f: ItemInput; set: (x: Partial<ItemInput>) => void; langs: Lang[]; ai: boolean; id: string | null; dirty: boolean }) {
  const [lang, setLang] = useState<Lang>(langs[0]);
  const [run, busy] = useAct();
  const t = f.i18n[lang] ?? EMPTY_TR;
  const put = (x: Partial<Tr>) => set({ i18n: { ...f.i18n, [lang]: { ...t, ...x } } });
  const auto = () => run(() => translateAction(rid, lang, [id!]), { refresh: false, done: ([p]) => { if (p) put({ name: p.name, description: p.description, ingredients: p.ingredients, note: p.note, options: p.options, ok: false }); } });
  const field = (k: 'name' | 'description' | 'ingredients' | 'note', label: string) => (f[k] || t[k]) && <Field label={label} hint={f[k]}><Input value={t[k]} onChange={(e) => put({ [k]: e.target.value })} /></Field>;
  return (
    <Group title="Traduzioni" hint="Si pubblicano solo quelle confermate. Le altre lasciano visibile il testo in italiano.">
      <div className="clear-both flex flex-wrap gap-2">{langs.map((l) => <button type="button" key={l} aria-pressed={l === lang} onClick={() => setLang(l)} className={`min-h-11 rounded-lg border px-3.5 ${l === lang ? 'border-ink bg-ink text-panel' : 'border-line bg-raise'}`}>{LANG_NAMES[l]}{f.i18n[l]?.ok ? ' ✓' : ''}</button>)}</div>
      <Button size="sm" busy={busy} disabled={!ai || !id || dirty} onClick={auto}><Languages size={16} aria-hidden />Traduci con l&apos;assistente</Button>
      {ai && (!id || dirty) && <p className="text-sm text-soft">Salva il piatto, poi potrai tradurlo automaticamente.</p>}
      {field('name', 'Nome')}{field('description', 'Descrizione')}{field('ingredients', 'Ingredienti')}{field('note', 'Nota')}
      {f.options.flatMap((g) => [{ id: g.id, name: g.name }, ...g.choices]).filter((o) => o.name).map((o) => <Field key={o.id} label={`Variante: ${o.name}`}><Input value={t.options[o.id] ?? ''} onChange={(e) => put({ options: { ...t.options, [o.id]: e.target.value } })} /></Field>)}
      <Check label={`Ho riletto la traduzione in ${LANG_NAMES[lang].toLowerCase()}`} hint="Senza questa conferma non viene pubblicata." disabled={!t.name.trim()} checked={t.ok} onChange={(e) => put({ ok: e.target.checked })} />
    </Group>
  );
}
