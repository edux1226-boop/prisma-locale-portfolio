import type { DiarioGiorno } from './tipi';

/** Minuscole e senza accenti: "perche" trova "perché". */
export function normalizza(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export interface Risultato {
  voce: DiarioGiorno;
  /** Pezzi dello spezzone: i dispari sono le parti trovate. */
  pezzi: string[];
}

/**
 * Cerca nelle note del diario (tutte le parole devono esserci) e restituisce uno spezzone
 * intorno alla prima occorrenza, con le parti trovate separate per evidenziarle.
 */
export function cercaDiario(diario: DiarioGiorno[], query: string, contesto = 60): Risultato[] {
  const parole = normalizza(query).split(/\s+/).filter(Boolean);
  if (parole.length === 0) return [];
  const risultati: Risultato[] = [];
  for (const voce of diario) {
    const testo = voce.nota;
    if (!testo.trim()) continue;
    // NFD cambia la lunghezza: si normalizza carattere per carattere per tenere gli indici allineati.
    const piatto = [...testo].map((c) => normalizza(c) || c).join('');
    const allineato = piatto.length === testo.length;
    if (!parole.every((p) => piatto.includes(p))) continue;
    const prima = Math.min(...parole.map((p) => piatto.indexOf(p)));
    const da = Math.max(0, prima - contesto);
    const a = Math.min(testo.length, prima + contesto * 2);
    let spezzone = testo.slice(da, a);
    let spezzonePiatto = piatto.slice(da, a);
    if (!allineato) {
      spezzone = testo.slice(0, contesto * 3);
      spezzonePiatto = spezzone;
    }
    const pezzi = evidenzia(spezzone, allineato ? spezzonePiatto : normalizza(spezzone), parole);
    if (da > 0) pezzi[0] = `…${pezzi[0] ?? ''}`;
    if (a < testo.length) pezzi[pezzi.length - 1] = `${pezzi[pezzi.length - 1] ?? ''}…`;
    risultati.push({ voce, pezzi });
  }
  return risultati.sort((x, y) => (x.voce.giorno < y.voce.giorno ? 1 : -1));
}

function evidenzia(testo: string, piatto: string, parole: string[]): string[] {
  const segni = new Array<boolean>(testo.length).fill(false);
  if (piatto.length === testo.length) {
    for (const p of parole) {
      let i = piatto.indexOf(p);
      while (i !== -1) {
        for (let j = i; j < i + p.length; j++) segni[j] = true;
        i = piatto.indexOf(p, i + p.length);
      }
    }
  }
  const pezzi: string[] = [];
  let corrente = '';
  let dentro = false;
  for (let i = 0; i < testo.length; i++) {
    if (segni[i] !== dentro) {
      pezzi.push(corrente);
      corrente = '';
      dentro = !!segni[i];
    }
    corrente += testo[i];
  }
  pezzi.push(corrente);
  return pezzi;
}
