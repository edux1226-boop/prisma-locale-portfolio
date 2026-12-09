import { describe, expect, it } from 'vitest';
import { generaDemoFisico } from './demo';
import { arrotondaPeso, ESERCIZI } from './esercizi';
import { andamentoPeso, cibiRecenti, mediaPeso, metabolismoBasale, obiettivi, pesoAttuale, totali } from './nutrizione';
import { andamentoEsercizio, massimaleStimato, recordDellaSeduta, suggerisci, volume } from './progressione';
import { BLOCCHI, bloccoDi, creaScheda, FASI, faseDi, fineScheda, prossimaSeduta, schemaPer, settimanaDi, settimanaNelPiano, SETTIMANE_PIANO } from './scheda';
import type { Allenamento, MisuraCorpo, ProfiloFisico, SerieFatta } from './tipi';

const serie = (kg: number, ...rip: number[]): SerieFatta[] => rip.map((r) => ({ kg, rip: r, fatta: true }));

function seduta(giorno: string, chiave: string, s: SerieFatta[], extra: Partial<Allenamento> = {}): Allenamento {
  return {
    id: `${giorno}-${chiave}-${Math.random()}`,
    giorno,
    schedaId: 's1',
    sedutaId: 'a',
    settimana: 1,
    iniziatoIl: `${giorno}T17:00:00.000Z`,
    finitoIl: `${giorno}T18:00:00.000Z`,
    esercizi: [{ id: 'e1', chiave, serie: s }],
    creatoIl: '',
    aggiornatoIl: '',
    ...extra,
  };
}

describe('scheda di sei mesi', () => {
  const sc = creaScheda({ inizio: '2026-12-09', adesso: '2026-12-09T10:00:00.000Z' });

  it('comincia il lunedì e dura 26 settimane', () => {
    expect(sc.inizio).toBe('2026-12-07');
    expect(sc.settimane).toBe(SETTIMANE_PIANO);
    expect(fineScheda(sc)).toBe('2027-06-06');
  });

  it('tre sedute full body con esercizi del catalogo e id unici', () => {
    expect(sc.sedute.map((s) => s.sigla)).toEqual(['A', 'B', 'C']);
    const ids = sc.sedute.flatMap((s) => s.esercizi.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of sc.sedute.flatMap((s) => s.esercizi)) expect(ESERCIZI[e.chiave], e.chiave).toBeDefined();
    for (const s of sc.sedute) expect(s.esercizi.filter((e) => e.ruolo === 'principale')).toHaveLength(2);
  });

  it('le alternative del catalogo esistono tutte', () => {
    for (const [k, info] of Object.entries(ESERCIZI)) for (const alt of info.alternative) expect(ESERCIZI[alt], `${k} → ${alt}`).toBeDefined();
  });

  it('blocchi e fasi coprono ogni settimana senza buchi', () => {
    for (let w = 1; w <= SETTIMANE_PIANO; w++) {
      expect(BLOCCHI.filter((b) => w >= b.da && w <= b.a), `blocco ${w}`).toHaveLength(1);
      expect(FASI.filter((f) => w >= f.da && w <= f.a), `fase ${w}`).toHaveLength(1);
    }
    expect([6, 12, 18].map((w) => bloccoDi(sc, w).tipo)).toEqual(['scarico', 'scarico', 'scarico']);
    expect(faseDi(sc, 1).tipo).toBe('massa');
    expect(faseDi(sc, 13).tipo).toBe('definizione');
    expect(faseDi(sc, 26).tipo).toBe('mantenimento');
  });

  it('conta le settimane dal lunedì di inizio', () => {
    expect(settimanaDi(sc, '2026-12-07')).toBe(1);
    expect(settimanaDi(sc, '2026-12-13')).toBe(1);
    expect(settimanaDi(sc, '2026-12-14')).toBe(2);
    expect(settimanaDi(sc, '2026-12-01')).toBe(0);
    expect(settimanaNelPiano(sc, '2026-12-01')).toBe(1);
    expect(settimanaNelPiano(sc, '2027-09-01')).toBe(26);
  });

  it('i principali seguono il blocco, gli accessori tengono il loro range', () => {
    const [squat, , rem] = sc.sedute[0]!.esercizi;
    expect(schemaPer(squat!, bloccoDi(sc, 8))).toEqual({ serie: 4, ripMin: 6, ripMax: 8, rir: 2 });
    expect(schemaPer(rem!, bloccoDi(sc, 8))).toEqual({ serie: 3, ripMin: 8, ripMax: 12, rir: 1 });
    expect(schemaPer(rem!, bloccoDi(sc, 6)).serie).toBe(2);
  });

  it('ruota A → B → C → A dopo l\'ultima seduta chiusa', () => {
    const [A, B, C] = sc.sedute;
    const fatto = (sedutaId: string, giorno: string, chiusa = true): Allenamento => ({ ...seduta(giorno, 'squat', []), schedaId: sc.id, sedutaId, finitoIl: chiusa ? `${giorno}T18:00:00Z` : undefined });
    expect(prossimaSeduta(sc, []).id).toBe(A!.id);
    expect(prossimaSeduta(sc, [fatto(A!.id, '2026-12-07')]).id).toBe(B!.id);
    expect(prossimaSeduta(sc, [fatto(A!.id, '2026-12-07'), fatto(B!.id, '2026-12-09')]).id).toBe(C!.id);
    expect(prossimaSeduta(sc, [fatto(C!.id, '2026-12-11'), fatto(A!.id, '2026-12-07')]).id).toBe(A!.id);
    // Una seduta lasciata a metà non fa avanzare la rotazione.
    expect(prossimaSeduta(sc, [fatto(A!.id, '2026-12-07'), fatto(B!.id, '2026-12-09', false)]).id).toBe(B!.id);
  });
});

