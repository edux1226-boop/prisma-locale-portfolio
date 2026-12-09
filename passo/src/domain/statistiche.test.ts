import { describe, expect, it } from 'vitest';
import {
  heatmapAnno, mediaMobile, pearson, periodoPrecedente, periodoPrecedenteComparabile, statistichePerTask, statistichePeriodo, trend, variazione,
} from './statistiche';
import { intervalloGiorni } from './giorno';
import { indice, log, task } from './test/fabbrica';
import type { DiarioGiorno } from './tipi';

describe('statistiche del periodo', () => {
  const studio = task({ titolo: 'Studio', obiettivo: 4, unita: 'pomodori', tipo: 'contatore' });
  studio.revisioni[0]!.durataStimataMin = 25;
  const corsa = task({ titolo: 'Corsa', ricorrenza: { tipo: 'giorni', giorni: [2, 4] }, areaId: 'a2' });
  corsa.revisioni[0]!.durataStimataMin = 40;
  const logs = [
    log(studio, '2026-11-02', 4),
    log(studio, '2026-11-03', 2),
    log(corsa, '2026-11-03'),
    log(studio, '2026-11-04', 4, { timestamp: '2026-11-04T08:00:00Z' }),
  ];
  const ix = indice({ task: [studio, corsa], log: logs, aree: [] });
  const s = statistichePeriodo(ix, { da: '2026-11-02', a: '2026-11-08' }, {}, '2026-11-05');

  it('si ferma a oggi e parte dal primo dato', () => {
    expect(s.periodo).toEqual({ da: '2026-11-02', a: '2026-11-05' });
    expect(s.giorni).toHaveLength(4);
  });
  it('completati, giorni attivi, media', () => {
    expect(s.completati).toBe(3);
    expect(s.giorniAttivi).toBe(3);
    // lun 100, mar (50+100)/2=75, mer 100, gio (0+0)/2 = 0
    expect(s.percentualeMedia).toBeCloseTo((100 + 75 + 100 + 0) / 4);
  });
  it('totali dei contatori', () => {
    expect(s.contatori[0]).toMatchObject({ titolo: 'Studio', totale: 10, unita: 'pomodori', giorni: 3 });
  });
  it('minuti stimati per area', () => {
    const a1 = s.perArea.find((a) => a.areaId === 'a1')!;
    const a2 = s.perArea.find((a) => a.areaId === 'a2')!;
    expect(a1.minuti).toBe(250);
    expect(a2.minuti).toBe(40);
    expect(a2.percentuale).toBe(50);
  });
  it('fasce orarie nel fuso italiano', () => {
    expect(s.perOra[18]).toBe(3);
    expect(s.perOra[9]).toBe(1);
  });
  it('filtro per area e per task', () => {
    const f = statistichePeriodo(ix, { da: '2026-11-02', a: '2026-11-08' }, { areaId: 'a2' }, '2026-11-05');
    expect(f.completati).toBe(1);
    const t = statistichePeriodo(ix, { da: '2026-11-02', a: '2026-11-08' }, { taskId: studio.id }, '2026-11-05');
    expect(t.giorni.map((g) => g.valore)).toEqual([4, 2, 4, 0]);
  });
  it('correlazione solo con almeno 14 giorni di diario', () => {
    expect(s.umore).toBeNull();
  });
});

describe('correlazione umore/produttività', () => {
  it('con abbastanza giorni la calcola e la spiega con le medie', () => {
    const t = task({ dal: '2026-10-01' });
    const giorni = intervalloGiorni('2026-10-01', '2026-10-20');
    const logs = giorni.filter((_, i) => i % 2 === 0).map((g) => log(t, g));
    const diario: DiarioGiorno[] = giorni.map((g, i) => ({ giorno: g, nota: '', umore: i % 2 === 0 ? 5 : 1, aggiornatoIl: '' }));
    const ix = indice({ task: [t], log: logs, diario });
    const s = statistichePeriodo(ix, { da: '2026-10-01', a: '2026-10-20' }, {}, '2026-10-20');
    expect(s.umore!.n).toBe(20);
    expect(s.umore!.r).toBeCloseTo(1);
    expect(s.umore!.mediaAlta).toBe(100);
    expect(s.umore!.mediaBassa).toBe(0);
  });
  it('pearson', () => {
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearson([1, 1, 1], [3, 2, 1])).toBe(0);
  });
});

