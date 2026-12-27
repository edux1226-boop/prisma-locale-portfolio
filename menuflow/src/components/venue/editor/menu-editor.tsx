'use client';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useCallback, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, FileUp, GripVertical, History, Languages, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { AnchorButton, Button, LinkButton } from '@/components/ui/button';
import { Dialog, useAct } from '@/components/ui/feedback';
import { Badge, Empty, Input, Notice } from '@/components/ui/kit';
import type { Design } from '@/lib/design';
import type { Lang } from '@/lib/langs';
import { mediaUrl } from '@/lib/media';
import { applyPlan, buildSnapshot, type DraftCategory, type DraftItem, type ItemInput, type Problem } from '@/lib/menu';
import { money } from '@/lib/money';
import type { Features } from '@/lib/plans';
import { availabilityAction, reorderAction } from '@/server/actions/menu';
import { emptyItem, ItemForm } from './item-form';
import { LivePreview } from './live-preview';
import { Publish, type QuotaView } from './publish';
import { CategoryDialog, LanguagesDialog, OrganizeDialog } from './tools';

type Rest = Parameters<typeof buildSnapshot>[0];
type Props = {
  rid: string; slug: string; draft: DraftCategory[]; restaurant: Rest; design: Design; features: Features; maxLangs: number; plan: string;
  quota: QuotaView; canEdit: boolean; isAdmin: boolean; pending: string[]; problems: Problem[]; ai: boolean; online: boolean; published: boolean;
};
type Editing = { item: DraftItem | null; category: string } | null;

