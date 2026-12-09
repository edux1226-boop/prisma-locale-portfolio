import { describe, expect, it } from 'vitest';
import { etichettaConfronto, etichettaPeriodo, periodoDi, puoSpostare, sposta, type SceltaPeriodo } from './periodi';
import { periodoPrecedenteComparabile } from './statistiche';

const OGGI = '2026-12-09'; // mercoledì
const PRIMO = '2026-09-01';

describe('periodi delle statistiche', () => {
  it('settimana da lunedì (o domenica) contenente il riferimento', () => {
    expect(periodoDi({ tipo: 'settimana', riferimento: OGGI }, OGGI, PRIMO, 1)).toEqual({ da: '2026-12-07', a: '2026-12-13' });
    expect(periodoDi({ tipo: 'settimana', riferimento: OGGI }, OGGI, PRIMO, 7)).toEqual({ da: '2026-12-06', a: '2026-12-12' });
  });

  it('mese, anno, sempre, personalizzato (anche al contrario)', () => {
    expect(periodoDi({ tipo: 'mese', riferimento: OGGI }, OGGI, PRIMO)).toEqual({ da: '2026-12-01', a: '2026-12-31' });
    expect(periodoDi({ tipo: 'anno', riferimento: OGGI }, OGGI, PRIMO)).toEqual({ da: '2026-01-01', a: '2026-12-31' });
    expect(periodoDi({ tipo: 'sempre', riferimento: OGGI }, OGGI, PRIMO)).toEqual({ da: PRIMO, a: OGGI });
    expect(periodoDi({ tipo: 'sempre', riferimento: OGGI }, OGGI, null)).toEqual({ da: OGGI, a: OGGI });
    expect(periodoDi({ tipo: 'personalizzato', riferimento: OGGI, da: '2026-11-10', a: '2026-11-01' }, OGGI, PRIMO)).toEqual({ da: '2026-11-01', a: '2026-11-10' });
  });

  it('si sposta avanti e indietro, ma non nel futuro né prima dei dati', () => {
    const mese: SceltaPeriodo = { tipo: 'mese', riferimento: '2026-01-31' };
    expect(sposta(mese, 1).riferimento).toBe('2026-02-01');
    expect(puoSpostare({ tipo: 'mese', riferimento: OGGI }, 1, OGGI, PRIMO)).toBe(false);
    expect(puoSpostare({ tipo: 'mese', riferimento: OGGI }, -1, OGGI, PRIMO)).toBe(true);
    expect(puoSpostare({ tipo: 'mese', riferimento: '2026-09-15' }, -1, OGGI, PRIMO)).toBe(false);
    expect(puoSpostare({ tipo: 'sempre', riferimento: OGGI }, -1, OGGI, PRIMO)).toBe(false);
  });

  it('etichette leggibili', () => {
    const s: SceltaPeriodo = { tipo: 'settimana', riferimento: OGGI };
    expect(etichettaPeriodo(s, periodoDi(s, OGGI, PRIMO), OGGI)).toBe('Questa settimana');
    const prima = sposta(s, -1);
    expect(etichettaPeriodo(prima, periodoDi(prima, OGGI, PRIMO), OGGI)).toBe('30 nov – 6 dic');
    const m: SceltaPeriodo = { tipo: 'mese', riferimento: OGGI };
    expect(etichettaPeriodo(m, periodoDi(m, OGGI, PRIMO), OGGI)).toBe('Dicembre 2026');
    const p = periodoDi(m, OGGI, PRIMO);
    expect(etichettaConfronto(m, periodoPrecedenteComparabile(p, OGGI), OGGI)).toBe('novembre');
  });

  it('il confronto di un mese in corso usa la stessa porzione del mese prima', () => {
    const p = periodoDi({ tipo: 'mese', riferimento: OGGI }, OGGI, PRIMO);
    expect(periodoPrecedenteComparabile(p, OGGI)).toEqual({ da: '2026-11-01', a: '2026-11-09' });
  });
});
