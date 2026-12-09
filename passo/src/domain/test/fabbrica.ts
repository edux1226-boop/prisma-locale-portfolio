import { creaIndice, type DatiCalcolo, type OpzioniCalcolo } from '../piano';
import type { Area, Eccezione, Log, Pausa, Revisione, Ricorrenza, Task } from '../tipi';

let seq = 0;
export const id = (p = 'x') => `${p}${++seq}`;

export const OPZ: OpzioniCalcolo = {
  primoGiornoSettimana: 1,
  sogliaSerie: 60,
  giorniMinimi: [],
  fineGiornataMin: 240,
  fuso: 'Europe/Rome',
};

export const AREA: Area = {
  id: 'a1', nome: 'Studio', emoji: '📚', colore: 'indaco', ordine: 0, archiviata: false,
  creatoIl: '2026-01-01T00:00:00Z', aggiornatoIl: '2026-01-01T00:00:00Z',
};

export function task(p: Partial<Task> & { ricorrenza?: Ricorrenza; dal?: string; obiettivo?: number; revisioni?: Revisione[] } = {}): Task {
  const { ricorrenza = { tipo: 'ogni-giorno' }, dal = '2026-11-02', obiettivo = 1, ...resto } = p;
  return {
    id: id('t'), titolo: 'Task', areaId: 'a1', tipo: obiettivo > 1 ? 'contatore' : 'check', passo: 1, priorita: 2,
    essenziale: false, ordine: 0, archiviato: false,
    creatoIl: `${dal}T10:00:00Z`, aggiornatoIl: `${dal}T10:00:00Z`,
    revisioni: [{ dal, ricorrenza, obiettivo }],
    ...resto,
  };
}

/** Log registrato in diretta alle 18:00 (ora italiana) del giorno. */
export function log(t: Task, giorno: string, quantita = 1, p: Partial<Log> = {}): Log {
  return { id: id('l'), taskId: t.id, giorno, quantita, timestamp: `${giorno}T17:00:00Z`, aPosteriori: false, ...p };
}

export function salto(t: Task, giorno: string, motivo?: string): Eccezione {
  return { id: id('e'), taskId: t.id, giorno, tipo: 'salto', motivo, creatoIl: `${giorno}T10:00:00Z` };
}

export function aggiunta(t: Task, giorno: string): Eccezione {
  return { id: id('e'), taskId: t.id, giorno, tipo: 'aggiunta', creatoIl: `${giorno}T10:00:00Z` };
}

export function pausa(dal: string, al?: string): Pausa {
  return { id: id('p'), dal, al, creatoIl: `${dal}T10:00:00Z`, aggiornatoIl: `${dal}T10:00:00Z` };
}

export function indice(p: Partial<Omit<DatiCalcolo, 'opzioni'>> & { opzioni?: Partial<OpzioniCalcolo> } = {}) {
  return creaIndice({
    task: [], aree: [AREA], log: [], eccezioni: [], pause: [], diario: [],
    ...p,
    opzioni: { ...OPZ, ...p.opzioni },
  });
}
