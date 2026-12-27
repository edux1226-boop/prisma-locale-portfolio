'use client';
import { useMemo, useState } from 'react';
import { Download, FileText, Nfc, Pencil, Plus, Power } from 'lucide-react';
import { AnchorButton, Button, LinkButton } from '@/components/ui/button';
import { CopyField } from '@/components/ui/copy';
import { Confirm, Dialog, useAct } from '@/components/ui/feedback';
import { Badge, Check, Field, Input, Notice, Panel, Select } from '@/components/ui/kit';
import { contrast } from '@/lib/design';
import { mediaUrl } from '@/lib/media';
import { qrShape, QrStyleSchema, type QrStyle } from '@/lib/qr';
import { addTablesAction, deleteTableAction, renewQrAction, saveQrStyleAction, saveTableAction, toggleQrAction } from '@/server/actions/tables';
import { ColorField } from './look-editor';

export type QrView = { id: string; url: string; active: boolean; table_id: string | null; number: number | null; label: string; area: string; scans: number; last: string | null };

export function QrDrawing({ url, style, logo, className = '' }: { url: string; style: QrStyle; logo: string | null; className?: string }) {
  const withLogo = style.logo && !!logo;
  const s = useMemo(() => qrShape(url, style, withLogo), [url, style, withLogo]);
  return <svg viewBox={`0 0 ${s.size} ${s.size}`} className={className} role="img" aria-label="QR code"><rect width={s.size} height={s.size} fill={style.light} /><path d={s.dark} fill={style.dark} />{s.hole && logo && <image href={mediaUrl(logo, true)} x={s.hole.at + .6} y={s.hole.at + .6} width={s.hole.side - 1.2} height={s.hole.side - 1.2} />}</svg>;
}

