import type { Area, ColoreArea } from '../domain/tipi';

export const pieno = (c: ColoreArea) => `var(--${c})`;
export const testo = (c: ColoreArea) => `var(--${c}-t)`;
export const velo = (c: ColoreArea) => `var(--${c}-v)`;

export function stileArea(a: Pick<Area, 'colore'> | undefined): React.CSSProperties {
  const c = a?.colore ?? 'ardesia';
  return { '--a': pieno(c), '--a-t': testo(c), '--a-v': velo(c) } as React.CSSProperties;
}
