import { describe, expect, it } from 'vitest';
import { durataStimata, sintesiPeriodo } from './sintesi';
import type { StatArea, StatPeriodo } from './statistiche';
import type { Area } from './tipi';

const area = (id: string, nome: string): Area => ({ id, nome, emoji: '•', colore: 'indaco', ordine: 0, archiviata: false, creatoIl: '', aggiornatoIl: '' });
const sa = (areaId: string, percentuale: number): StatArea => ({ areaId, percentuale, completati: 5, contati: 5, minuti: 0, giorniAttivi: 5, giorniPrevisti: 5 });
const stat = (p: number | null, perArea: StatArea[] = []) => ({ percentualeMedia: p, perArea }) as unknown as StatPeriodo;
const aree = new Map([area('g', 'Giorgia'), area('p', 'Prisma Locale'), area('c', 'Curiosità')].map((a) => [a.id, a]));

describe('sintesi del periodo', () => {
  it('percentuale, confronto e aree', () => {
    const s = sintesiPeriodo('Dicembre', stat(86, [sa('g', 97), sa('p', 90), sa('c', 40)]), stat(60), 'novembre', aree);
    expect(s).toBe('Dicembre: 86%, 26 punti più di novembre. Giorgia e Prisma Locale vanno bene; Curiosità ha avuto poco spazio.');
  });
  it('senza confronto e senza aree degne di nota', () => {
    expect(sintesiPeriodo('Da sempre', stat(70, [sa('g', 70), sa('p', 72)]), null, null, aree)).toBe('Da sempre: 70%.');
    expect(sintesiPeriodo('Mese', stat(null), null, null, aree)).toBeNull();
  });
  it('variazioni piccole: "come"', () => {
    expect(sintesiPeriodo('Questa settimana', stat(71), stat(70), 'la settimana prima', aree)).toBe('Questa settimana: 71%, come la settimana prima.');
  });
});

describe('durate stimate', () => {
  it('arrotonda come una stima', () => {
    expect(durataStimata(43)).toBe('45 min');
    expect(durataStimata(2)).toBe('5 min');
    expect(durataStimata(125)).toBe('circa 2 h');
    expect(durataStimata(150)).toBe('circa 2,5 h');
    expect(durataStimata(605)).toBe('circa 10 h');
  });
});
