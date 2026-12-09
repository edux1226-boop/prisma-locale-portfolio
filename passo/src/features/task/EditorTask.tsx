import { useState } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni, giornoSettimana, maxGiorno, type GiornoKey, type GiornoSettimana } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { conNuovaRevisione, revisioneCorrente, stessaRevisione } from '../../domain/ricorrenza';
import type { Area, Priorita, Revisione, Ricorrenza, Task, TipoTask } from '../../domain/tipi';
import { Chip, Etichetta, Interruttore, Pulsante, Segmentato, Stepper } from '../../ui/base';
import { stileArea } from '../../ui/colori';
import { Foglio } from '../../ui/Foglio';
import { mostraToast } from '../../ui/toast';
import { archivia, ripristina } from '../azioni';

type TipoRic = Ricorrenza['tipo'];

const GIORNI: Array<{ g: GiornoSettimana; breve: string; nome: string }> = [
  { g: 1, breve: 'L', nome: 'lunedì' },
  { g: 2, breve: 'M', nome: 'martedì' },
  { g: 3, breve: 'M', nome: 'mercoledì' },
  { g: 4, breve: 'G', nome: 'giovedì' },
  { g: 5, breve: 'V', nome: 'venerdì' },
  { g: 6, breve: 'S', nome: 'sabato' },
  { g: 7, breve: 'D', nome: 'domenica' },
];

const UNITA = ['pomodori', 'pagine', 'min', 'km', 'volte', 'esercizi', 'bicchieri'];
const DURATE = [10, 15, 25, 30, 45, 60, 90, 120];

export interface BozzaTask {
  titolo?: string;
  areaId?: string;
  ricorrenza?: Ricorrenza;
  dal?: GiornoKey;
}