export function QrBoard({ rid, main, tables, style, logo, tableQr, stats, local, published }: {
  rid: string; main: QrView; tables: QrView[]; style: QrStyle; logo: string | null; tableQr: boolean; stats: boolean; local: boolean; published: boolean;
}) {
  const [f, setF] = useState(style);
  const [saved, setSaved] = useState(style);
  const [per, setPer] = useState('6');
  const [open, setOpen] = useState<QrView | null>(null);
  const [adding, setAdding] = useState(false);
  const [run, busy] = useAct();
  const bad = contrast(f.dark, f.light) < 4.5 || !QrStyleSchema.safeParse(f).success;
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const areas = [...new Set(tables.map((t) => t.area))];
  const now = open && ([main, ...tables].find((t) => t.id === open.id) ?? null);
  return (
    <div className="space-y-5">
      {local && <Notice tone="bad" title="Non stampare ancora questi QR">Portano a un indirizzo di prova. Imposta il dominio definitivo della piattaforma prima di stampare.</Notice>}
      {!published && <Notice tone="warn" title="Il menù non è ancora online">I QR sono già definitivi: puoi prepararli ora. Mostreranno il menù appena lo pubblichi.</Notice>}
      <div className="grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <Panel title="QR del locale">
          <QrDrawing url={main.url} style={f} logo={logo} className="w-full rounded-lg border border-line" />
          <p className="mt-3 text-center text-soft">{f.text}</p>
          <div className="mt-4 flex flex-wrap gap-2"><AnchorButton className="grow" href={`/api/locale/${rid}/qr/${main.id}?formato=png`}><Download size={18} aria-hidden />PNG</AnchorButton><AnchorButton className="grow" href={`/api/locale/${rid}/qr/${main.id}?formato=svg`}><Download size={18} aria-hidden />SVG</AnchorButton><Button look="quiet" className="w-full" onClick={() => setOpen(main)}><Nfc size={18} aria-hidden />Indirizzo per NFC</Button></div>
          {dirty && <p className="mt-2 text-sm text-warn">I file scaricati usano l&apos;aspetto salvato.</p>}
        </Panel>
        <Panel title="Aspetto dei QR">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2"><ColorField label="Segno" value={f.dark} onChange={(dark) => setF({ ...f, dark })} /><ColorField label="Fondo" value={f.light} onChange={(light) => setF({ ...f, light })} />
              <Field label="Forma"><Select value={f.shape} onChange={(e) => setF({ ...f, shape: e.target.value as QrStyle['shape'] })}><option value="square">Quadrata</option><option value="round">Arrotondata</option></Select></Field>
              <Field label="Testo sotto al QR"><Input maxLength={60} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field></div>
            <Check label="Metti il logo al centro" disabled={!logo} hint={logo ? undefined : 'Prima carica il logo da Aspetto.'} checked={f.logo && !!logo} onChange={(e) => setF({ ...f, logo: e.target.checked })} />
            {bad && <Notice tone="bad">Con questi colori molti telefoni non leggono il QR. Usa un segno scuro su un fondo chiaro.</Notice>}
            <div className="flex gap-2"><Button look="primary" busy={busy} disabled={!dirty || bad} onClick={() => run(() => saveQrStyleAction(rid, f), { ok: 'Aspetto dei QR salvato', done: () => setSaved(f) })}>Salva l&apos;aspetto</Button>{dirty && <Button onClick={() => setF(saved)}>Annulla</Button>}</div>
            <p className="text-sm text-soft">I codici già stampati continuano a funzionare anche se cambi colori, menù o modello.</p>
          </div>
        </Panel>
      </div>
      <Panel title="Fogli da stampare">
        <div className="flex flex-wrap items-end gap-3"><Field label="Quanti per foglio A4" className="w-52"><Select value={per} onChange={(e) => setPer(e.target.value)}><option value="2">2 grandi, da esporre</option><option value="6">6, da tavolo</option><option value="12">12 piccoli, adesivi</option></Select></Field><AnchorButton look="primary" href={`/api/pdf/${rid}/qr?per=${per}`} target="_blank"><FileText size={18} aria-hidden />{tableQr && tables.length ? 'PDF di tutti i tavoli' : 'Scarica il PDF'}</AnchorButton></div>
        <p className="mt-3 text-soft">Stampa al 100%, senza adattare alla pagina, e prova una scansione prima di plastificare.</p>
      </Panel>
      {!tableQr ? <Notice title="Un QR diverso per ogni tavolo" action={<LinkButton href={`/locale/${rid}/abbonamento`}>Vedi i piani</LinkButton>}>Con il piano Advance ogni tavolo ha il suo codice, e vedi quali vengono usati di più.</Notice> : (
        <Panel flush title={tables.length === 1 ? 'Un tavolo' : `${tables.length} tavoli`} action={<Button size="sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Aggiungi tavoli</Button>}>
          {!tables.length && <p className="p-5 text-soft">Aggiungi i tavoli: si numerano da soli e ognuno riceve il suo QR.</p>}
          {areas.map((a) => <div key={a}>{(areas.length > 1 || a) && <h3 className="border-t border-line bg-raise px-5 py-2 font-medium">{a || 'Senza zona'}</h3>}
            <ul className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">{tables.filter((t) => t.area === a).map((t) => (
              <li key={t.id} className="flex items-center gap-3 bg-panel px-4 py-3"><button onClick={() => setOpen(t)} className="flex min-w-0 grow items-center gap-3 text-left"><QrDrawing url={t.url} style={saved} logo={null} className={`size-12 shrink-0 ${t.active ? '' : 'opacity-25'}`} /><span className="min-w-0"><b className="block truncate font-semibold">{t.label || `Tavolo ${t.number}`}</b><span className="text-sm text-soft">{!t.active ? <Badge tone="bad">Spento</Badge> : stats ? (t.scans === 1 ? '1 scansione in 30 giorni' : `${t.scans} scansioni in 30 giorni`) : 'Attivo'}</span></span></button></li>))}</ul></div>)}
        </Panel>
      )}
      <Dialog open={!!now} onClose={() => setOpen(null)} title={now?.number ? now.label || `Tavolo ${now.number}` : 'QR del locale'}>{now && <CodeDetail rid={rid} q={now} style={saved} logo={logo} onClose={() => setOpen(null)} />}</Dialog>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Aggiungi tavoli"><AddTables rid={rid} areas={areas.filter(Boolean)} done={() => setAdding(false)} /></Dialog>
    </div>
  );
}

