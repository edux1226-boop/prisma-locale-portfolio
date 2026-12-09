import type { SVGProps } from 'react';

/** Icone a tratto disegnate a mano su griglia 24, tratto 1.8: tutte della stessa famiglia. */
const PERCORSI = {
  oggi: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 4.5v4l2.8 1.8',
  storico: 'M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10ZM4 10h16M8.5 3v4M15.5 3v4M8 14h2M14 14h2M8 17h2',
  statistiche: 'M4.5 20h15M7 16.5V11M12 16.5V6M17 16.5v-8',
  curiosita: 'M9.5 18.5h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2v.5h5V16c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z',
  altro: 'M5 12h.01M12 12h.01M19 12h.01',
  piu: 'M12 5v14M5 12h14',
  meno: 'M5 12h14',
  spunta: 'm5 12.5 4.5 4.5L19 7.5',
  chiudi: 'M6 6l12 12M18 6 6 18',
  giu: 'm6 9 6 6 6-6',
  destra: 'm9 6 6 6-6 6',
  sinistra: 'm15 6-6 6 6 6',
  puntini: 'M6 12h.01M12 12h.01M18 12h.01',
  matita: 'M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3ZM13.5 8.5l3 3',
  salta: 'M5 5l14 14M5 12a7 7 0 0 1 11.9-5M19 12a7 7 0 0 1-11.9 5',
  domani: 'M4 12h13M13 7l5 5-5 5M20.5 5v14',
  archivio: 'M4 5.5h16v4H4zM5.5 9.5V18a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5M10 13h4',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2 2M10 2.5h4',
  stella: 'm12 3.8 2.5 5.1 5.6.8-4 4 .9 5.5L12 16.6l-5 2.6.9-5.5-4-4 5.6-.8L12 3.8Z',
  copia: 'M8.5 8.5h10v11h-10zM15.5 8.5V4.5h-10v11h3',
  cestino: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  cerca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  ingranaggio: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-1.7 1l-.3 2h-4l-.3-2a7 7 0 0 1-1.7-1l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-3L3 9.3l2-3.4 1.9.7a7 7 0 0 1 1.7-1l.3-2h4l.3 2a7 7 0 0 1 1.7 1l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 3Z',
  scarica: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  manubrio: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  condividi: 'M12 14.5v-11M8 7.5l4-4 4 4M8.5 10.5h-3v10h13v-10h-3',
  carica: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14',
  fiamma: 'M12 21c3.9 0 6.5-2.6 6.5-6.3 0-3.2-2.2-5.4-3.6-7.2-.3 1.7-1.2 2.9-2.4 3.4C12.8 7.5 11 4.8 8.7 3c.2 2.6-1 4.5-2.3 6.2-1 1.4-1.9 3-1.9 5.3C4.5 18.3 7.6 21 12 21Z',
  pausa: 'M9 5.5v13M15 5.5v13',
  play: 'M7.5 5v14l11-7-11-7Z',
  trascina: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  annulla: 'M9 14 4.5 9.5 9 5M5 9.5h9.5a5 5 0 0 1 0 10H11',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.5M12 7.5h.01',
  lucchetto: 'M6.5 10.5h11v9.5h-11zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',
  calendarioPiu: 'M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10ZM4 10h16M8.5 3v4M15.5 3v4M12 12.5v5M9.5 15h5',
  sole: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  luna: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z',
  foglia: 'M5 19c0-8 5-13.5 14-14 0 9-5.5 14-14 14Zm0 0 7-7',
  modello: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  coppa: 'M7.5 4.5h9V9a4.5 4.5 0 0 1-9 0V4.5ZM7.5 6.5H5a2.5 2.5 0 0 0 2.6 3M16.5 6.5H19a2.5 2.5 0 0 1-2.6 3M12 13.5v3.5M8.5 20h7M10 17h4',
  virgolette: 'M10 7.5c-3 .7-4.5 2.8-4.5 6V17h4.5v-4.5H7.5M18.5 7.5c-3 .7-4.5 2.8-4.5 6V17h4.5v-4.5H16',
  cuore: 'M12 20s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20Z',
  scudo: 'M12 3.5 5 6v5.5c0 4.4 3 7.7 7 9 4-1.3 7-4.6 7-9V6l-7-2.5Z',
  freccia: 'M5 12h14M13 6l6 6-6 6',
  campana: 'M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5l1.5-2ZM10 20.5a2.2 2.2 0 0 0 4 0',
} as const;

export type NomeIcona = keyof typeof PERCORSI;

export function Icona({
  nome,
  dimensione = 22,
  tratto = 1.8,
  ...resto
}: { nome: NomeIcona; dimensione?: number; tratto?: number } & SVGProps<SVGSVGElement>) {
  const pieno = nome === 'play';
  return (
    <svg
      width={dimensione}
      height={dimensione}
      viewBox="0 0 24 24"
      fill={pieno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={nome === 'altro' || nome === 'puntini' || nome === 'trascina' ? 3.2 : tratto}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      <path d={PERCORSI[nome]} />
    </svg>
  );
}
