import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { aggiungiGiorni, giornoLogico, type GiornoKey } from '../domain/giorno';
import { creaIndice, type Indice, type OpzioniCalcolo } from '../domain/piano';
import type {
  Area, Argomento, DiarioGiorno, Eccezione, FraseMia, FrasePreferita, Impostazioni, Log, Pausa,
  SessioneStudio, Task, Template, TraguardoSbloccato,
} from '../domain/tipi';
import type { Lettura, Repository } from './repository';

const RepoContext = createContext<Repository | null>(null);

export function useRepo(): Repository {
  const r = useContext(RepoContext);
  if (!r) throw new Error('Repository non disponibile');
  return r;
}

/** Sottoscrive una query osservabile del repository. `undefined` finché non arriva il primo dato. */
export function useOsserva<T>(query: (r: Lettura) => Promise<T>, deps: unknown[]): T | undefined {
  const repo = useRepo();
  const [stato, setStato] = useState<{ deps: unknown[]; valore: T } | undefined>();
  useEffect(() => {
    const sub = repo.osserva(query).subscribe((valore) => setStato({ deps, valore }));
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, ...deps]);
  // Mai mostrare il dato di una query precedente con dipendenze diverse.
  if (!stato || stato.deps.length !== deps.length || stato.deps.some((d, i) => !Object.is(d, deps[i]))) return undefined;
  return stato.valore;
}

export interface Struttura {
  impostazioni: Impostazioni;
  aree: Area[];
  task: Task[];
  eccezioni: Eccezione[];
  pause: Pausa[];
  diario: DiarioGiorno[];
  template: Template[];
  argomenti: Argomento[];
  sessioni: SessioneStudio[];
  frasiMie: FraseMia[];
  preferite: FrasePreferita[];
  traguardi: TraguardoSbloccato[];
}

export interface Dati extends Struttura {
  log: Log[];
  oggi: GiornoKey;
  opzioni: OpzioniCalcolo;
  indice: Indice;
}

const DatiContext = createContext<Dati | null>(null);

export function useDati(): Dati {
  const d = useContext(DatiContext);
  if (!d) throw new Error('Dati non ancora pronti');
  return d;
}

/** Ricalcola il giorno logico ogni 30 secondi e quando l'app torna in primo piano. */
function useGiornoLogico(imp: Impostazioni | undefined): GiornoKey | undefined {
  const [ora, setOra] = useState(() => Date.now());
  useEffect(() => {
    const agg = () => setOra(Date.now());
    const id = window.setInterval(agg, 30_000);
    document.addEventListener('visibilitychange', agg);
    window.addEventListener('focus', agg);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', agg);
      window.removeEventListener('focus', agg);
    };
  }, []);
  return useMemo(
    () => (imp ? giornoLogico(new Date(ora), { fineGiornataMin: imp.fineGiornataMin, fuso: imp.fuso }) : undefined),
    [imp, ora],
  );
}

/**
 * Carica i dati in tre gruppi osservati separatamente: la struttura (piccola), i log
 * recenti e i log storici. Un tocco su "+" fa ricaricare solo i log recenti, non anni
 * di storico: l'app resta istantanea anche con molti dati.
 */
export function DatiProvider({ repo, children, attesa }: { repo: Repository; children: ReactNode; attesa: ReactNode }) {
  return (
    <RepoContext.Provider value={repo}>
      <DatiInterni attesa={attesa}>{children}</DatiInterni>
    </RepoContext.Provider>
  );
}

function DatiInterni({ children, attesa }: { children: ReactNode; attesa: ReactNode }) {
  const [soglia] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 75);
    return d.toISOString().slice(0, 10);
  });

  const struttura = useOsserva<Struttura>(
    async (r) => {
      const [impostazioni, aree, task, eccezioni, pause, diario, template, argomenti, sessioni, frasiMie, preferite, traguardi] =
        await Promise.all([
          r.impostazioni(), r.aree(), r.task(), r.eccezioni(), r.pause(), r.diario(), r.template(),
          r.argomenti(), r.sessioni(), r.frasiMie(), r.frasiPreferite(), r.traguardi(),
        ]);
      return { impostazioni, aree, task, eccezioni, pause, diario, template, argomenti, sessioni, frasiMie, preferite, traguardi };
    },
    [],
  );
  const recenti = useOsserva((r) => r.log(soglia), [soglia]);
  const storici = useOsserva((r) => r.log(undefined, aggiungiGiorni(soglia, -1)), [soglia]);
  const oggi = useGiornoLogico(struttura?.impostazioni);

  const dati = useMemo<Dati | null>(() => {
    if (!struttura || !recenti || !storici || !oggi) return null;
    const imp = struttura.impostazioni;
    const opzioni: OpzioniCalcolo = {
      primoGiornoSettimana: imp.primoGiornoSettimana,
      sogliaSerie: imp.sogliaSerie,
      giorniMinimi: imp.giorniMinimi,
      fineGiornataMin: imp.fineGiornataMin,
      fuso: imp.fuso,
    };
    const log = storici.concat(recenti);
    const indice = creaIndice({
      task: struttura.task,
      aree: struttura.aree,
      log,
      eccezioni: struttura.eccezioni,
      pause: struttura.pause,
      diario: struttura.diario,
      opzioni,
    });
    return { ...struttura, log, oggi, opzioni, indice };
  }, [struttura, recenti, storici, oggi]);

  if (!dati) return <>{attesa}</>;
  return <DatiContext.Provider value={dati}>{children}</DatiContext.Provider>;
}