function CodeDetail({ rid, q, style, logo, onClose }: { rid: string; q: QrView; style: QrStyle; logo: string | null; onClose: () => void }) {
  const [t, setT] = useState({ number: String(q.number ?? ''), label: q.label, area: q.area });
  const [run, busy] = useAct();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4"><QrDrawing url={q.url} style={style} logo={logo} className={`w-40 rounded-lg border border-line ${q.active ? '' : 'opacity-30'}`} />
        <div className="flex flex-col gap-2"><AnchorButton href={`/api/locale/${rid}/qr/${q.id}?formato=png`}><Download size={18} aria-hidden />PNG</AnchorButton><AnchorButton href={`/api/locale/${rid}/qr/${q.id}?formato=svg`}><Download size={18} aria-hidden />SVG</AnchorButton><p className="text-sm text-soft">{q.last ? `Ultima scansione: ${q.last}` : 'Nessuna scansione negli ultimi 30 giorni'}</p></div></div>
      <div><CopyField label="Indirizzo permanente" value={q.url} /><p className="mt-1.5 text-sm text-soft">Per una targhetta NFC scrivi questo indirizzo con un&apos;app come NFC Tools, tipo di record «URL». Apre la stessa pagina del QR.</p></div>
      {q.table_id && (
        <form className="space-y-3 border-t border-line pt-5" onSubmit={(e) => { e.preventDefault(); run(() => saveTableAction(rid, q.table_id!, { ...t, number: Number(t.number) }), { ok: 'Tavolo salvato', done: onClose }); }}>
          <div className="grid gap-3 sm:grid-cols-3"><Field label="Numero"><Input inputMode="numeric" required pattern="[0-9]{1,4}" value={t.number} onChange={(e) => setT({ ...t, number: e.target.value })} /></Field><Field label="Nome"><Input maxLength={40} placeholder="Per esempio: Veranda 2" value={t.label} onChange={(e) => setT({ ...t, label: e.target.value })} /></Field><Field label="Zona"><Input maxLength={40} placeholder="Per esempio: Giardino" value={t.area} onChange={(e) => setT({ ...t, area: e.target.value })} /></Field></div>
          <Button type="submit" busy={busy}><Pencil size={16} aria-hidden />Salva tavolo</Button>
        </form>)}
      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <Button busy={busy} onClick={() => run(() => toggleQrAction(rid, q.id, !q.active), { ok: q.active ? 'QR spento' : 'QR riacceso' })}><Power size={16} aria-hidden />{q.active ? 'Spegni questo QR' : 'Riaccendi'}</Button>
        <Confirm look="danger" label="Crea un codice nuovo" title="Sostituire il codice?" body="Quello stampato smette di funzionare per sempre e dovrai ristamparlo. Serve solo se il codice è finito in mani sbagliate." confirm="Sostituisci il codice" ok="Nuovo codice creato: ristampalo" action={() => renewQrAction(rid, q.id)} />
        {q.table_id && <Confirm look="danger" label="Elimina tavolo" title={`Eliminare il tavolo ${q.number}?`} body="Il suo QR smette di funzionare. Gli ordini passati restano nello storico." confirm="Elimina tavolo" ok="Tavolo eliminato" action={() => deleteTableAction(rid, q.table_id!)} done={onClose} />}
      </div>
    </div>
  );
}
function AddTables({ rid, areas, done }: { rid: string; areas: string[]; done: () => void }) {
  const [n, setN] = useState('5'), [area, setArea] = useState('');
  const [run, busy] = useAct();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => addTablesAction(rid, { count: Number(n), area }), { ok: 'Tavoli aggiunti', done }); }}>
      <Field label="Quanti tavoli" hint="Continuano la numerazione che c'è già."><Input inputMode="numeric" pattern="[0-9]{1,3}" required value={n} onChange={(e) => setN(e.target.value)} /></Field>
      <Field label="Zona (facoltativa)"><Input list="zone" maxLength={40} value={area} onChange={(e) => setArea(e.target.value)} placeholder="Per esempio: Giardino" /></Field><datalist id="zone">{areas.map((a) => <option key={a} value={a} />)}</datalist>
      <Button look="primary" type="submit" busy={busy}>Aggiungi</Button>
    </form>
  );
}