export function ChipArea({ area, attivo, onClick }: { area: Area; attivo: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={attivo}
      onClick={onClick}
      style={stileArea(area)}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[15px] font-medium transition-colors ${
        attivo ? 'border-[var(--a)] bg-[var(--a-v)] text-[var(--a-t)]' : 'border-filo bg-superficie active:bg-premuto'
      }`}
    >
      <span aria-hidden="true">{area.emoji}</span>
      {area.nome}
    </button>
  );
}

export function EditorTask({
  aperto,
  onChiudi,
  task,
  bozza,
}: {
  aperto: boolean;
  onChiudi: () => void;
  task?: Task;
  bozza?: BozzaTask;
}) {
  return (
    <Foglio aperto={aperto} onChiudi={onChiudi} titolo={task ? 'Modifica task' : 'Nuovo task'} altezza="alta">
      {aperto && <Modulo task={task} bozza={bozza} onFatto={onChiudi} />}
    </Foglio>
  );
}

function Modulo({ task, bozza, onFatto }: { task?: Task; bozza?: BozzaTask; onFatto: () => void }) {
  const repo = useRepo();
  const { aree, oggi, task: tutti, argomenti } = useDati();
  const rev = task ? revisioneCorrente(task) : undefined;
  const iniziato = task ? task.revisioni[0]!.dal <= oggi : false;
  const areeAttive = aree.filter((a) => !a.archiviata);

  const [titolo, setTitolo] = useState(task?.titolo ?? bozza?.titolo ?? '');
  const [areaId, setAreaId] = useState(task?.areaId ?? bozza?.areaId ?? areeAttive[0]?.id ?? '');
  const [tipo, setTipo] = useState<TipoTask>(task?.tipo ?? 'check');
  const [obiettivo, setObiettivo] = useState(rev?.obiettivo && task?.tipo === 'contatore' ? rev.obiettivo : 4);
  const [unita, setUnita] = useState(task?.unita ?? 'pomodori');
  const [passo, setPasso] = useState(task?.passo ?? 1);
  const ricIniziale = rev?.ricorrenza ?? bozza?.ricorrenza ?? { tipo: 'ogni-giorno' };
  const [tipoRic, setTipoRic] = useState<TipoRic>(ricIniziale.tipo);
  const [data, setData] = useState(ricIniziale.tipo === 'una-volta' ? ricIniziale.data : (bozza?.dal ?? oggi));
  const [giorni, setGiorni] = useState<GiornoSettimana[]>(
    ricIniziale.tipo === 'giorni' ? ricIniziale.giorni : [giornoSettimana(oggi)],
  );
  const [volte, setVolte] = useState(ricIniziale.tipo === 'volte-settimana' ? ricIniziale.volte : 3);
  const [durata, setDurata] = useState<number | undefined>(rev?.durataStimataMin);
  const [priorita, setPriorita] = useState<Priorita>(task?.priorita ?? 2);
  const [essenziale, setEssenziale] = useState(task?.essenziale ?? false);
  const [dal, setDal] = useState(task ? task.revisioni[0]!.dal : (bozza?.dal ?? oggi));
  const [dataFine, setDataFine] = useState(rev?.dataFine ?? '');
  const [nota, setNota] = useState(task?.nota ?? '');
  const [argomentoId, setArgomentoId] = useState(task?.argomentoId ?? '');
  const [salvando, setSalvando] = useState(false);

  const essenzialiAltri = tutti.filter((t) => t.essenziale && !t.archiviato && t.id !== task?.id).length;
  const unitaMinuti = /^(min|minuti|ore|h)$/i.test(unita.trim());

  function ricorrenza(): Ricorrenza {
    switch (tipoRic) {
      case 'una-volta':
        return { tipo: 'una-volta', data };
      case 'ogni-giorno':
        return { tipo: 'ogni-giorno' };
      case 'giorni':
        return { tipo: 'giorni', giorni: [...giorni].sort() };
      case 'volte-settimana':
        return { tipo: 'volte-settimana', volte };
    }
  }

  const valido = titolo.trim().length > 0 && !!areaId && (tipoRic !== 'giorni' || giorni.length > 0);

  async function salva() {
    if (!valido || salvando) return;
    setSalvando(true);
    const adesso = adessoIso();
    const ric = ricorrenza();
    const quando: Omit<Revisione, 'dal'> = {
      ricorrenza: ric,
      obiettivo: tipo === 'check' ? 1 : obiettivo,
      durataStimataMin: unitaMinuti && tipo === 'contatore' ? undefined : durata,
      dataFine: tipoRic !== 'una-volta' && dataFine ? dataFine : undefined,
    };
    const inizio = ric.tipo === 'una-volta' ? (iniziato ? oggi : ric.data < dal ? ric.data : dal) : dal;
    const identita = {
      titolo: titolo.trim(),
      areaId,
      tipo,
      unita: tipo === 'contatore' ? unita.trim() || undefined : undefined,
      passo: tipo === 'contatore' ? passo : 1,
      priorita,
      essenziale,
      nota: nota.trim() || undefined,
      argomentoId: argomentoId || undefined,
    };
    try {
      if (!task) {
        const nuovo: Task = {
          id: nuovoId(),
          ...identita,
          ordine: Math.max(0, ...tutti.map((t) => t.ordine)) + 1,
          archiviato: false,
          creatoIl: adesso,
          aggiornatoIl: adesso,
          revisioni: [{ dal: ric.tipo === 'una-volta' ? ric.data : inizio, ...quando }],
        };
        await repo.salvaTask(nuovo);
        mostraToast({ testo: `«${nuovo.titolo}» aggiunto` });
      } else {
        let revisioni = task.revisioni;
        if (!iniziato) {
          // Non ancora iniziato: nessuno storico da proteggere, si riscrive tutto.
          revisioni = [{ dal: ric.tipo === 'una-volta' ? ric.data : dal, ...quando }];
        } else if (!stessaRevisione(revisioneCorrente(task), quando)) {
          // Da oggi in poi: i giorni passati tengono la revisione di allora.
          revisioni = conNuovaRevisione(task, { dal: maxGiorno(oggi, task.revisioni[0]!.dal), ...quando });
        }
        await repo.salvaTask({ ...task, ...identita, revisioni, aggiornatoIl: adesso });
        mostraToast({ testo: 'Modifiche salvate' });
      }
      onFatto();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form
      className="space-y-6 pb-4"
      onSubmit={(e) => {
        e.preventDefault();
        void salva();
      }}
    >
      <div>
        <Etichetta htmlFor="titolo-task">Cosa vuoi fare</Etichetta>
        <input
          id="titolo-task"
          data-autofocus={!task || undefined}
          className="campo text-[17px]"
          value={titolo}
          maxLength={80}
          placeholder="Es. Ripasso di storia"
          onChange={(e) => setTitolo(e.target.value)}
          enterKeyHint="done"
          autoComplete="off"
        />
      </div>

      <div>
        <Etichetta>Area</Etichetta>
        <div className="flex flex-wrap gap-2">
          {areeAttive.map((a) => (
            <ChipArea key={a.id} area={a} attivo={a.id === areaId} onClick={() => setAreaId(a.id)} />
          ))}
        </div>
      </div>

      <div>
        <Etichetta>Come si segna</Etichetta>
        <Segmentato
          etichetta="Come si segna"
          valore={tipo}
          onCambia={setTipo}
          opzioni={[
            { valore: 'check', testo: 'Fatto / non fatto' },
            { valore: 'contatore', testo: 'Contatore' },
          ]}
        />
        {tipo === 'contatore' && (
          <div className="mt-4 space-y-4 rounded-2xl bg-superficie-2/60 p-4">
            <div>
              <Etichetta>Unità</Etichetta>
              <input className="campo mb-2" value={unita} maxLength={20} onChange={(e) => setUnita(e.target.value)} aria-label="Unità" />
              <div className="scorri-nascosto -mx-1 flex gap-2 overflow-x-auto px-1">
                {UNITA.map((u) => (
                  <Chip key={u} attivo={unita === u} onClick={() => setUnita(u)}>
                    {u}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <Etichetta>Obiettivo al giorno</Etichetta>
              <Stepper etichetta="Obiettivo al giorno" valore={obiettivo} onCambia={setObiettivo} min={1} max={10000} passo={passo} unita={unita} />
            </div>
            <div>
              <Etichetta aiuto="Quanto aggiunge ogni tocco">Passo del +</Etichetta>
              <div className="flex flex-wrap gap-2">
                {[1, 5, 10, 15, 30].map((p) => (
                  <Chip key={p} attivo={passo === p} onClick={() => setPasso(p)}>
                    +{p}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        <Etichetta>Quando</Etichetta>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Quando">
          {(
            [
              ['una-volta', 'Una volta'],
              ['ogni-giorno', 'Ogni giorno'],
              ['giorni', 'Alcuni giorni'],
              ['volte-settimana', 'X volte a settimana'],
            ] as Array<[TipoRic, string]>
          ).map(([v, testo]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={tipoRic === v}
              onClick={() => setTipoRic(v)}
              className={`min-h-12 rounded-xl border-[1.5px] px-3 text-[15px] font-semibold transition-colors ${
                tipoRic === v ? 'border-inchiostro bg-inchiostro text-fondo' : 'border-filo bg-superficie text-inchiostro active:bg-premuto'
              }`}
            >
              {testo}
            </button>
          ))}
        </div>
        <div className="mt-3">
          {tipoRic === 'una-volta' && (
            <div className="flex flex-wrap gap-2">
              <Chip attivo={data === oggi} onClick={() => setData(oggi)}>
                Oggi
              </Chip>
              <Chip attivo={data === aggiungiGiorni(oggi, 1)} onClick={() => setData(aggiungiGiorni(oggi, 1))}>
                Domani
              </Chip>
              <input type="date" aria-label="Data" className="campo w-auto flex-1" value={data} min={iniziato ? oggi : undefined} onChange={(e) => e.target.value && setData(e.target.value)} />
            </div>
          )}
          {tipoRic === 'giorni' && (
            <div className="flex justify-between gap-1.5" role="group" aria-label="Giorni della settimana">
              {GIORNI.map(({ g, breve, nome }) => {
                const on = giorni.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    aria-label={nome}
                    onClick={() => setGiorni(on ? giorni.filter((x) => x !== g) : [...giorni, g])}
                    className={`grid size-11 place-items-center rounded-full text-[15px] font-semibold transition-colors ${on ? 'bg-inchiostro text-fondo' : 'bg-superficie-2 text-tenue'}`}
                  >
                    {breve}
                  </button>
                );
              })}
            </div>
          )}
          {tipoRic === 'volte-settimana' && (
            <div>
              <Stepper etichetta="Volte a settimana" valore={volte} onCambia={setVolte} min={1} max={7} unita={volte === 1 ? 'volta a settimana' : 'volte a settimana'} />
              <p className="mt-2 text-[14px] leading-snug text-tenue">
                Scegli tu i giorni. Diventa richiesto solo quando i giorni rimasti nella settimana sono quelli che mancano.
              </p>
            </div>
          )}
        </div>
        {tipoRic !== 'una-volta' && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <Etichetta htmlFor="dal">Dal</Etichetta>
              <input id="dal" type="date" className="campo" value={dal} disabled={iniziato} onChange={(e) => e.target.value && setDal(e.target.value)} />
            </div>
            <div>
              <Etichetta htmlFor="al" aiuto="facoltativo">Fino al</Etichetta>
              <input id="al" type="date" className="campo" value={dataFine} min={dal} onChange={(e) => setDataFine(e.target.value)} />
            </div>
          </div>
        )}
        {task && iniziato && (
          <p className="mt-2 text-[13.5px] leading-snug text-tenue">
            Le modifiche a quando e quanto valgono da oggi: i giorni passati restano come erano.
          </p>
        )}
      </div>

      {!(tipo === 'contatore' && unitaMinuti) && (
        <div>
          <Etichetta aiuto="per le statistiche del tempo">{tipo === 'contatore' ? `Minuti per ${unita || 'unità'}` : 'Durata stimata'}</Etichetta>
          <div className="scorri-nascosto -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Chip attivo={durata === undefined} onClick={() => setDurata(undefined)}>
              Nessuna
            </Chip>
            {DURATE.map((d) => (
              <Chip key={d} attivo={durata === d} onClick={() => setDurata(d)}>
                {d < 60 ? `${d} min` : d % 60 === 0 ? `${d / 60} h` : `${Math.floor(d / 60)} h ${d % 60}`}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div>
        <Etichetta>Priorità</Etichetta>
        <Segmentato
          etichetta="Priorità"
          valore={String(priorita) as '1' | '2' | '3'}
          onCambia={(v) => setPriorita(Number(v) as Priorita)}
          opzioni={[
            { valore: '1', testo: 'Alta' },
            { valore: '2', testo: 'Normale' },
            { valore: '3', testo: 'Bassa' },
          ]}
        />
      </div>

      <div className="rounded-2xl bg-superficie-2/60 px-4">
        <Interruttore
          attivo={essenziale}
          onCambia={setEssenziale}
          etichetta="Essenziale"
          descrizione={
            essenziale && essenzialiAltri >= 3
              ? `Hai già ${essenzialiAltri} essenziali: nel Giorno minimo ne bastano 3.`
              : 'Nei giorni in cui sei a pezzi, il Giorno minimo mostra solo gli essenziali.'
          }
        />
      </div>

      {argomenti.length > 0 && (
        <div>
          <Etichetta htmlFor="argomento" aiuto="facoltativo">Argomento di Curiosità</Etichetta>
          <select id="argomento" className="campo" value={argomentoId} onChange={(e) => setArgomentoId(e.target.value)}>
            <option value="">Nessuno</option>
            {argomenti
              .filter((a) => a.stato !== 'completato' || a.id === argomentoId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.titolo}
                </option>
              ))}
          </select>
        </div>
      )}

      <div>
        <Etichetta htmlFor="nota" aiuto="facoltativa">Nota</Etichetta>
        <textarea id="nota" className="campo min-h-20 resize-none" value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} placeholder="Un dettaglio che ti serve ricordare" />
      </div>

      <Pulsante type="submit" pieno disabled={!valido || salvando}>
        {task ? 'Salva modifiche' : 'Aggiungi task'}
      </Pulsante>

      {task && (
        <Pulsante
          variante="secondario"
          pieno
          icona="archivio"
          onClick={async () => {
            if (task.archiviato) await ripristina(repo, task);
            else await archivia(repo, task, oggi);
            onFatto();
          }}
        >
          {task.archiviato ? 'Ripristina' : 'Archivia'}
        </Pulsante>
      )}
    </form>
  );
}