export function MenuEditor(p: Props) {
  const [cats, setCats] = useState(p.draft);
  const [seen, setSeen] = useState(p.draft);
  if (p.draft !== seen) { setSeen(p.draft); setCats(p.draft); }
  const [editing, setEditing] = useState<Editing>(null);
  const [live, setLive] = useState<ItemInput | null>(null);
  const [dialog, setDialog] = useState<'category' | 'langs' | 'organize' | 'preview' | null>(null);
  const [cat, setCat] = useState<DraftCategory | null>(null);
  const [q, setQ] = useState('');
  const [run] = useAct();
  const langs = p.restaurant.langs as Lang[];
  const all = cats.flatMap((c) => c.items);
  const review = all.filter((i) => i.needs_review).length;

  const edit = (item: DraftItem | null, category: string) => { setLive(item ?? emptyItem(category)); setEditing({ item, category }); scrollTo({ top: 0 }); };
  const close = useCallback(() => { setEditing(null); setLive(null); }, []);
  const onLive = useCallback((i: ItemInput) => setLive(i), []);

  // L'anteprima mostra anche il piatto che si sta scrivendo, prima di salvarlo.
  const snap = useMemo(() => {
    let list = cats;
    if (editing && live) {
      const id = editing.item?.id ?? 'nuovo';
      const now: DraftItem = { ...(editing.item ?? { id, available: true, needs_review: false, position: 999 }), ...live, name: live.name || 'Nuovo piatto' };
      list = cats.map((c) => {
        const at = c.items.findIndex((i) => i.id === id);
        if (c.id !== live.category_id) return { ...c, items: c.items.filter((i) => i.id !== id) };
        return { ...c, items: at >= 0 ? c.items.map((i) => (i.id === id ? now : i)) : [...c.items, now] };
      });
    }
    return applyPlan(buildSnapshot(p.restaurant, p.design, list), p.features);
  }, [cats, editing, live, p.restaurant, p.design, p.features]);

  const commit = (next: DraftCategory[]) => { const before = cats; setCats(next); run(() => reorderAction(p.rid, next.map((c) => ({ category: c.id, items: c.items.map((i) => i.id) })))).then((r) => { if (!r.ok) setCats(before); }); };
  const move = (k: number, by: number) => commit(arrayMove(cats, k, k + by));
  const hits = q.trim() ? all.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())) : null;
  const catOf = (id: string) => cats.find((c) => c.items.some((i) => i.id === id))!;
  const row = (i: DraftItem) => <Row key={i.id} i={i} rid={p.rid} currency={p.restaurant.currency} canEdit={p.canEdit} availability={p.features.availability} onEdit={() => edit(i, catOf(i.id).id)} />;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        {editing ? (
          <ItemForm key={editing.item?.id ?? `new-${editing.category}`} rid={p.rid} item={editing.item} categoryId={editing.category} cats={cats} features={p.features} langs={langs} ai={p.ai} onLive={onLive} onDone={close} />
        ) : (
          <>
            <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div><h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">Menù</h1>
                <p className="text-soft">{!p.published ? 'Bozza, non ancora online' : p.pending.length ? `${p.pending.length === 1 ? 'Una modifica' : `${p.pending.length} modifiche`} da pubblicare` : 'Il menù online è aggiornato'}</p></div>
              {p.canEdit && <Publish rid={p.rid} slug={p.slug} pending={p.pending} problems={p.problems} quota={p.quota} isAdmin={p.isAdmin} plan={p.plan} online={p.online} onFix={(id) => { const i = all.find((x) => x.id === id); if (i) edit(i, catOf(id).id); }} />}
            </header>
            {!p.canEdit && <div className="mb-5"><Notice title="Il menù è gestito dall'assistenza" action={<LinkButton href={`/locale/${p.rid}/assistenza`}>Chiedi una correzione</LinkButton>}>Il piano {p.plan} comprende la configurazione iniziale. Per cambiare i piatti da solo serve un piano superiore.</Notice></div>}
            {p.canEdit && review > 0 && <div className="mb-5"><Notice tone="warn" title={review === 1 ? 'Un piatto importato da controllare' : `${review} piatti importati da controllare`} action={<Button onClick={() => { const i = all.find((x) => x.needs_review)!; edit(i, catOf(i.id).id); }}>Controlla il prossimo</Button>}>Finché non li confermi, il menù non si può pubblicare.</Notice></div>}
            <div className="mb-5 flex flex-wrap gap-2">
              {p.canEdit && <><LinkButton href={`/locale/${p.rid}/importa`}><FileUp size={18} aria-hidden />Importa</LinkButton>
                {p.features.multilingual && <Button onClick={() => setDialog('langs')}><Languages size={18} aria-hidden />Lingue</Button>}
                {p.ai && all.length > 2 && <Button onClick={() => setDialog('organize')}><Sparkles size={18} aria-hidden />Organizza</Button>}</>}
              {p.published && <LinkButton href={`/locale/${p.rid}/menu/versioni`}><History size={18} aria-hidden />Versioni</LinkButton>}
              {p.published && <AnchorButton href={`/api/pdf/${p.rid}/menu`}>PDF da stampare</AnchorButton>}
              <Button className="xl:hidden" onClick={() => setDialog('preview')}><Eye size={18} aria-hidden />Anteprima</Button>
            </div>
            {all.length > 8 && <div className="relative mb-5"><Search size={18} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-soft" /><Input type="search" className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un piatto" aria-label="Cerca un piatto" /></div>}
            {hits ? <ul className="divide-y divide-line rounded-xl border border-line bg-panel">{hits.map(row)}{!hits.length && <li className="p-5 text-soft">Nessun piatto con questo nome.</li>}</ul>
              : cats.length === 0 ? <Empty title="Il menù è vuoto" action={p.canEdit && <div className="flex flex-wrap gap-2"><LinkButton look="primary" href={`/locale/${p.rid}/importa`}>Importa un menù esistente</LinkButton><Button onClick={() => { setCat(null); setDialog('category'); }}>Crea la prima categoria</Button></div>}>Se hai già un menù in PDF, Excel, Word o su carta, puoi partire da lì.</Empty>
                : <div className="space-y-5">
                  {cats.map((c, k) => (
                    <section key={c.id} className="rounded-xl border border-line bg-panel">
                      <div className="flex items-center gap-1 px-4 py-3 sm:px-5">
                        <h2 className="min-w-0 grow text-lg font-semibold">{c.name} {c.hidden && <Badge>Nascosta</Badge>}</h2>
                        {p.canEdit && <>
                          <Button look="quiet" size="sm" disabled={k === 0} onClick={() => move(k, -1)} aria-label={`Sposta su ${c.name}`}><ArrowUp size={18} /></Button>
                          <Button look="quiet" size="sm" disabled={k === cats.length - 1} onClick={() => move(k, 1)} aria-label={`Sposta giù ${c.name}`}><ArrowDown size={18} /></Button>
                          <Button look="quiet" size="sm" onClick={() => { setCat(c); setDialog('category'); }} aria-label={`Modifica ${c.name}`}><Pencil size={18} /></Button></>}
                      </div>
                      <Items items={c.items} onSort={(items) => commit(cats.map((x) => (x.id === c.id ? { ...x, items } : x)))}>{c.items.map(row)}</Items>
                      {p.canEdit && <button onClick={() => edit(null, c.id)} className="flex min-h-13 w-full items-center gap-2 rounded-b-xl border-t border-line px-5 font-medium text-accent-ink hover:bg-raise"><Plus size={18} aria-hidden />Aggiungi un piatto</button>}
                    </section>
                  ))}
                  {p.canEdit && <Button size="lg" onClick={() => { setCat(null); setDialog('category'); }}><Plus size={20} aria-hidden />Nuova categoria</Button>}
                </div>}
          </>
        )}
      </div>
      <aside className="hidden xl:block"><LivePreview rid={p.rid} snap={snap} to={editing ? live?.category_id : undefined} className="sticky top-6 h-[calc(100dvh-3rem)] max-h-[52rem]" /></aside>
      <Dialog open={dialog === 'preview'} onClose={() => setDialog(null)} title="Anteprima"><LivePreview rid={p.rid} snap={snap} className="h-[72dvh]" /></Dialog>
      <CategoryDialog rid={p.rid} cat={cat} open={dialog === 'category'} onClose={() => setDialog(null)} langs={langs} />
      <LanguagesDialog rid={p.rid} langs={langs} max={p.maxLangs} open={dialog === 'langs'} onClose={() => setDialog(null)} />
      <OrganizeDialog rid={p.rid} cats={cats} open={dialog === 'organize'} onClose={() => setDialog(null)} />
    </div>
  );
}

