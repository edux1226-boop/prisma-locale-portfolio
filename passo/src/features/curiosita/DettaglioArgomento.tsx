import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { giornoADate, type GiornoKey } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { calcolaGiorno } from '../../domain/piano';
import { oreMinuti } from '../../domain/testo';
import type { Argomento, Risorsa, SessioneStudio, StatoArgomento, Task } from '../../domain/tipi';
import { CampoData, Intestazione, Pulsante, Segmentato, Stepper, Vuoto } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { ChiediAClaude } from './ChiediAClaude';
import { qui } from '../../app/percorso';

export const STATI: Array<{ valore: StatoArgomento; testo: string }> = [
  { valore: 'da-iniziare', testo: 'Da iniziare' },
  { valore: 'in-corso', testo: 'In corso' },
  { valore: 'in-pausa', testo: 'In pausa' },
  { valore: 'completato', testo: 'Fatto' },
];

const giornoBreve = (g: GiornoKey) => format(giornoADate(g), 'd MMM', { locale: it });

/** Legge l'argomento dal database e applica la modifica: i campi salvati in automatico non si pestano i piedi. */
async function aggiorna(repo: ReturnType<typeof useRepo>, id: string, patch: Partial<Argomento>) {
  const a = (await repo.argomenti()).find((x) => x.id === id);
  if (a) await repo.salvaArgomento({ ...a, ...patch, aggiornatoIl: adessoIso() });
}

/** Area testo che si salva da sola mentre scrivi. */
function CampoAuto({ id, campo, valore, etichetta, segnaposto, righe = 3 }: { id: string; campo: 'perche' | 'note' | 'cosaHoImparato'; valore: string; etichetta: string; segnaposto: string; righe?: number }) {
  const repo = useRepo();
  const [testo, setTesto] = useState(valore);
  const timer = useRef<number | undefined>(undefined);
  const salva = (v: string) => {
    window.clearTimeout(timer.current);
    void aggiorna(repo, id, { [campo]: v });
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[14px] font-semibold text-tenue">{etichetta}</span>
      <textarea
        id={`campo-${campo}`}
        className="campo h-auto resize-none py-3 leading-relaxed [field-sizing:content]"
        rows={righe}
        value={testo}
        placeholder={segnaposto}
        onChange={(e) => {
          setTesto(e.target.value);
          window.clearTimeout(timer.current);
          const v = e.target.value;
          timer.current = window.setTimeout(() => salva(v), 700);
        }}
        onBlur={() => salva(testo)}
      />
    </label>
  );
}

function nomeRisorsa(r: Risorsa): string {
  if (r.titolo?.trim()) return r.titolo;
  try {
    return new URL(r.url).hostname.replace(/^www\./, '');
  } catch {
    return r.url;
  }
}

