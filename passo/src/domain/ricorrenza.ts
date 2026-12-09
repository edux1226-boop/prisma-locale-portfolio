import { giornoSettimana, type GiornoKey } from './giorno';
import type { Area, Revisione, Ricorrenza, Task } from './tipi';

/** La revisione valida nel giorno `g`, o `undefined` se il task non esisteva ancora. */
export function revisioneIn(task: Task, g: GiornoKey): Revisione | undefined {
  let trovata: Revisione | undefined;
  for (const r of task.revisioni) {
    if (r.dal <= g) trovata = r;
    else break;
  }
  return trovata;
}

export function revisioneCorrente(task: Task): Revisione {
  const r = task.revisioni[task.revisioni.length - 1];
  if (!r) throw new Error(`Task senza revisioni: ${task.id}`);
  return r;
}

export function dataInizio(task: Task): GiornoKey {
  return task.revisioni[0]?.dal ?? task.creatoIl.slice(0, 10);
}

/** Il task esiste ed è attivo nel giorno (non archiviato, area attiva, entro la data di fine). */
export function attivoIn(
  task: Task,
  g: GiornoKey,
  area?: Area,
): Revisione | undefined {
  const rev = revisioneIn(task, g);
  if (!rev) return undefined;
  if (task.archiviatoIl && g >= task.archiviatoIl) return undefined;
  if (task.archiviato && !task.archiviatoIl) return undefined;
  if (area?.archiviataIl && g >= area.archiviataIl) return undefined;
  if (rev.dataFine && g > rev.dataFine) return undefined;
  return rev;
}

export function isFlessibile(r: Ricorrenza): r is { tipo: 'volte-settimana'; volte: number } {
  return r.tipo === 'volte-settimana';
}

/** Previsto da una ricorrenza a giorni fissi (le flessibili si valutano a settimana). */
export function previstoFisso(r: Ricorrenza, g: GiornoKey): boolean {
  switch (r.tipo) {
    case 'una-volta':
      return r.data === g;
    case 'ogni-giorno':
      return true;
    case 'giorni':
      return r.giorni.includes(giornoSettimana(g));
    case 'volte-settimana':
      return false;
  }
}

export function ricorrente(r: Ricorrenza): boolean {
  return r.tipo !== 'una-volta';
}

const NOMI_GIORNI = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];

/** Descrizione breve in italiano: "Ogni giorno", "Lun, mer, ven", "3 volte a settimana". */
export function descriviRicorrenza(r: Ricorrenza): string {
  switch (r.tipo) {
    case 'una-volta':
      return 'Una volta';
    case 'ogni-giorno':
      return 'Ogni giorno';
    case 'giorni': {
      const g = [...r.giorni].sort((a, b) => a - b);
      if (g.length === 7) return 'Ogni giorno';
      if (g.join() === '1,2,3,4,5') return 'Dal lunedì al venerdì';
      if (g.join() === '6,7') return 'Nel weekend';
      const s = g.map((x) => NOMI_GIORNI[x - 1]).join(', ');
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    case 'volte-settimana':
      return r.volte === 1 ? '1 volta a settimana' : `${r.volte} volte a settimana`;
  }
}

/**
 * Applica una modifica di "quando/quanto" a partire dal giorno `dal`:
 * le revisioni precedenti restano intatte, quella dello stesso giorno viene sostituita.
 * Così modificare un task non riscrive mai lo storico.
 */
export function conNuovaRevisione(task: Task, nuova: Revisione): Revisione[] {
  const prima = task.revisioni.filter((r) => r.dal < nuova.dal);
  // Se il task nasce dopo `dal` (es. creato per domani), la nuova revisione lo sostituisce.
  return [...prima, nuova];
}

export function stessaRevisione(a: Revisione, b: Omit<Revisione, 'dal'>): boolean {
  return (
    JSON.stringify(a.ricorrenza) === JSON.stringify(b.ricorrenza) &&
    a.obiettivo === b.obiettivo &&
    (a.durataStimataMin ?? null) === (b.durataStimataMin ?? null) &&
    (a.dataFine ?? null) === (b.dataFine ?? null)
  );
}