function Items({ items, onSort, children }: { items: DraftItem[]; onSort: (i: DraftItem[]) => void; children: React.ReactNode }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const end = ({ active, over }: DragEndEvent) => { if (over && active.id !== over.id) onSort(arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id))); };
  if (!items.length) return <p className="border-t border-line px-5 py-4 text-soft">Nessun piatto in questa categoria.</p>;
  return <DndContext id={items[0].category_id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}><ul className="divide-y divide-line border-t border-line">{children}</ul></SortableContext></DndContext>;
}

function Row({ i, rid, currency, canEdit, availability, onEdit }: { i: DraftItem; rid: string; currency: string; canEdit: boolean; availability: boolean; onEdit: () => void }) {
  const s = useSortable({ id: i.id, disabled: !canEdit });
  const [run, busy] = useAct();
  return (
    <li ref={s.setNodeRef} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }} className={`flex items-center gap-2 pr-3 sm:pr-4 ${s.isDragging ? 'relative z-10 bg-raise shadow-lg' : ''}`}>
      {canEdit && <button {...s.attributes} {...s.listeners} className="grid h-16 w-9 shrink-0 touch-none place-items-center text-soft" aria-label={`Trascina per riordinare ${i.name}`}><GripVertical size={18} /></button>}
      <button onClick={onEdit} disabled={!canEdit} className={`flex min-h-16 min-w-0 grow items-center gap-3 py-2.5 text-left ${canEdit ? '' : 'pl-5'}`}>
        {i.photo_key && <img src={mediaUrl(i.photo_key, true)} alt="" loading="lazy" className={`size-11 shrink-0 rounded-md object-cover ${i.available ? '' : 'opacity-40 grayscale'}`} />}
        <span className="min-w-0 grow"><span className={`block truncate font-medium ${i.hidden ? 'text-soft' : ''}`}>{i.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-sm text-soft">{i.needs_review && <Badge tone="warn">Da controllare</Badge>}{i.hidden && <Badge>Nascosto</Badge>}{i.featured && <Badge>Consigliato</Badge>}{!i.needs_review && !i.hidden && <span className="truncate">{i.description}</span>}</span></span>
        <span className="num shrink-0 font-semibold">{i.price_cents != null ? money(i.price_cents, currency) : i.price_note || <span className="font-normal text-bad">Senza prezzo</span>}</span>
      </button>
      {availability && <button role="switch" aria-checked={i.available} disabled={busy} aria-label={`${i.name}: ${i.available ? 'disponibile' : 'finito'}`} title={i.available ? 'Disponibile. Tocca se è finito.' : 'Finito. Tocca quando torna.'}
        onClick={() => run(() => availabilityAction(rid, i.id, !i.available), { ok: i.available ? `«${i.name}» segnato come finito` : `«${i.name}» di nuovo disponibile` })}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${i.available ? 'bg-accent' : 'bg-line'}`}><i className={`absolute top-1 left-1 size-5 rounded-full bg-panel transition-transform ${i.available ? 'translate-x-5' : ''}`} /></button>}
    </li>
  );
}
