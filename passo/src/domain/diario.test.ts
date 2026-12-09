import { describe, expect, it } from 'vitest';
import { cercaDiario, normalizza } from './diario';
import type { DiarioGiorno } from './tipi';

const d = (giorno: string, nota: string): DiarioGiorno => ({ giorno, nota, aggiornatoIl: '' });

describe('ricerca nel diario', () => {
  const diario = [
    d('2026-03-01', 'Giornata lunga, ma la corsa al parco mi ha rimesso in sesto.'),
    d('2026-03-05', 'Perché non riesco a concentrarmi la mattina? Provo a studiare dopo la corsa.'),
    d('2026-03-07', ''),
    d('2026-03-09', 'Cena con Giorgia 🍝, bellissima serata.'),
  ];

  it('ignora maiuscole e accenti', () => {
    expect(normalizza('Perché')).toBe('perche');
    expect(cercaDiario(diario, 'perche').map((r) => r.voce.giorno)).toEqual(['2026-03-05']);
    expect(cercaDiario(diario, 'CORSA').map((r) => r.voce.giorno)).toEqual(['2026-03-05', '2026-03-01']);
  });

  it('richiede tutte le parole', () => {
    expect(cercaDiario(diario, 'corsa parco').map((r) => r.voce.giorno)).toEqual(['2026-03-01']);
    expect(cercaDiario(diario, 'corsa giorgia')).toEqual([]);
  });

  it('evidenzia le parti trovate anche dopo un emoji', () => {
    const [r] = cercaDiario(diario, 'serata');
    expect(r?.pezzi.filter((_, i) => i % 2 === 1)).toEqual(['serata']);
    expect(r?.pezzi.join('')).toBe('Cena con Giorgia 🍝, bellissima serata.');
  });

  it('taglia lo spezzone intorno alla prima occorrenza', () => {
    const lunga = d('2026-04-01', `${'a'.repeat(200)} trovami ${'b'.repeat(200)}`);
    const [r] = cercaDiario([lunga], 'trovami', 20);
    const testo = r!.pezzi.join('');
    expect(testo.startsWith('…')).toBe(true);
    expect(testo.endsWith('…')).toBe(true);
    expect(r!.pezzi[1]).toBe('trovami');
  });

  it('query vuota: nessun risultato', () => {
    expect(cercaDiario(diario, '   ')).toEqual([]);
  });
});