describe('progressione dei pesi', () => {
  const schema = { serie: 3, ripMin: 8, ripMax: 10, rir: 2 };

  it('primo giro: nessun peso imposto', () => {
    const s = suggerisci({ chiave: 'squat', schema, scarico: false, storico: [] });
    expect(s.kg).toBeNull();
    expect(s.rip).toBe(10);
  });

  it('tutte le serie al massimo: si sale del passo dell\'esercizio', () => {
    const s = suggerisci({ chiave: 'squat', schema, scarico: false, storico: [seduta('2026-12-07', 'squat', serie(60, 10, 10, 10))] });
    expect(s.kg).toBe(62.5);
    expect(s.rip).toBe(8);
    const m = suggerisci({ chiave: 'curl-manubri', schema: { serie: 3, ripMin: 10, ripMax: 15, rir: 1 }, scarico: false, storico: [seduta('2026-12-07', 'curl-manubri', serie(12, 15, 15, 15))] });
    expect(m.kg).toBe(13);
  });

  it('dentro il range: stesso peso, una ripetizione in più', () => {
    const s = suggerisci({ chiave: 'squat', schema, scarico: false, storico: [seduta('2026-12-07', 'squat', serie(60, 10, 9, 8))] });
    expect(s.kg).toBe(60);
    expect(s.rip).toBe(9);
  });

  it('usa la seduta più recente', () => {
    const storico = [seduta('2026-12-07', 'squat', serie(60, 10, 10, 10)), seduta('2026-12-11', 'squat', serie(62.5, 8, 8, 8))];
    expect(suggerisci({ chiave: 'squat', schema, scarico: false, storico }).kg).toBe(62.5);
  });

  it('troppo pesante: si scende', () => {
    const s = suggerisci({ chiave: 'squat', schema, scarico: false, storico: [seduta('2026-12-07', 'squat', serie(80, 7, 6, 6))] });
    expect(s.kg).toBe(75);
  });

  it('cambio di blocco: ricalcola dal massimale', () => {
    // 60 × 10 → massimale 80; 4 ripetizioni con 2 in tasca = 6 a cedimento: 80 / 1,2 ≈ 66,7 → 65
    const s = suggerisci({ chiave: 'squat', schema: { serie: 4, ripMin: 4, ripMax: 6, rir: 2 }, scarico: false, storico: [seduta('2026-12-07', 'squat', serie(60, 10, 10, 10))] });
    expect(s.kg).toBe(65);
    expect(s.rip).toBe(4);
  });

  it('scarico: −10% arrotondato verso il basso', () => {
    const s = suggerisci({ chiave: 'panca', schema, scarico: true, storico: [seduta('2026-12-07', 'panca', serie(70, 10, 9, 9))] });
    expect(s.kg).toBe(62.5);
  });

  it('dopo lo scarico si riparte dall\'ultima seduta normale', () => {
    const normale = seduta('2026-12-07', 'squat', serie(80, 10, 10, 10));
    const scarico = { ...seduta('2026-12-14', 'squat', serie(72.5, 8, 8)), scarico: true };
    expect(suggerisci({ chiave: 'squat', schema, scarico: false, storico: [normale, scarico] }).kg).toBe(82.5);
    expect(suggerisci({ chiave: 'squat', schema, scarico: true, storico: [normale, scarico] }).kg).toBe(70);
  });

  it('a corpo libero: la progressione aggiunge zavorra', () => {
    const s = suggerisci({ chiave: 'trazioni', schema, scarico: false, storico: [seduta('2026-12-07', 'trazioni', serie(0, 10, 10, 10))] });
    expect(s.kg).toBe(2.5);
    expect(s.motivo).toContain('zavorra');
  });

  it('ignora sedute non chiuse e serie non fatte', () => {
    const aperta = { ...seduta('2026-12-09', 'squat', serie(100, 10, 10, 10)), finitoIl: undefined };
    const nonFatte = seduta('2026-12-08', 'squat', [{ kg: 90, rip: 10, fatta: false }]);
    const s = suggerisci({ chiave: 'squat', schema, scarico: false, storico: [seduta('2026-12-07', 'squat', serie(60, 9, 9, 9)), aperta, nonFatte] });
    expect(s.kg).toBe(60);
  });

  it('volume, record e andamento', () => {
    const a = seduta('2026-12-07', 'squat', serie(60, 10, 10));
    const b = seduta('2026-12-09', 'squat', serie(65, 10, 9));
    expect(volume(a)).toBe(1200);
    expect(recordDellaSeduta(b, [a, b])).toEqual(['squat']);
    expect(recordDellaSeduta(a, [a, b])).toEqual([]);
    expect(andamentoEsercizio('squat', [b, a]).map((p) => p.giorno)).toEqual(['2026-12-07', '2026-12-09']);
    expect(massimaleStimato(100, 1)).toBe(100);
    expect(arrotondaPeso(63.1, 2.5)).toBe(62.5);
  });
});

