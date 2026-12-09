import { describe, expect, it } from 'vitest';
import { intervalloGiorni } from './giorno';
import { serieArea, serieGlobale, serieTask } from './serie';
import { indice, log, pausa, salto, task } from './test/fabbrica';

const tutti = (t: ReturnType<typeof task>, da: string, a: string) => intervalloGiorni(da, a).map((g) => log(t, g));

describe('serie globale', () => {
  it('conta i giorni consecutivi sopra soglia', () => {
    const t = task();
    const ix = indice({ task: [t], log: tutti(t, '2026-11-02', '2026-11-06') });
    expect(serieGlobale(ix, '2026-11-06')).toMatchObject({ attuale: 5, record: 5 });
  });

  it('oggi non rompe la serie finché non è finito', () => {
    const t = task();
    const ix = indice({ task: [t], log: tutti(t, '2026-11-02', '2026-11-05') });
    expect(serieGlobale(ix, '2026-11-06').attuale).toBe(4);
  });

  it('un giorno mancato azzera la serie ma tiene il record', () => {
    const t = task();
    const ix = indice({ task: [t], log: [...tutti(t, '2026-11-02', '2026-11-05'), ...tutti(t, '2026-11-07', '2026-11-08')] });
    expect(serieGlobale(ix, '2026-11-08')).toMatchObject({ attuale: 2, record: 4, recordFine: '2026-11-05' });
  });

  it('i giorni senza task previsti sono neutri', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1, 3, 5] } });
    const ix = indice({ task: [t], log: [log(t, '2026-11-02'), log(t, '2026-11-04'), log(t, '2026-11-06')] });
    expect(serieGlobale(ix, '2026-11-08').attuale).toBe(3);
  });

  it('task saltati e pause non rompono la serie', () => {
    const t = task();
    const ix = indice({
      task: [t],
      log: [log(t, '2026-11-02'), log(t, '2026-11-04'), log(t, '2026-11-07')],
      eccezioni: [salto(t, '2026-11-03')],
      pause: [pausa('2026-11-05', '2026-11-06')],
    });
    expect(serieGlobale(ix, '2026-11-07').attuale).toBe(3);
  });

  it('la soglia è configurabile', () => {
    const a = task();
    const b = task();
    const ix = (soglia: number) => indice({ task: [a, b], log: tutti(a, '2026-11-02', '2026-11-04'), opzioni: { sogliaSerie: soglia } });
    expect(serieGlobale(ix(60), '2026-11-04').attuale).toBe(0); // 50% < 60%
    expect(serieGlobale(ix(50), '2026-11-04').attuale).toBe(3);
  });

  it('il Giorno minimo con gli essenziali fatti salva la serie', () => {
    const ess = task({ essenziale: true });
    const altri = [task(), task(), task()];
    const ix = indice({
      task: [ess, ...altri],
      log: [...tutti(ess, '2026-11-02', '2026-11-04'), ...altri.flatMap((t) => tutti(t, '2026-11-02', '2026-11-02'))],
      opzioni: { giorniMinimi: ['2026-11-03', '2026-11-04'] },
    });
    expect(serieGlobale(ix, '2026-11-04').attuale).toBe(3);
  });

  it('attraversa il cambio dell\'ora senza perdere né duplicare giorni', () => {
    const t = task({ dal: '2026-10-22' });
    const ix = indice({ task: [t], log: tutti(t, '2026-10-22', '2026-10-28') });
    expect(serieGlobale(ix, '2026-10-28').attuale).toBe(7);
    const t2 = task({ dal: '2026-03-26' });
    const ix2 = indice({ task: [t2], log: tutti(t2, '2026-03-26', '2026-04-01') });
    expect(serieGlobale(ix2, '2026-04-01').attuale).toBe(7);
  });

  it('un log registrato oltre 2 giorni dopo non ripara la serie', () => {
    const t = task();
    const ix = indice({
      task: [t],
      log: [log(t, '2026-11-02'), log(t, '2026-11-03', 1, { aPosteriori: true, timestamp: '2026-11-09T10:00:00Z' }), log(t, '2026-11-04')],
    });
    expect(serieGlobale(ix, '2026-11-04').attuale).toBe(1);
  });
});

describe('serie per task', () => {
  it('i giorni in cui non è previsto sono neutri', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1, 3, 5] } });
    const ix = indice({ task: [t], log: [log(t, '2026-11-02'), log(t, '2026-11-04'), log(t, '2026-11-06'), log(t, '2026-11-09')] });
    expect(serieTask(ix, t.id, '2026-11-10')).toMatchObject({ attuale: 4, unita: 'giorni' });
  });

  it('X volte a settimana: serie in settimane', () => {
    const t = task({ ricorrenza: { tipo: 'volte-settimana', volte: 2 } });
    const ix = indice({
      task: [t],
      log: [log(t, '2026-11-02'), log(t, '2026-11-05'), log(t, '2026-11-10'), log(t, '2026-11-12'), log(t, '2026-11-17')],
    });
    // due settimane piene + la terza in corso (neutra finché non raggiunta)
    expect(serieTask(ix, t.id, '2026-11-18')).toMatchObject({ attuale: 2, unita: 'settimane' });
    // una settimana mancata azzera
    const ix2 = indice({ task: [t], log: [log(t, '2026-11-02'), log(t, '2026-11-05'), log(t, '2026-11-16'), log(t, '2026-11-17')] });
    expect(serieTask(ix2, t.id, '2026-11-18')).toMatchObject({ attuale: 1, record: 1 });
  });
});

describe('serie per area', () => {
  it('giorni con almeno un completamento nell\'area', () => {
    const a = task({ areaId: 'a1' });
    const b = task({ areaId: 'a1' });
    const ix = indice({ task: [a, b], log: [log(a, '2026-11-02'), log(b, '2026-11-03'), log(a, '2026-11-04')] });
    expect(serieArea(ix, 'a1', '2026-11-04').attuale).toBe(3);
  });
});
