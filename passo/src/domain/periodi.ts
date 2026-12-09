/**
 * I periodi delle statistiche: settimana, mese, anno, da sempre o personalizzato,
 * con lo spostamento avanti/indietro e un'etichetta leggibile.
 */
import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import {
  aggiungiGiorni,
  aggiungiMesi,
  fineAnno,
  fineMese,
  fineSettimana,
  giornoADate,
  inizioAnno,
  inizioMese,
  inizioSettimana,
  minGiorno,
  type GiornoKey,
  type GiornoSettimana,
} from './giorno';
import type { Periodo } from './statistiche';

export type TipoPeriodo = 'settimana' | 'mese' | 'anno' | 'sempre' | 'personalizzato';

export interface SceltaPeriodo {
  tipo: TipoPeriodo;
  /** Un giorno qualsiasi dentro il periodo (per settimana, mese, anno). */
  riferimento: GiornoKey;
  /** Solo per "personalizzato". */
  da?: GiornoKey;
  a?: GiornoKey;
}

export function periodoDi(s: SceltaPeriodo, oggi: GiornoKey, primoGiorno: GiornoKey | null, primo: GiornoSettimana = 1): Periodo {
  switch (s.tipo) {
    case 'settimana': {
      const da = inizioSettimana(s.riferimento, primo);
      return { da, a: fineSettimana(da, primo) };
    }
    case 'mese':
      return { da: inizioMese(s.riferimento), a: fineMese(s.riferimento) };
    case 'anno':
      return { da: inizioAnno(s.riferimento), a: fineAnno(s.riferimento) };
    case 'sempre':
      return { da: primoGiorno && primoGiorno <= oggi ? primoGiorno : oggi, a: oggi };
    case 'personalizzato': {
      const da = s.da ?? aggiungiGiorni(oggi, -29);
      const a = s.a ?? oggi;
      return da <= a ? { da, a } : { da: a, a: da };
    }
  }
}

/** Sposta il periodo di uno (in avanti con +1). "Sempre" e "personalizzato" non si spostano. */
export function sposta(s: SceltaPeriodo, verso: 1 | -1): SceltaPeriodo {
  switch (s.tipo) {
    case 'settimana':
      return { ...s, riferimento: aggiungiGiorni(s.riferimento, 7 * verso) };
    case 'mese':
      return { ...s, riferimento: aggiungiMesi(inizioMese(s.riferimento), verso) };
    case 'anno':
      return { ...s, riferimento: aggiungiMesi(inizioAnno(s.riferimento), 12 * verso) };
    default:
      return s;
  }
}

export function puoSpostare(s: SceltaPeriodo, verso: 1 | -1, oggi: GiornoKey, primoGiorno: GiornoKey | null, primo: GiornoSettimana = 1): boolean {
  if (s.tipo === 'sempre' || s.tipo === 'personalizzato') return false;
  const p = periodoDi(sposta(s, verso), oggi, primoGiorno, primo);
  if (verso === 1) return p.da <= oggi;
  return !!primoGiorno && p.a >= primoGiorno;
}

const f = (g: GiornoKey, fmt: string) => format(giornoADate(g), fmt, { locale: it });

/** "Questa settimana", "1–7 dicembre", "Dicembre 2026", "2026", "Da sempre", "3 nov – 9 dic". */
export function etichettaPeriodo(s: SceltaPeriodo, p: Periodo, oggi: GiornoKey): string {
  switch (s.tipo) {
    case 'settimana': {
      if (p.da <= oggi && oggi <= p.a) return 'Questa settimana';
      const stessoMese = p.da.slice(0, 7) === p.a.slice(0, 7);
      return stessoMese ? `${f(p.da, 'd')}–${f(p.a, 'd MMMM')}` : `${f(p.da, 'd MMM')} – ${f(p.a, 'd MMM')}`;
    }
    case 'mese': {
      const t = f(p.da, 'MMMM yyyy');
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
    case 'anno':
      return p.da.slice(0, 4);
    case 'sempre':
      return 'Da sempre';
    case 'personalizzato':
      return p.da.slice(0, 4) === p.a.slice(0, 4) ? `${f(p.da, 'd MMM')} – ${f(p.a, 'd MMM yyyy')}` : `${f(p.da, 'd MMM yyyy')} – ${f(p.a, 'd MMM yyyy')}`;
  }
}

/** Il nome del periodo con cui si confronta: "la settimana scorsa", "novembre", "il 2025". */
export function etichettaConfronto(s: SceltaPeriodo, prec: Periodo, oggi: GiornoKey): string | null {
  switch (s.tipo) {
    case 'settimana':
      return 'la settimana prima';
    case 'mese':
      return f(prec.da, 'MMMM');
    case 'anno':
      return `il ${prec.da.slice(0, 4)}`;
    case 'personalizzato':
      return 'il periodo prima';
    case 'sempre':
      return null;
  }
  void oggi;
}

/** Il periodo è ancora in corso? Allora il confronto usa solo la parte già trascorsa. */
export function inCorso(p: Periodo, oggi: GiornoKey): boolean {
  return p.da <= oggi && oggi < p.a;
}

export const fineEffettiva = (p: Periodo, oggi: GiornoKey) => minGiorno(p.a, oggi);
