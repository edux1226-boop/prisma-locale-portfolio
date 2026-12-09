/** Piccole regole di italiano per i testi generati: elisioni e articoli. */

const ELIDE = /^(8|11$|11\d\d\d)/;

/** "il 18%", "l'8%", "l'80%", "l'11%". */
export function ilPerc(n: number): string {
  const s = String(Math.round(n));
  return ELIDE.test(s) ? `l'${s}%` : `il ${s}%`;
}

/** "al 18%", "all'80%". */
export function alPerc(n: number): string {
  const s = String(Math.round(n));
  return ELIDE.test(s) ? `all'${s}%` : `al ${s}%`;
}

/** "il lunedì", ma "la domenica". */
export function conArticolo(giorno: string): string {
  return `${giorno === 'domenica' ? 'la' : 'il'} ${giorno}`;
}

/** Tempo esatto e corto: "45 min", "1 h", "2 h 10 min". */
export function oreMinuti(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

/** Preposizione articolata davanti a un numero di giorno: "del 3", ma "dell'1", "dall'8", "all'11", "l'80°". */
export function primaDelGiorno(prep: 'del' | 'dal' | 'al' | 'il', giorno: number): string {
  if (giorno !== 1 && !ELIDE.test(String(giorno))) return `${prep} `;
  return prep === 'il' ? "l'" : `${prep}l'`;
}
