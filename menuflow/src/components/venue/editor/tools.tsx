'use client';
import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { Dialog, useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Notice, Textarea } from '@/components/ui/kit';
import { LANG_NAMES, LANGS, type Lang } from '@/lib/langs';
import type { DraftCategory, Tr } from '@/lib/menu';
import { applyGroupsAction, deleteCategoryAction, languagesAction, organizeAction, saveCategoryAction } from '@/server/actions/menu';

export function CategoryDialog({ rid, cat, open, onClose, langs }: { rid: string; cat: DraftCategory | null; open: boolean; onClose: () => void; langs: Lang[] }) {
  return <Dialog open={open} onClose={onClose} title={cat ? 'Modifica categoria' : 'Nuova categoria'}><CategoryForm rid={rid} cat={cat} onClose={onClose} langs={langs} /></Dialog>;
}
function CategoryForm({ rid, cat, onClose, langs }: { rid: string; cat: DraftCategory | null; onClose: () => void; langs: Lang[] }) {
  const [f, setF] = useState({ name: cat?.name ?? '', description: cat?.description ?? '', hidden: cat?.hidden ?? false, i18n: cat?.i18n ?? {} });
  const [sure, setSure] = useState(false);
  const [run, busy] = useAct();
  const n = cat?.items.length ?? 0;
  const put = (l: Lang, x: Partial<Tr>) => { const t = { name: '', description: '', ingredients: '', note: '', options: {}, ok: false, ...f.i18n[l], ...x }; setF({ ...f, i18n: { ...f.i18n, [l]: { ...t, ok: !!t.name.trim() } } }); };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveCategoryAction(rid, cat?.id ?? null, f), { ok: 'Categoria salvata', done: onClose }); }}>
      <Field label="Nome"><Input required autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Per esempio: Antipasti" /></Field>
      <Field label="Testo sotto al titolo (facoltativo)"><Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      {langs.slice(1).map((l) => <div key={l} className="grid gap-3 sm:grid-cols-2"><Field label={`Nome in ${LANG_NAMES[l]}`}><Input value={f.i18n[l]?.name ?? ''} onChange={(e) => put(l, { name: e.target.value })} /></Field>{f.description && <Field label={`Testo in ${LANG_NAMES[l]}`}><Input value={f.i18n[l]?.description ?? ''} onChange={(e) => put(l, { description: e.target.value })} /></Field>}</div>)}
      <Check label="Nascondi dal menù" hint="Nasconde anche tutti i piatti che contiene." checked={f.hidden} onChange={(e) => setF({ ...f, hidden: e.target.checked })} />
      <div className="flex flex-wrap gap-2"><Button type="submit" look="primary" busy={busy}>Salva categoria</Button>
        {cat && (sure ? <Button look="danger" busy={busy} onClick={() => run(() => deleteCategoryAction(rid, cat.id), { ok: 'Categoria eliminata', done: onClose })}>{n ? `Elimina anche ${n === 1 ? 'il piatto' : `i ${n} piatti`}` : 'Conferma eliminazione'}</Button> : <Button look="danger" onClick={() => setSure(true)}>Elimina</Button>)}</div>
    </form>
  );
}

export function LanguagesDialog({ rid, langs, max, open, onClose }: { rid: string; langs: Lang[]; max: number; open: boolean; onClose: () => void }) {
  const [on, setOn] = useState(langs);
  const [run, busy] = useAct();
  return (
    <Dialog open={open} onClose={onClose} title="Lingue del menù">
      <div className="space-y-4">
        <p className="text-soft">Il cliente vede il menù nella lingua del suo telefono, se c&apos;è, e può cambiarla.</p>
        <div className="grid sm:grid-cols-2">{LANGS.map((l) => <Check key={l} label={LANG_NAMES[l]} disabled={l === langs[0] || (!on.includes(l) && on.length >= max)} checked={on.includes(l)} onChange={(e) => setOn(e.target.checked ? [...on, l] : on.filter((x) => x !== l))} />)}</div>
        <div className="flex flex-wrap gap-2"><Button look="primary" busy={busy} onClick={() => run(() => languagesAction(rid, on), { ok: 'Lingue aggiornate', done: onClose })}>Salva le lingue</Button>{langs.length > 1 && <LinkButton href={`/locale/${rid}/menu/traduzioni`}>Apri le traduzioni</LinkButton>}</div>
      </div>
    </Dialog>
  );
}

export function OrganizeDialog({ rid, cats, open, onClose }: { rid: string; cats: DraftCategory[]; open: boolean; onClose: () => void }) {
  const [plan, setPlan] = useState<{ name: string; item_ids: string[] }[] | null>(null);
  const [run, busy] = useAct();
  const names = new Map(cats.flatMap((c) => c.items.map((i) => [i.id, i.name] as const)));
  return (
    <Dialog open={open} onClose={onClose} title="Organizza le categorie" wide>
      <div className="space-y-4">
        {!plan ? <><p className="text-soft">L&apos;assistente propone un ordine per categorie e piatti. Nomi, prezzi e descrizioni non vengono toccati, e nulla cambia finché non accetti.</p><Button look="primary" busy={busy} onClick={() => run(() => organizeAction(rid), { refresh: false, done: setPlan })}>Chiedi una proposta</Button></>
          : <>
            <Notice>Puoi correggere i nomi delle categorie prima di accettare.</Notice>
            <ol className="grid gap-3 sm:grid-cols-2">{plan.map((g, k) => <li key={k} className="rounded-lg border border-line p-3"><Input aria-label="Nome della categoria" value={g.name} onChange={(e) => setPlan(plan.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} /><ul className="mt-2 px-1 text-soft">{g.item_ids.map((id) => <li key={id}>{names.get(id)}</li>)}</ul></li>)}</ol>
            <div className="flex flex-wrap gap-2"><Button look="primary" busy={busy} onClick={() => run(() => applyGroupsAction(rid, plan), { ok: 'Categorie riorganizzate nella bozza', done: () => { setPlan(null); onClose(); } })}>Accetta la proposta</Button><Button onClick={() => { setPlan(null); onClose(); }}>Lascia com&apos;è</Button></div>
          </>}
      </div>
    </Dialog>
  );
}
