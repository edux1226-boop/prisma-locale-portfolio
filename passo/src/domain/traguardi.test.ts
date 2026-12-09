import { describe, expect, it } from 'vitest';
import { aggiungiGiorni, intervalloGiorni } from './giorno';
import { statoTraguardi, type ContestoTraguardi } from './traguardi';
import { AREA, indice, log, task } from './test/fabbrica';

function contesto(p: Partial<ContestoTraguardi> & Pick<ContestoTraguardi, 'ix' | 'oggi'>): ContestoTraguardi {
  return { aree: [AREA], diario: [], sessioni: [], argomenti: [], imp: {}, ...p };
}
const stato = (c: ContestoTraguardi, id: string) => statoTraguardi(c).find((t) => t.id === id)!;

describe('traguardi', () => {
  const t = task({ dal: '2026-11-02' });

  it('senza dati: niente sbloccato, progresso a zero', () => {
    const c = contesto({ ix: indice({ task: [t] }), oggi: '2026-11-02' });
    expect(statoTraguardi(c).filter((x) => x.raggiunto)).toEqual([]);
    expect(stato(c, 'serie-7')).toMatchObject({ attuale: 0, obiettivo: 7 });
  });

  it('primo passo, serie e quantità', () => {
    const giorni = intervalloGiorni('2026-11-02', '2026-11-11');
    const c = contesto({ ix: indice({ task: [t], log: giorni.map((g) => log(t, g)) }), oggi: '2026-11-11' });
    expect(stato(c, 'primo-passo').raggiunto).toBe(true);
    expect(stato(c, 'serie-7').raggiunto).toBe(true);
    expect(stato(c, 'serie-30')).toMatchObject({ raggiunto: false, attuale: 10 });
    expect(statoTraguardi(c).some((x) => x.id === 'settimana-perfetta')).toBe(false);
    expect(stato(c, 'fatti-100')).toMatchObject({ attuale: 10 });
  });

  it('mai due volte: un giorno mancato seguito da uno riuscito', () => {
    const logs = ['2026-11-02', '2026-11-03', '2026-11-05'].map((g) => log(t, g));
    const c = contesto({ ix: indice({ task: [t], log: logs }), oggi: '2026-11-05' });
    expect(stato(c, 'mai-due-volte').raggiunto).toBe(true);
    const senza = contesto({ ix: indice({ task: [t], log: logs.slice(0, 2) }), oggi: '2026-11-03' });
    expect(stato(senza, 'mai-due-volte').raggiunto).toBe(false);
  });

  it('mese pieno solo a mese finito e senza buchi', () => {
    const nov = intervalloGiorni('2026-11-01', '2026-11-30');
    const tt = task({ dal: '2026-11-01' });
    const pieno = contesto({ ix: indice({ task: [tt], log: nov.map((g) => log(tt, g)) }), oggi: '2026-12-01' });
    expect(stato(pieno, 'mese-pieno').raggiunto).toBe(true);
    const inCorso = contesto({ ix: indice({ task: [tt], log: nov.map((g) => log(tt, g)) }), oggi: '2026-11-30' });
    expect(stato(inCorso, 'mese-pieno').raggiunto).toBe(false);
    const buco = contesto({ ix: indice({ task: [tt], log: nov.filter((g) => g !== '2026-11-15').map((g) => log(tt, g)) }), oggi: '2026-12-01' });
    expect(stato(buco, 'mese-pieno').raggiunto).toBe(false);
  });

  it('uno per area, diario, studio, backup', () => {
    const giorni = intervalloGiorni('2026-11-02', aggiungiGiorni('2026-11-02', 24));
    const c = contesto({
      ix: indice({ task: [t], log: giorni.map((g) => log(t, g)) }),
      oggi: giorni.at(-1)!,
      diario: giorni.slice(0, 7).map((g) => ({ giorno: g, nota: 'ok', aggiornatoIl: '' })),
      sessioni: [{ id: 's', giorno: '2026-11-02', inizio: '', minuti: 600, origine: 'timer' }],
      imp: { ultimoBackup: '2026-11-10T10:00:00Z' },
    });
    expect(stato(c, `area-${AREA.id}`).raggiunto).toBe(true);
    expect(stato(c, 'diario-7').raggiunto).toBe(true);
    expect(stato(c, 'diario-30').raggiunto).toBe(false);
    expect(stato(c, 'studio-10h').raggiunto).toBe(true);
    expect(stato(c, 'backup').raggiunto).toBe(true);
  });
});
