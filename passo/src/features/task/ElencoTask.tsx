import { Reorder, useDragControls } from 'motion/react';
import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { adessoIso } from '../../domain/id';
import { descriviRicorrenza, revisioneCorrente } from '../../domain/ricorrenza';
import type { Area, Task } from '../../domain/tipi';
import { Chip, Intestazione, Pulsante, Vuoto } from '../../ui/base';
import { stileArea } from '../../ui/colori';
import { Icona } from '../../ui/Icona';
import { EditorTask } from './EditorTask';
import { FoglioTemplate } from './Template';

function descrizione(t: Task): string {
  const r = revisioneCorrente(t);
  const parti = [r.ricorrenza.tipo === 'una-volta' ? `Il ${r.ricorrenza.data.split('-').reverse().slice(0, 2).join('/')}` : descriviRicorrenza(r.ricorrenza)];
  if (t.tipo === 'contatore') parti.push(`${r.obiettivo} ${t.unita ?? ''}`.trim());
  if (t.essenziale) parti.push('essenziale');
  return parti.join(' · ');
}

export function ElencoTask() {
  const repo = useRepo();
  const { task, aree, oggi } = useDati();
  const [, naviga] = useLocation();
  const [filtro, setFiltro] = useState<string>('tutte');
  const [archivio, setArchivio] = useState(false);
  const [editor, setEditor] = useState<{ id?: string } | null>(null);
  const [template, setTemplate] = useState(false);

  const mappaAree = useMemo(() => new Map(aree.map((a) => [a.id, a])), [aree]);
  const visibili = useMemo(
    () =>
      task
        .filter((t) => t.archiviato === archivio)
        .filter((t) => filtro === 'tutte' || t.areaId === filtro)
        // I task una tantum già passati restano nello storico ma non affollano l'elenco.
        .filter((t) => archivio || !(revisioneCorrente(t).ricorrenza.tipo === 'una-volta' && (revisioneCorrente(t).ricorrenza as { data: string }).data < oggi))
        .sort((a, b) => a.ordine - b.ordine),
    [task, archivio, filtro, oggi],
  );
  const [ordine, setOrdine] = useState(visibili);
  const [base, setBase] = useState(visibili);
  if (base !== visibili) {
    // I dati sono cambiati (salvataggio, filtro): si riparte dall'ordine salvato.
    setBase(visibili);
    setOrdine(visibili);
  }

  const salvaOrdine = async () => {
    const posti = [...visibili.map((t) => t.ordine)].sort((a, b) => a - b);
    const cambiati = ordine
      .map((t, i) => ({ ...t, ordine: posti[i]! }))
      .filter((t, i) => t.id !== visibili[i]?.id || t.ordine !== visibili[i]?.ordine)
      .map((t) => ({ ...t, aggiornatoIl: adessoIso() }));
    if (cambiati.length) await repo.salvaTasks(cambiati);
  };

  return (
    <div>
      <Intestazione titolo="I tuoi task" indietro={() => naviga('/altro')} sotto={archivio ? 'Archiviati: lo storico resta intatto' : 'Tieni premuto ⠿ per riordinare'} />
      <div className="scorri-nascosto flex gap-2 overflow-x-auto px-5 pb-3" role="group" aria-label="Filtra per area">
        <Chip attivo={filtro === 'tutte'} onClick={() => setFiltro('tutte')}>
          Tutte
        </Chip>
        {aree
          .filter((a) => !a.archiviata)
          .map((a) => (
            <Chip key={a.id} attivo={filtro === a.id} onClick={() => setFiltro(a.id)}>
              <span aria-hidden="true">{a.emoji}</span> {a.nome}
            </Chip>
          ))}
      </div>

      <div className="px-4">
        {ordine.length === 0 ? (
          <Vuoto
            icona={archivio ? '🗄️' : '✏️'}
            titolo={archivio ? 'Archivio vuoto' : 'Nessun task qui'}
            testo={archivio ? 'Quando archivi un task finisce qui, con tutto il suo storico.' : 'Crea un task e ritrovalo qui, pronto da modificare o riordinare.'}
            azione={!archivio && <Pulsante icona="piu" onClick={() => setEditor({})}>Nuovo task</Pulsante>}
          />
        ) : (
          <Reorder.Group axis="y" values={ordine} onReorder={setOrdine} className="space-y-2" as="ul">
            {ordine.map((t) => (
              <RigaTask key={t.id} task={t} area={mappaAree.get(t.areaId)} onApri={() => setEditor({ id: t.id })} onFine={() => void salvaOrdine()} riordinabile={!archivio} />
            ))}
          </Reorder.Group>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Pulsante icona="piu" onClick={() => setEditor({})}>
            Nuovo task
          </Pulsante>
          <Pulsante variante="secondario" icona="modello" onClick={() => setTemplate(true)}>
            Template
          </Pulsante>
        </div>
        <Pulsante variante="fantasma" pieno icona="archivio" className="mt-2" onClick={() => setArchivio(!archivio)}>
          {archivio ? 'Torna ai task attivi' : `Archivio (${task.filter((t) => t.archiviato).length})`}
        </Pulsante>
      </div>

      <EditorTask aperto={!!editor} onChiudi={() => setEditor(null)} task={task.find((t) => t.id === editor?.id)} />
      <FoglioTemplate aperto={template} onChiudi={() => setTemplate(false)} giorno={oggi} />
    </div>
  );
}

function RigaTask({ task, area, onApri, onFine, riordinabile }: { task: Task; area?: Area; onApri: () => void; onFine: () => void; riordinabile: boolean }) {
  const controlli = useDragControls();
  return (
    <Reorder.Item
      value={task}
      dragListener={false}
      dragControls={controlli}
      onDragEnd={onFine}
      style={stileArea(area)}
      className="relative flex items-center gap-1 rounded-2xl bg-superficie pr-1"
      whileDrag={{ scale: 1.02, boxShadow: '0 12px 30px -12px rgb(0 0 0 / 0.35)', zIndex: 10 }}
      as="li"
    >
      {riordinabile && (
        <button
          type="button"
          aria-label={`Trascina per riordinare ${task.titolo}`}
          onPointerDown={(e) => controlli.start(e)}
          className="grid h-14 w-10 shrink-0 cursor-grab touch-none place-items-center text-tenue"
        >
          <Icona nome="trascina" dimensione={18} />
        </button>
      )}
      <button type="button" onClick={onApri} className={`flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 text-left ${riordinabile ? '' : 'pl-4'}`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--a-v)] text-[17px]" aria-hidden="true">
          {area?.emoji ?? '•'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[16px] leading-snug font-medium break-words">{task.titolo}</span>
          <span className="mt-0.5 block text-[13.5px] leading-snug text-tenue">{descrizione(task)}</span>
        </span>
        <Icona nome="destra" dimensione={18} className="shrink-0 text-tenue" />
      </button>
    </Reorder.Item>
  );
}
