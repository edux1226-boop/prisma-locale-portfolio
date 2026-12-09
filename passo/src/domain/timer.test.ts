import { describe, expect, it } from 'vitest';
import {
  avvia,
  concludi,
  faseSuccessiva,
  formatoTimer,
  istanteFine,
  minutiSvolti,
  quantitaPerTask,
  riprendi,
  rimanenteMs,
  scaduta,
  sospendi,
  staCorrendo,
} from './timer';

const c = { lavoro: 25, pausa: 5, pausaLunga: 15, cicli: 4 };
const T0 = 1_000_000;
const MIN = 60_000;

describe('timer pomodoro', () => {
  it('conta dal timestamp di fine, non dai tick', () => {
    const s = avvia('lavoro', c, T0, { argomentoId: 'a' });
    expect(staCorrendo(s)).toBe(true);
    expect(rimanenteMs(s, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(scaduta(s, T0 + 25 * MIN - 1)).toBe(false);
    // App chiusa per un'ora: è scaduta, e la fine reale è quella prevista, non "adesso".
    expect(scaduta(s, T0 + 85 * MIN)).toBe(true);
    expect(istanteFine(s, T0 + 85 * MIN)).toBe(T0 + 25 * MIN);
    expect(s.argomentoId).toBe('a');
  });

  it('sospende e riprende senza perdere tempo', () => {
    let s = avvia('lavoro', c, T0);
    s = sospendi(s, T0 + 5 * MIN);
    expect(staCorrendo(s)).toBe(false);
    // Fermo per 30 minuti: il rimanente non cambia.
    expect(rimanenteMs(s, T0 + 35 * MIN)).toBe(20 * MIN);
    s = riprendi(s, T0 + 35 * MIN);
    expect(rimanenteMs(s, T0 + 40 * MIN)).toBe(15 * MIN);
    expect(minutiSvolti(s, T0 + 40 * MIN)).toBe(10);
  });

  it('dopo 4 pomodori la pausa è lunga', () => {
    let s = avvia('lavoro', c, T0);
    for (let i = 1; i <= 3; i++) {
      s = concludi(s);
      expect(s.completati).toBe(i);
      expect(faseSuccessiva(s, c)).toBe('pausa');
      s = avvia('pausa', c, T0, s);
      expect(faseSuccessiva(s, c)).toBe('lavoro');
      s = avvia('lavoro', c, T0, s);
    }
    expect(faseSuccessiva(s, c)).toBe('pausaLunga');
    s = concludi(s);
    expect(s.completati).toBe(4);
    expect(faseSuccessiva(s, c)).toBe('pausaLunga');
    // concludere due volte non conta due pomodori
    expect(concludi(s).completati).toBe(4);
  });

  it('una pausa conclusa non conta pomodori né minuti', () => {
    const s = concludi(avvia('pausa', c, T0, { completati: 2 }));
    expect(s.completati).toBe(2);
    expect(minutiSvolti(avvia('pausa', c, T0), T0 + 3 * MIN)).toBe(0);
  });

  it('quantità per il task: pomodori interi o minuti', () => {
    expect(quantitaPerTask('pomodori', 25, true)).toBe(1);
    expect(quantitaPerTask('Pomodoro', 12, false)).toBe(0);
    expect(quantitaPerTask('min', 25, true)).toBe(25);
    expect(quantitaPerTask('minuti', 12, false)).toBe(12);
  });

  it('formatta mm:ss arrotondando per eccesso', () => {
    expect(formatoTimer(25 * MIN)).toBe('25:00');
    expect(formatoTimer(61_001)).toBe('01:02');
    expect(formatoTimer(0)).toBe('00:00');
  });
});