describe('periodi e confronti', () => {
  it('mese intero → mese precedente intero', () => {
    expect(periodoPrecedente({ da: '2026-12-01', a: '2026-12-31' })).toEqual({ da: '2026-11-01', a: '2026-11-30' });
    expect(periodoPrecedente({ da: '2026-03-01', a: '2026-03-31' })).toEqual({ da: '2026-02-01', a: '2026-02-28' });
  });
  it('settimana → settimana precedente', () => {
    expect(periodoPrecedente({ da: '2026-12-07', a: '2026-12-13' })).toEqual({ da: '2026-11-30', a: '2026-12-06' });
  });
  it('anno → anno precedente', () => {
    expect(periodoPrecedente({ da: '2026-01-01', a: '2026-12-31' })).toEqual({ da: '2025-01-01', a: '2025-12-31' });
  });
  it('periodo in corso: confronta la stessa porzione', () => {
    expect(periodoPrecedenteComparabile({ da: '2026-12-01', a: '2026-12-31' }, '2026-12-09')).toEqual({ da: '2026-11-01', a: '2026-11-09' });
  });
  it('variazione', () => {
    expect(variazione(80, 60)).toMatchObject({ delta: 20 });
    expect(variazione(80, 60).relativa).toBeCloseTo(33.33, 1);
    expect(variazione(null, 60).delta).toBeNull();
  });
});

describe('trend e heatmap', () => {
  it('raggruppa per settimana', () => {
    const t = task();
    const ix = indice({ task: [t], log: intervalloGiorni('2026-11-02', '2026-11-08').map((g) => log(t, g)) });
    const s = statistichePeriodo(ix, { da: '2026-11-02', a: '2026-11-15' }, {}, '2026-11-15');
    const tr = trend(s.giorni, 'settimana');
    expect(tr).toHaveLength(2);
    expect(tr[0]).toMatchObject({ da: '2026-11-02', valore: 100, completati: 7 });
    expect(tr[1]).toMatchObject({ da: '2026-11-09', valore: 0 });
  });
  it('media mobile', () => {
    expect(mediaMobile([10, 20, 30, null, 50], 3)).toEqual([null, 15, 20, 25, 40]);
  });
  it('heatmap: 365 celle, livelli 0–4, futuro marcato', () => {
    const t = task();
    const ix = indice({ task: [t], log: [log(t, '2026-11-03')] });
    const h = heatmapAnno(ix, 2026, {}, '2026-11-05');
    expect(h).toHaveLength(365);
    expect(h.find((c) => c.giorno === '2026-11-03')!.livello).toBe(4);
    expect(h.find((c) => c.giorno === '2026-11-04')!.livello).toBe(0);
    expect(h.find((c) => c.giorno === '2026-11-06')!.futuro).toBe(true);
  });
});

describe('statistiche per task', () => {
  it('conta giorni fatti, saltati e % media per task, dal più costante', () => {
    const lettura = task({ titolo: 'Lettura', dal: '2026-11-02' });
    const pomodori = task({ titolo: 'Pomodori', obiettivo: 4, unita: 'pomodori', dal: '2026-11-02' });
    const ix = indice({
      task: [lettura, pomodori],
      log: [log(lettura, '2026-11-02'), log(lettura, '2026-11-03'), log(pomodori, '2026-11-02', 2), log(pomodori, '2026-11-03', 4)],
      eccezioni: [{ id: 'e1', taskId: lettura.id, giorno: '2026-11-04', tipo: 'salto', creatoIl: '2026-11-04T10:00:00Z' }],
    });
    const s = statistichePerTask(ix, { da: '2026-11-02', a: '2026-11-04' }, {}, '2026-11-04');
    expect(s.map((x) => x.taskId)).toEqual([lettura.id, pomodori.id]);
    expect(s[0]).toMatchObject({ completati: 2, contati: 2, saltati: 1, percentuale: 100 });
    // Pomodori: 2/4, 4/4, oggi 0/4 → (0,5 + 1 + 0) / 3
    expect(s[1]).toMatchObject({ completati: 1, contati: 3, quantita: 6 });
    expect(s[1]!.percentuale).toBeCloseTo(50);
  });
});
