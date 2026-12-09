import { describe, expect, it } from 'vitest';
import { alPerc, conArticolo, ilPerc, oreMinuti, primaDelGiorno } from './testo';

describe('italiano dei testi generati', () => {
  it('elide davanti a 8, 80–89 e 11', () => {
    expect(ilPerc(18)).toBe('il 18%');
    expect(ilPerc(8)).toBe("l'8%");
    expect(ilPerc(89.4)).toBe("l'89%");
    expect(ilPerc(11)).toBe("l'11%");
    expect(ilPerc(100)).toBe('il 100%');
    expect(alPerc(80)).toBe("all'80%");
    expect(alPerc(60)).toBe('al 60%');
  });
  it('la domenica, il lunedì', () => {
    expect(conArticolo('domenica')).toBe('la domenica');
    expect(conArticolo('mercoledì')).toBe('il mercoledì');
  });
});

describe('oreMinuti', () => {
  it('scrive ore e minuti senza arrotondare', () => {
    expect(oreMinuti(0)).toBe('0 min');
    expect(oreMinuti(45)).toBe('45 min');
    expect(oreMinuti(60)).toBe('1 h');
    expect(oreMinuti(130)).toBe('2 h 10 min');
  });
});

describe('primaDelGiorno', () => {
  it('elide davanti a 1, 8 e 11', () => {
    expect(primaDelGiorno('del', 1)).toBe("dell'");
    expect(primaDelGiorno('dal', 8)).toBe("dall'");
    expect(primaDelGiorno('al', 11)).toBe("all'");
    expect(primaDelGiorno('il', 8)).toBe("l'");
  });
  it('lascia la forma piena negli altri casi', () => {
    expect(primaDelGiorno('del', 2)).toBe('del ');
    expect(primaDelGiorno('dal', 18)).toBe('dal ');
    expect(primaDelGiorno('il', 21)).toBe('il ');
  });
});