export default function DettaglioArgomento({ id }: { id: string }) {
  const repo = useRepo();
  const { argomenti, sessioni, task, aree, oggi, indice } = useDati();
  const [, naviga] = useLocation();
  const a = argomenti.find((x) => x.id === id);
  const [claude, setClaude] = useState(false);
  const [tempoManuale, setTempoManuale] = useState(false);
  const [modifica, setModifica] = useState(false);
  const [nuovaRisorsa, setNuovaRisorsa] = useState('');
  const [tutte, setTutte] = useState(false);
  const [imparato, setImparato] = useState(false);
  const [versione, setVersione] = useState(0);

  if (!a) {
    return (
      <div>
        <Intestazione titolo="Argomento" indietro={() => naviga('/curiosita')} />
        <Vuoto icona="🔍" titolo="Argomento non trovato" testo="Forse è stato eliminato." azione={<Pulsante onClick={() => naviga('/curiosita')}>Torna a Curiosità</Pulsante>} />
      </div>
    );
  }

  const sue = sessioni.filter((s) => s.argomentoId === a.id).sort((x, y) => y.inizio.localeCompare(x.inizio));
  const minuti = sue.reduce((n, s) => n + s.minuti, 0);
  const collegato = a.taskId ? task.find((t) => t.id === a.taskId && !t.archiviato) : undefined;
  // Già in Oggi se un task collegato a questo argomento è previsto oggi.
  const collegatoOggi = calcolaGiorno(indice, oggi).voci.find((v) => v.task.argomentoId === a.id || v.task.id === collegato?.id)?.task;

  const cambiaStato = async (stato: StatoArgomento) => {
    const prima = a;
    const patch: Partial<Argomento> = { stato };
    if (stato === 'in-corso' && !a.dataInizio) patch.dataInizio = oggi;
    if (stato === 'completato') patch.dataFine = oggi;
    else patch.dataFine = undefined;
    await aggiorna(repo, a.id, patch);
    if (stato === 'completato') {
      mostraToast({ testo: 'Argomento portato a termine', annulla: () => repo.salvaArgomento(prima) });
      // Il momento giusto per scrivere cosa hai imparato è adesso: si può saltare.
      setImparato(true);
    }
  };

  const trasformaInTask = async () => {
    const area = aree.find((x) => x.id === 'area-curiosita' && !x.archiviata) ?? aree.find((x) => !x.archiviata && /curiosit/i.test(x.nome)) ?? aree.find((x) => !x.archiviata);
    if (!area) return;
    const adesso = adessoIso();
    const nuovo: Task = {
      id: nuovoId(),
      titolo: a.titolo,
      areaId: area.id,
      tipo: 'contatore',
      unita: 'min',
      passo: 15,
      priorita: 2,
      essenziale: false,
      argomentoId: a.id,
      ordine: Math.max(0, ...task.map((x) => x.ordine)) + 1,
      archiviato: false,
      creatoIl: adesso,
      aggiornatoIl: adesso,
      revisioni: [{ dal: oggi, ricorrenza: { tipo: 'una-volta', data: oggi }, obiettivo: 30, durataStimataMin: 1 }],
    };
    const prima = a;
    await repo.salvaTask(nuovo);
    await aggiorna(repo, a.id, { taskId: nuovo.id, ...(a.stato === 'da-iniziare' ? { stato: 'in-corso' as const, dataInizio: a.dataInizio ?? oggi } : {}) });
    mostraToast({
      testo: `In Oggi: 30 minuti su «${a.titolo}»`,
      annulla: async () => {
        await repo.salvaTask({ ...nuovo, archiviato: true, archiviatoIl: oggi });
        await repo.salvaArgomento(prima);
      },
    });
  };

  const aggiungiRisorsa = async () => {
    let url = nuovaRisorsa.trim();
    if (!url) return;
    if (!/^[a-z]+:\/\//i.test(url)) url = `https://${url}`;
    try {
      new URL(url);
    } catch {
      mostraToast({ testo: 'Questo non sembra un link' });
      return;
    }
    await aggiorna(repo, a.id, { risorse: [...a.risorse, { url }] });
    setNuovaRisorsa('');
  };

  const togliRisorsa = async (i: number) => {
    const prima = a.risorse;
    await aggiorna(repo, a.id, { risorse: a.risorse.filter((_, j) => j !== i) });
    mostraToast({ testo: 'Link tolto', annulla: () => aggiorna(repo, a.id, { risorse: prima }) });
  };

  const togliSessione = async (s: SessioneStudio) => {
    await repo.eliminaSessione(s.id);
    mostraToast({ testo: `Tolti ${s.minuti} min`, annulla: () => repo.aggiungiSessione(s) });
  };

  return (
    <div className="pb-8">
      <Intestazione
        titolo={a.titolo}
        sotto={a.demo ? 'Argomento demo' : undefined}
        indietro={() => naviga('/curiosita')}
        destra={
          <button type="button" onClick={() => setModifica(true)} aria-label="Altre azioni sull'argomento" className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
            <Icona nome="puntini" dimensione={20} />
          </button>
        }
      />
      <div className="space-y-5 px-4">
        <Segmentato piccolo etichetta="Stato" valore={a.stato} onCambia={(s) => void cambiaStato(s)} opzioni={STATI} />

        <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="titolo-display text-[30px] tabular-nums">{oreMinuti(minuti)}</p>
            <p className="text-right text-[13.5px] text-tenue">
              {sue.length === 0 ? 'nessuna sessione' : `${sue.length} ${sue.length === 1 ? 'sessione' : 'sessioni'} · ultima ${giornoBreve(sue[0]!.giorno)}`}
            </p>
          </div>
          <Pulsante pieno className="mt-3" icona="timer" onClick={() => naviga(`/curiosita/timer?argomento=${a.id}`)}>
            Avvia il timer
          </Pulsante>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setClaude(true)} className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-superficie px-3.5 text-left text-[14.5px] leading-tight font-semibold active:bg-premuto">
            <Icona nome="curiosita" dimensione={20} className="shrink-0" />
            Chiedi a Claude
          </button>
          {collegatoOggi ? (
            <a href={qui('/')} className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-superficie px-3.5 text-[14px] leading-tight active:bg-premuto">
              <Icona nome="spunta" dimensione={20} className="shrink-0 text-tenue" />
              <span>
                <span className="block font-semibold">Già in Oggi</span>
                <span className="text-tenue">{collegatoOggi.titolo}</span>
              </span>
            </a>
          ) : (
            <button type="button" onClick={() => void trasformaInTask()} className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-superficie px-3.5 text-left text-[14.5px] leading-tight font-semibold active:bg-premuto">
              <Icona nome="calendarioPiu" dimensione={20} className="shrink-0" />
              Mettilo in Oggi
            </button>
          )}
        </div>

        <CampoAuto key={`p-${a.id}`} id={a.id} campo="perche" valore={a.perche} etichetta="Perché mi interessa" segnaposto="Cosa ti ha fatto venire la curiosità?" righe={2} />
        <CampoAuto key={`n-${a.id}`} id={a.id} campo="note" valore={a.note} etichetta="Note" segnaposto="Appunti, domande aperte, da dove partire" righe={4} />

        <section>
          <h2 className="mb-1.5 px-1 text-[14px] font-semibold text-tenue">Link e risorse</h2>
          {a.risorse.length > 0 && (
            <ul className="mb-2 divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
              {a.risorse.map((r, i) => (
                <li key={`${r.url}-${i}`} className="flex items-center gap-2 pl-4">
                  <Icona nome="link" dimensione={17} className="shrink-0 text-tenue" />
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-h-12 min-w-0 flex-1 truncate py-3 text-[15px] font-semibold underline-offset-2 active:underline">
                    {nomeRisorsa(r)}
                  </a>
                  <button type="button" onClick={() => void togliRisorsa(i)} aria-label={`Togli ${nomeRisorsa(r)}`} className="grid size-12 shrink-0 place-items-center text-tenue active:bg-premuto">
                    <Icona nome="chiudi" dimensione={17} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void aggiungiRisorsa();
            }}
          >
            <input className="campo flex-1" type="url" inputMode="url" placeholder="Incolla un link" value={nuovaRisorsa} onChange={(e) => setNuovaRisorsa(e.target.value)} aria-label="Nuovo link" />
            <Pulsante type="submit" variante="secondario" disabled={!nuovaRisorsa.trim()}>
              Aggiungi
            </Pulsante>
          </form>
        </section>

        <CampoAuto
          key={`c-${a.id}-${versione}`}
          id={a.id}
          campo="cosaHoImparato"
          valore={a.cosaHoImparato}
          etichetta="Cosa ho imparato"
          segnaposto="Due o tre righe con parole tue: è il modo migliore per ricordarle."
          righe={4}
        />

        {sue.length > 0 && (
          <section>
            <h2 className="mb-1.5 px-1 text-[14px] font-semibold text-tenue">Sessioni</h2>
            <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
              {(tutte ? sue : sue.slice(0, 5)).map((s) => (
                <li key={s.id} className="flex items-center gap-3 pl-4">
                  <span className="min-w-0 flex-1 py-3 text-[15px]">
                    <span className="font-semibold tabular-nums">{oreMinuti(s.minuti)}</span>
                    <span className="text-tenue">
                      {' · '}
                      {format(new Date(s.inizio), 'EEE d MMM', { locale: it })}
                      {s.origine === 'manuale' ? ' · a mano' : ''}
                    </span>
                  </span>
                  <button type="button" onClick={() => void togliSessione(s)} aria-label={`Togli la sessione di ${s.minuti} minuti`} className="grid size-12 shrink-0 place-items-center text-tenue active:bg-premuto">
                    <Icona nome="cestino" dimensione={17} />
                  </button>
                </li>
              ))}
            </ul>
            {sue.length > 5 && !tutte && (
              <button type="button" onClick={() => setTutte(true)} className="mt-1 min-h-11 px-1 text-[14.5px] font-semibold text-tenue">
                Mostra tutte le {sue.length} sessioni
              </button>
            )}
          </section>
        )}
      </div>

      <ChiediAClaude aperto={claude} onChiudi={() => setClaude(false)} argomentoId={a.id} />
      <Foglio aperto={tempoManuale} onChiudi={() => setTempoManuale(false)} titolo="Aggiungi tempo">
        {tempoManuale && <TempoManuale argomento={a} oggi={oggi} onChiudi={() => setTempoManuale(false)} />}
      </Foglio>
      <Foglio aperto={imparato} onChiudi={() => setImparato(false)} titolo="Cosa hai imparato?">
        {imparato && (
          <ScriviImparato
            argomento={a}
            onChiudi={(salvato) => {
              setImparato(false);
              if (salvato) setVersione((v) => v + 1);
            }}
          />
        )}
      </Foglio>
      <Foglio aperto={modifica} onChiudi={() => setModifica(false)} titolo="Argomento">
        {modifica && (
          <ModificaArgomento
            argomento={a}
            sessioni={sue}
            onTempoManuale={() => {
              setModifica(false);
              setTempoManuale(true);
            }}
            onChiudi={() => setModifica(false)}
            onEliminato={() => {
              setModifica(false);
              naviga('/curiosita');
            }}
          />
        )}
      </Foglio>
    </div>
  );
}

function TempoManuale({ argomento, oggi, onChiudi }: { argomento: Argomento; oggi: GiornoKey; onChiudi: () => void }) {
  const repo = useRepo();
  const [minuti, setMinuti] = useState(30);
  const [giorno, setGiorno] = useState(oggi);
  const salva = async () => {
    const s: SessioneStudio = { id: nuovoId(), argomentoId: argomento.id, giorno, inizio: new Date().toISOString(), minuti, origine: 'manuale' };
    if (giorno !== oggi) s.inizio = `${giorno}T12:00:00`;
    await repo.aggiungiSessione(s);
    if (argomento.stato === 'da-iniziare') await aggiorna(repo, argomento.id, { stato: 'in-corso', dataInizio: argomento.dataInizio ?? giorno });
    mostraToast({ testo: `+${oreMinuti(minuti)} su «${argomento.titolo}»`, annulla: () => repo.eliminaSessione(s.id) });
    onChiudi();
  };
  return (
    <div className="space-y-4 pb-2">
      <p className="text-[14.5px] leading-snug text-tenue">Per il tempo passato senza timer: un video, un libro, una chiacchierata.</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15.5px] font-semibold">Minuti</span>
        <Stepper etichetta="Minuti" valore={minuti} onCambia={setMinuti} min={5} max={480} passo={5} />
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Quando</span>
        <CampoData etichetta="Giorno" valore={giorno} max={oggi} onCambia={setGiorno} />
      </label>
      <Pulsante pieno onClick={() => void salva()}>
        Aggiungi {oreMinuti(minuti)}
      </Pulsante>
    </div>
  );
}

function ScriviImparato({ argomento, onChiudi }: { argomento: Argomento; onChiudi: (salvato: boolean) => void }) {
  const repo = useRepo();
  const [testo, setTesto] = useState(argomento.cosaHoImparato);
  return (
    <div className="space-y-4 pb-2">
      <p className="text-[14.5px] leading-snug text-tenue">Due o tre righe con parole tue, finché è fresco. Finiscono in «Cosa ho imparato».</p>
      <textarea
        className="campo h-auto resize-none py-3 leading-relaxed [field-sizing:content]"
        rows={5}
        autoFocus
        value={testo}
        onChange={(e) => setTesto(e.target.value)}
        aria-label="Cosa hai imparato"
        placeholder={`Su «${argomento.titolo}» adesso so che…`}
      />
      <div className="flex gap-2">
        <Pulsante variante="secondario" className="flex-1" onClick={() => onChiudi(false)}>
          Più tardi
        </Pulsante>
        <Pulsante
          className="flex-1"
          disabled={!testo.trim()}
          onClick={() => void aggiorna(repo, argomento.id, { cosaHoImparato: testo.trim() }).then(() => onChiudi(true))}
        >
          Salva
        </Pulsante>
      </div>
    </div>
  );
}

function ModificaArgomento({
  argomento,
  sessioni,
  onChiudi,
  onEliminato,
  onTempoManuale,
}: {
  argomento: Argomento;
  sessioni: SessioneStudio[];
  onChiudi: () => void;
  onEliminato: () => void;
  onTempoManuale: () => void;
}) {
  const repo = useRepo();
  const [titolo, setTitolo] = useState(argomento.titolo);
  const [conferma, setConferma] = useState(false);
  const elimina = async () => {
    await repo.eliminaArgomento(argomento.id);
    mostraToast({
      testo: `«${argomento.titolo}» eliminato`,
      annulla: async () => {
        await repo.salvaArgomento(argomento);
        for (const s of sessioni) await repo.aggiungiSessione(s);
      },
      durata: 5000,
    });
    onEliminato();
  };
  return (
    <div className="space-y-4 pb-2">
      <button type="button" onClick={onTempoManuale} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-superficie-2 px-4 text-left active:bg-filo">
        <Icona nome="piu" dimensione={20} />
        <span className="flex-1">
          <span className="block text-[15.5px] font-semibold">Aggiungi tempo a mano</span>
          <span className="text-[13px] text-tenue">Un video, un libro, una chiacchierata senza timer</span>
        </span>
      </button>
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Titolo</span>
        <input className="campo" value={titolo} onChange={(e) => setTitolo(e.target.value)} maxLength={80} />
      </label>
      <Pulsante
        pieno
        disabled={!titolo.trim() || titolo.trim() === argomento.titolo}
        onClick={() => void aggiorna(repo, argomento.id, { titolo: titolo.trim() }).then(onChiudi)}
      >
        Salva il titolo
      </Pulsante>
      {conferma ? (
        <div className="rounded-2xl bg-superficie-2 p-4">
          <p className="text-[15px] leading-snug">
            Elimino «{argomento.titolo}» con le sue {sessioni.length} sessioni ({oreMinuti(sessioni.reduce((n, s) => n + s.minuti, 0))})? I minuti già finiti nei task restano.
          </p>
          <div className="mt-3 flex gap-2">
            <Pulsante variante="secondario" className="flex-1" onClick={() => setConferma(false)}>
              Annulla
            </Pulsante>
            <Pulsante variante="pericolo" className="flex-1" onClick={() => void elimina()}>
              Elimina
            </Pulsante>
          </div>
        </div>
      ) : (
        <Pulsante pieno variante="fantasma" className="text-errore" icona="cestino" onClick={() => setConferma(true)}>
          Elimina l'argomento
        </Pulsante>
      )}
    </div>
  );
}
