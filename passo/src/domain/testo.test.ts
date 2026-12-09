import { describe, expect, it } from 'vitest';
import { alPerc, conArticolo, ilPerc } from './testo';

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
