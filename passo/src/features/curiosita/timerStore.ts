/**
 * Lo stato del timer vive fuori da React e in localStorage: sopravvive a un cambio di pagina,
 * a un ricaricamento e alla chiusura dell'app. Il conteggio usa istanti, non tick.
 */
import { useSyncExternalStore } from 'react';
import type { StatoTimer } from '../../domain/timer';

const CHIAVE = 'passo:timer';
const ascolti = new Set<() => void>();

function leggi(): StatoTimer | null {
  try {
    const s = localStorage.getItem(CHIAVE);
    if (!s) return null;
    const v = JSON.parse(s) as StatoTimer;
    return typeof v?.durataMs === 'number' && typeof v.fase === 'string' ? v : null;
  } catch {
    return null;
  }
}

let stato: StatoTimer | null = typeof localStorage === 'undefined' ? null : leggi();

export function leggiTimer(): StatoTimer | null {
  return stato;
}

export function scriviTimer(s: StatoTimer | null) {
  stato = s;
  try {
    if (s) localStorage.setItem(CHIAVE, JSON.stringify(s));
    else localStorage.removeItem(CHIAVE);
  } catch {
    /* spazio pieno o modalità privata: il timer funziona lo stesso finché la pagina è aperta */
  }
  ascolti.forEach((f) => f());
}

function iscrivi(f: () => void) {
  ascolti.add(f);
  return () => {
    ascolti.delete(f);
  };
}

export function useTimer(): StatoTimer | null {
  return useSyncExternalStore(iscrivi, leggiTimer, () => null);
}
