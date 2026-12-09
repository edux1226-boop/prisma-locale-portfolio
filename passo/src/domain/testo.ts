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