describe('alimentazione', () => {
  const profilo: ProfiloFisico = { sesso: 'm', anni: 18, altezzaCm: 178, pesoKg: 70, attivita: 'bassa', contaKcal: true, aggiustamentoKcal: 0 };

  it('metabolismo e obiettivi', () => {
    expect(metabolismoBasale(profilo, 70)).toBeCloseTo(700 + 1112.5 - 90 + 5);
    const massa = obiettivi(profilo, FASI[0]!, 70);
    expect(massa.mantenimento).toBe(2600);
    expect(massa.kcal).toBe(2850);
    expect(massa.proteine).toBe(125);
    expect(massa.acqua).toBe(10);
    const def = obiettivi(profilo, FASI[1]!, 70);
    expect(def.kcal).toBe(2200);
    expect(def.proteine).toBe(140);
  });

  it('sotto i 18 anni il deficit resta leggero', () => {
    const def = obiettivi({ ...profilo, anni: 17 }, FASI[1]!, 70);
    expect(def.deltaKcal).toBe(-300);
  });

  it('l\'aggiustamento sposta le calorie', () => {
    expect(obiettivi({ ...profilo, aggiustamentoKcal: 150 }, FASI[0]!, 70).kcal).toBe(3000);
  });

  const pesate = (dal: string, valori: number[]): MisuraCorpo[] =>
    valori.map((p, i) => {
      const d = new Date(`${dal}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return { giorno: d.toISOString().slice(0, 10), pesoKg: p, aggiornatoIl: '' };
    });

  it('media e peso attuale', () => {
    const m = pesate('2027-01-01', [70, 70.4, 70.2]);
    expect(mediaPeso(m, '2027-01-03')!.media).toBeCloseTo(70.2);
    expect(pesoAttuale(m, '2027-01-03', profilo)).toBe(70.2);
    expect(pesoAttuale([], '2027-01-03', profilo)).toBe(70);
  });

  it('andamento: pochi dati, in linea, troppo lento, troppo veloce', () => {
    expect(andamentoPeso(pesate('2027-01-01', [70, 70]), 'massa', '2027-01-14').stato).toBe('pochi-dati');
    const due = (a: number, b: number) => [...pesate('2027-01-01', Array(7).fill(a)), ...pesate('2027-01-08', Array(7).fill(b))];
    expect(andamentoPeso(due(70, 70.15), 'massa', '2027-01-14').stato).toBe('in-linea');
    const ferma = andamentoPeso(due(70, 70), 'massa', '2027-01-14');
    expect(ferma.stato).toBe('lento');
    expect(ferma.correzione).toBe(150);
    expect(andamentoPeso(due(70, 69.5), 'definizione', '2027-01-14').stato).toBe('in-linea');
    const giu = andamentoPeso(due(70, 68.9), 'definizione', '2027-01-14');
    expect(giu.stato).toBe('veloce');
    expect(giu.correzione).toBe(150);
    const ferma2 = andamentoPeso(due(70, 70), 'definizione', '2027-01-14');
    expect(ferma2.correzione).toBe(-150);
  });

  it('totali e cibi recenti', () => {
    const g = { giorno: '2027-01-01', acqua: 0, verdure: 0, aggiornatoIl: '', voci: [
      { id: '1', nome: 'Petto di pollo', proteine: 35, kcal: 165, ora: '' },
      { id: '2', nome: 'Panino della mensa', proteine: 15, kcal: 450, ora: '' },
    ] };
    expect(totali(g)).toEqual({ proteine: 50, kcal: 615 });
    expect(cibiRecenti([g]).map((c) => c.nome)).toEqual(['Panino della mensa']);
  });
});

describe('demo', () => {
  it('otto settimane di sedute con pesi che salgono, tutte marcate demo', () => {
    const d = generaDemoFisico('2026-12-09');
    expect(d.schede[0]!.inizio).toBe('2026-10-12');
    expect(d.allenamenti.length).toBeGreaterThan(15);
    expect(d.allenamenti.every((a) => a.demo && a.finitoIl && a.giorno < '2026-12-09')).toBe(true);
    const squat = andamentoEsercizio('squat', d.allenamenti);
    expect(squat[squat.length - 1]!.massimale).toBeGreaterThan(squat[0]!.massimale);
    expect(d.alimentazione.every((g) => g.giorno < '2026-12-09')).toBe(true);
    expect(generaDemoFisico('2026-12-09').allenamenti.length).toBe(d.allenamenti.length);
  });
});
