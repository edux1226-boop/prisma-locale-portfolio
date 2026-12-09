import { describe, expect, it } from 'vitest';
import { generaPrompt, testoTempo, type ArgomentoPrompt } from './prompt';

const buchi: ArgomentoPrompt = {
  titolo: 'Buchi neri',
  perche: 'Ho visto un video e non ho capito niente.',
  stato: 'in-corso',
  note: 'Partire dalla relatività.',
  cosaHoImparato: 'La luce non sfugge oltre l’orizzonte.',
  minuti: 150,
};
const roma: ArgomentoPrompt = { titolo: 'Repubblica romana', perche: '', stato: 'completato', note: '', cosaHoImparato: 'Consoli in coppia.', minuti: 350 };
const foto: ArgomentoPrompt = { titolo: 'Esposizione', perche: 'Foto migliori', stato: 'da-iniziare', note: '', cosaHoImparato: '', minuti: 0 };

describe('Chiedi a Claude', () => {
  it('con un argomento: tempo, note, cosa so già e formato', () => {
    const p = generaPrompt({ tempo: 30, formato: 'spiegazione', argomento: buchi, altri: [] });
    expect(p).toContain("Ho mezz'ora");
    expect(p).toContain("L'argomento è «Buchi neri»");
    expect(p).toContain('circa 2,5 ore');
    expect(p).toContain('Partire dalla relatività.');
    expect(p).toContain('non ripeterlo');
    expect(p).toContain('3 domande');
    expect(p).toContain('Cosa ho imparato');
  });

  it('adatta il tono a umore ed energia, e li omette se mancano', () => {
    const giu = generaPrompt({ tempo: 15, formato: 'domande', umore: 2, energia: 1, argomento: foto, altri: [] });
    expect(giu).toContain("l'umore è basso e ho poca energia");
    expect(giu).toContain('Tienilo leggero');
    expect(giu).toContain('non ci ho ancora passato tempo');
    const su = generaPrompt({ tempo: 60, formato: 'progetto', energia: 5, argomento: foto, altri: [] });
    expect(su).toContain('Puoi spingere');
    expect(su).not.toContain('umore');
    const neutro = generaPrompt({ tempo: 60, formato: 'progetto', argomento: foto, altri: [] });
    expect(neutro).not.toContain('Oggi ');
  });

  it('senza argomento: aiuta a scegliere tra quelli aperti e cita i completati', () => {
    const p = generaPrompt({ tempo: 120, formato: 'domande', altri: [buchi, roma, foto] });
    expect(p).toContain('due ore o più');
    expect(p).toContain('Aiutami a scegliere');
    expect(p).toContain('- «Buchi neri» (in corso, circa 2,5 ore)');
    expect(p).toContain('- «Esposizione» (da iniziare)');
    expect(p).toContain("per circa un paio d'ore");
    expect(p).toContain('Già fatti: «Repubblica romana»');
    expect(p).toContain('Poi: fammi da insegnante');
  });

  it('senza nessun argomento propone qualcosa di nuovo', () => {
    const p = generaPrompt({ tempo: 15, formato: 'spiegazione', altri: [] });
    expect(p).toContain('Proponimi un argomento nuovo');
  });

  it('taglia le note troppo lunghe', () => {
    const lungo = { ...buchi, note: 'x'.repeat(2000) };
    const p = generaPrompt({ tempo: 30, formato: 'spiegazione', argomento: lungo, altri: [] });
    expect(p).toContain('…');
    expect(p.length).toBeLessThan(2000);
  });

  it('testi del tempo', () => {
    expect(testoTempo(15)).toBe('15 minuti');
    expect(testoTempo(60)).toBe("un'ora");
  });
});
