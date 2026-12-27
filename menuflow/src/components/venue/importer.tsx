'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ChevronRight, FileUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Badge, Check, Field, Input, Notice, Textarea } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { ALLERGENS } from '@/lib/allergens';
import type { ImportItem, ImportResult } from '@/lib/import';
import { uid } from '@/lib/uid';
import { importAction } from '@/server/actions/menu';

type Row = ImportItem & { id: string; checked: boolean };
type Cat = { id: string; name: string; items: Row[] };
const METHOD = { table: 'Letto dalle colonne del foglio.', text: 'Letto dal testo, senza assistente AI: categorie e prezzi sono stati riconosciuti dall\'impaginazione.', ai: 'Letto dall\'assistente AI.' };

export function Importer({ rid, ai, allergens }: { rid: string; ai: boolean; allergens: boolean }) {
  const [cats, setCats] = useState<Cat[]>([]);
  const [log, setLog] = useState<{ name: string; text: string; bad: boolean }[]>([]);
  const [reading, setReading] = useState<string | null>(null);
  const [run, busy] = useAct();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const all = cats.flatMap((c) => c.items), done = all.filter((i) => i.checked).length;

  const read = async (files: File[]) => {
    for (const f of files) {
      setReading(f.name);
      const say = (text: string, bad = false) => setLog((l) => [...l, { name: f.name, text, bad }]);
      try {
        const r = await fetch(`/api/locale/${rid}/import`, { method: 'POST', headers: { 'x-file-name': encodeURIComponent(f.name) }, body: f });
        const d = (await r.json().catch(() => ({}))) as ImportResult & { error?: string };
        if (!r.ok) { say(d.error ?? 'Lettura non riuscita. Riprova.', true); continue; }
        say([METHOD[d.method], ...d.notes].join(' '));
        // Più foto dello stesso menù si sommano: le categorie con lo stesso nome si uniscono.
        setCats((old) => d.categories.reduce((l, c) => {
          const items = c.items.map((i) => ({ ...i, id: uid(), checked: false })), same = l.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
          return same ? l.map((x) => (x === same ? { ...x, items: [...x.items, ...items] } : x)) : [...l, { id: uid(), name: c.name, items }];
        }, old));
      } catch { say('Connessione assente: il file non è stato inviato.', true); }
    }
    setReading(null);
    if (input.current) input.current.value = '';
  };
  const setItem = (cid: string, id: string, x: Partial<Row>) => setCats((l) => l.map((c) => (c.id === cid ? { ...c, items: c.items.map((i) => (i.id === id ? { ...i, ...x } : i)) } : c)));
  const save = () => run(() => importAction(rid, cats.map((c) => ({ name: c.name, items: c.items.map(({ id: _i, source: _s, doubts: _d, ...i }) => i) }))), { ok: 'Piatti aggiunti alla bozza', done: () => router.push(`/locale/${rid}/menu`) });

  return (
    <>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read([...e.dataTransfer.files]); }} className="rounded-xl border-2 border-dashed border-line bg-panel p-6 sm:p-8">
        <input ref={input} type="file" multiple tabIndex={-1} className="sr-only" aria-label="File del menù" accept=".pdf,.xlsx,.csv,.docx,.txt,image/*" onChange={(e) => read([...(e.target.files ?? [])])} />
        <Button look="primary" size="lg" busy={!!reading} onClick={() => input.current?.click()}><FileUp size={20} aria-hidden />{reading ? `Leggo ${reading}` : all.length ? 'Aggiungi un altro file' : 'Scegli i file'}</Button>
        <p className="mt-3 text-soft">Excel, CSV, PDF, Word, testo{ai ? ' e foto del menù di carta' : ''}. Massimo 20 MB per file.</p>
        {!ai && <p className="mt-1 text-soft">Le foto e i PDF scansionati richiedono l&apos;assistente AI, non ancora attivo su questa piattaforma.</p>}
        <p className="mt-1 text-soft">Per Excel e CSV basta una riga di titoli: categoria, nome, descrizione, prezzo, ingredienti, allergeni. <a className="underline underline-offset-4" href="/modello-menu.csv" download>Scarica un modello</a></p>
      </div>
      {log.length > 0 && <ul className="mt-4 space-y-2" role="status">{log.map((l, i) => <li key={i}><Notice tone={l.bad ? 'bad' : 'none'} title={l.name}>{l.text}</Notice></li>)}</ul>}
      {all.length > 0 && (
        <>
          <div className="my-6"><h2 className="text-xl font-semibold">Controlla prima di aggiungere</h2><p className="text-soft">Confronta ogni riga con l&apos;originale e segna quelle giuste. Le altre entrano nella bozza come «da controllare» e bloccano la pubblicazione finché non le confermi.</p></div>
          <div className="space-y-5">{cats.map((c) => (
            <section key={c.id} className="rounded-xl border border-line bg-panel">
              <div className="p-3 sm:p-4"><Input aria-label="Nome della categoria" className="font-semibold" value={c.name} onChange={(e) => setCats((l) => l.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} /></div>
              <ul className="divide-y divide-line border-t border-line">{c.items.map((i) => <RowEditor key={i.id} i={i} allergens={allergens} set={(x) => setItem(c.id, i.id, x)} drop={() => setCats((l) => l.map((x) => (x.id === c.id ? { ...x, items: x.items.filter((y) => y.id !== i.id) } : x)).filter((x) => x.items.length))} />)}</ul>
            </section>))}</div>
          <div className="sticky bottom-16 z-10 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel p-3 lg:bottom-4"><Button look="primary" size="lg" busy={busy} disabled={!!reading || cats.some((c) => !c.name.trim() || c.items.some((i) => !i.name.trim()))} onClick={save}>{all.length === 1 ? 'Aggiungi il piatto alla bozza' : `Aggiungi ${all.length} piatti alla bozza`}</Button><span className="text-soft">{done} su {all.length} controllati</span></div>
        </>
      )}
    </>
  );
}

