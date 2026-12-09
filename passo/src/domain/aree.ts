import type { Area, ColoreArea } from './tipi';

export const COLORI_AREA: Array<{ chiave: ColoreArea; nome: string }> = [
  { chiave: 'indaco', nome: 'Indaco' },
  { chiave: 'viola', nome: 'Viola' },
  { chiave: 'corallo', nome: 'Corallo' },
  { chiave: 'ambra', nome: 'Ambra' },
  { chiave: 'rosa', nome: 'Rosa' },
  { chiave: 'ottanio', nome: 'Ottanio' },
  { chiave: 'salvia', nome: 'Salvia' },
  { chiave: 'cielo', nome: 'Cielo' },
  { chiave: 'oliva', nome: 'Oliva' },
  { chiave: 'terracotta', nome: 'Terracotta' },
  { chiave: 'prugna', nome: 'Prugna' },
  { chiave: 'ardesia', nome: 'Ardesia' },
];

/** Le sei aree di partenza. Id fissi: così backup e dati demo restano coerenti. */
export function areeIniziali(adesso: string): Area[] {
  const base = [
    { id: 'area-studio', nome: 'Studio', emoji: '📚', colore: 'indaco' },
    { id: 'area-curiosita', nome: 'Curiosità', emoji: '🧠', colore: 'viola' },
    { id: 'area-allenamento', nome: 'Allenamento', emoji: '💪', colore: 'corallo' },
    { id: 'area-divertimento', nome: 'Divertimento', emoji: '🎮', colore: 'ambra' },
    { id: 'area-giorgia', nome: 'Giorgia', emoji: '❤️', colore: 'rosa' },
    { id: 'area-prisma', nome: 'Prisma Locale', emoji: '💼', colore: 'ottanio' },
  ] as const;
  return base.map((a, i) => ({ ...a, ordine: i, archiviata: false, creatoIl: adesso, aggiornatoIl: adesso }));
}

export const ID_AREA_CURIOSITA = 'area-curiosita';
