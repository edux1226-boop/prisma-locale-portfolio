'use client';
import { useState } from 'react';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAct, useToast } from '@/components/ui/feedback';
import { Badge, Check, Empty, Field, Input, Notice } from '@/components/ui/kit';
import { LANG_NAMES, type Lang } from '@/lib/langs';
import type { DraftCategory, OptionGroup, Tr } from '@/lib/menu';
import { saveTranslationsAction, translateAction } from '@/server/actions/menu';

type Voice = { id: string; kind: 'item' | 'category'; name: string; description: string; ingredients: string; note: string; options: OptionGroup[]; tr: Tr | undefined };
type Text = Omit<Tr, 'ok'> & { doubts?: string[] };
const blank: Text = { name: '', description: '', ingredients: '', note: '', options: {} };
const FIELDS = [['name', 'Nome'], ['description', 'Descrizione'], ['ingredients', 'Ingredienti'], ['note', 'Nota']] as const;

export function TranslationsEditor({ rid, cats, langs, ai }: { rid: string; cats: DraftCategory[]; langs: Lang[]; ai: boolean }) {
  const [lang, setLang] = useState(langs[0]);
  const [work, setWork] = useState<Partial<Record<Lang, Record<string, Text & { ok: boolean }>>>>({});
  const [step, setStep] = useState<{ done: number; of: number } | null>(null);
  const [run, busy] = useAct();
  const toast = useToast();
  const voices: Voice[] = cats.flatMap((c) => [
    { id: c.id, kind: 'category' as const, name: c.name, description: c.description, ingredients: '', note: '', options: [], tr: c.i18n[lang] },
    ...c.items.map((i) => ({ id: i.id, kind: 'item' as const, name: i.name, description: i.description, ingredients: i.ingredients, note: i.note, options: i.options, tr: i.i18n[lang] })),
  ]);
  const mine = work[lang] ?? {};
  const put = (id: string, x: Text & { ok: boolean }) => setWork((w) => ({ ...w, [lang]: { ...w[lang], [id]: x } }));
  const missing = voices.filter((v) => !v.tr?.ok && !mine[v.id]);
  const ready = voices.filter((v) => mine[v.id]?.ok && mine[v.id].name.trim());

  const auto = async () => {
    const target = lang, ids = missing.map((v) => v.id);
    setStep({ done: 0, of: ids.length });
    for (let k = 0; k < ids.length; k += 25) {
      const r = await translateAction(rid, target, ids.slice(k, k + 25));
      // Un blocco che fallisce non butta via quelli già tradotti.
      if (!r.ok) { toast('bad', r.error); break; }
      setWork((w) => ({ ...w, [target]: { ...w[target], ...Object.fromEntries(r.data.map((p) => [p.id, { ...p, ok: false }])) } }));
      setStep({ done: Math.min(k + 25, ids.length), of: ids.length });
    }
    setStep(null);
  };
  const save = () => run(() => saveTranslationsAction(rid, lang, ready.map((v) => { const { name, description, ingredients, note, options } = mine[v.id]; return { kind: v.kind, id: v.id, tr: { name, description, ingredients, note, options } }; })),
    { ok: 'Traduzioni salvate nella bozza', done: () => setWork((w) => ({ ...w, [lang]: Object.fromEntries(Object.entries(w[lang] ?? {}).filter(([, x]) => !x.ok)) })) });

  if (!voices.length) return <Empty title="Non c'è ancora nulla da tradurre">Aggiungi prima i piatti al menù.</Empty>;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="Lingua">{langs.map((l) => <button key={l} aria-pressed={l === lang} disabled={!!step} onClick={() => setLang(l)} className={`min-h-11 rounded-lg border px-4 ${l === lang ? 'border-ink bg-ink text-panel' : 'border-line bg-panel'}`}>{LANG_NAMES[l]}</button>)}</div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button look="primary" busy={!!step} disabled={!ai || !missing.length} onClick={auto}><Languages size={18} aria-hidden />{step ? `Tradotti ${step.done} di ${step.of}` : missing.length ? `Traduci i ${missing.length} testi mancanti` : 'Nessun testo mancante'}</Button>
        <p className="text-soft" role="status">{voices.filter((v) => v.tr?.ok).length} su {voices.length} confermati</p>
      </div>
      {!ai && <div className="mb-5"><Notice>L&apos;assistente AI non è attivo su questa piattaforma. Puoi scrivere le traduzioni a mano.</Notice></div>}
      <ul className="space-y-3">{voices.map((v) => {
        const t = mine[v.id] ?? (v.tr ? { ...v.tr, ok: v.tr.ok } : { ...blank, ok: false }), touched = !!mine[v.id];
        const opts = v.options.flatMap((g) => [{ id: g.id, name: g.name }, ...g.choices]).filter((o) => o.name);
        return (
          <li key={v.id} className="rounded-xl border border-line bg-panel">
            <details open={touched && !v.tr?.ok}>
              <summary className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:px-5"><span className={v.kind === 'category' ? 'text-lg font-semibold' : 'font-medium'}>{v.name}</span><span className="text-soft">{t.name}</span><span className="ml-auto">{touched ? <Badge tone={t.ok ? 'accent' : 'warn'}>{t.ok ? 'Da salvare' : 'Da rileggere'}</Badge> : v.tr?.ok ? <Badge tone="ok">Confermata</Badge> : <Badge>Manca</Badge>}</span></summary>
              <div className="space-y-4 border-t border-line p-4 sm:p-5">
                {'doubts' in t && !!t.doubts?.length && <Notice tone="warn" title="Punti da controllare">{t.doubts.join(' ')}</Notice>}
                {FIELDS.filter(([k]) => v[k] || t[k]).map(([k, label]) => <Field key={k} label={label} hint={v[k]}><Input value={t[k]} onChange={(e) => put(v.id, { ...t, [k]: e.target.value, ok: false })} /></Field>)}
                {opts.map((o) => <Field key={o.id} label={`Variante: ${o.name}`}><Input value={t.options[o.id] ?? ''} onChange={(e) => put(v.id, { ...t, options: { ...t.options, [o.id]: e.target.value }, ok: false })} /></Field>)}
                <Check label="Ho riletto, va bene" checked={t.ok} disabled={!t.name.trim()} onChange={(e) => put(v.id, { ...t, ok: e.target.checked })} />
              </div>
            </details>
          </li>);
      })}</ul>
      {ready.length > 0 && <div className="sticky bottom-16 z-10 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel p-3 lg:bottom-4"><Button look="primary" size="lg" busy={busy} disabled={!ready.length} onClick={save}>Salva le traduzioni confermate</Button><span className="text-soft">{ready.length === 1 ? 'Una pronta' : `${ready.length} pronte`}</span></div>}
    </>
  );
}