function RowEditor({ i, set, drop, allergens }: { i: Row; set: (x: Partial<Row>) => void; drop: () => void; allergens: boolean }) {
  const [more, setMore] = useState(false);
  return (
    <li className={`p-3 sm:p-4 ${i.checked ? '' : i.doubts.length ? 'bg-warn-bg/40' : ''}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto_auto] sm:items-center">
        <Input aria-label="Nome" value={i.name} onChange={(e) => set({ name: e.target.value, checked: false })} />
        {i.variants.length > 1 ? <Badge>{i.variants.length} formati</Badge> : <MoneyInput aria-label={`Prezzo di ${i.name}`} value={i.price_cents} placeholder="Manca" onChange={(v) => set({ price_cents: v, checked: false })} />}
        <Button look="quiet" aria-expanded={more} onClick={() => setMore(!more)}><ChevronRight size={18} aria-hidden className={`transition-transform ${more ? 'rotate-90' : ''}`} />Dettagli</Button>
        <Check label="Controllato" checked={i.checked} disabled={!i.name.trim()} onChange={(e) => set({ checked: e.target.checked })} />
      </div>
      {i.source && <p className="mt-1.5 px-1 text-sm text-soft">Nell&apos;originale: «{i.source}»</p>}
      {i.doubts.length > 0 && <p className="mt-1 px-1 text-sm text-warn">{i.doubts.join('. ')}</p>}
      {more && (
        <div className="mt-3 space-y-3">
          <Field label="Descrizione"><Textarea rows={2} value={i.description} onChange={(e) => set({ description: e.target.value, checked: false })} /></Field>
          <Field label="Ingredienti"><Input value={i.ingredients} onChange={(e) => set({ ingredients: e.target.value, checked: false })} /></Field>
          <Field label="Nota sul prezzo"><Input value={i.price_note} onChange={(e) => set({ price_note: e.target.value, checked: false })} /></Field>
          {i.variants.map((v, k) => <div key={k} className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2"><Input aria-label="Formato" value={v.name} onChange={(e) => set({ checked: false, variants: i.variants.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} /><MoneyInput aria-label={`Prezzo ${v.name}`} allowEmpty={false} value={v.price_cents} onChange={(n) => set({ checked: false, variants: i.variants.map((x, j) => (j === k ? { ...x, price_cents: n ?? 0 } : x)) })} /></div>)}
          {allergens && <div className="flex flex-wrap gap-2" role="group" aria-label="Allergeni">{Object.entries(ALLERGENS).map(([k, v]) => <button key={k} aria-pressed={i.allergens.includes(k)} onClick={() => set({ checked: false, allergens: i.allergens.includes(k) ? i.allergens.filter((x) => x !== k) : [...i.allergens, k] })} className={`min-h-10 rounded-lg border px-3 text-sm ${i.allergens.includes(k) ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-raise'}`}>{v.it}</button>)}</div>}
          <Button look="danger" size="sm" onClick={drop}><Trash2 size={16} aria-hidden />Togli dall&apos;elenco</Button>
        </div>
      )}
    </li>
  );
}
