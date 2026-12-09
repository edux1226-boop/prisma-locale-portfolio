import { describe, expect, it } from 'vitest';
import { csvLog, icsPromemoria } from './esporta';
import { IMPOSTAZIONI_PREDEFINITE } from './tipi';
import { AREA, log, task } from './test/fabbrica';

describe('CSV dei log', () => {
  const t1 = task({ id: 't1', titolo: 'Lettura; "seria"' });
  const t2 = task({ id: 't2', titolo: 'Corsa', tipo: 'contatore', unita: 'km' });
  const righe = csvLog(
    [log(t2, '2026-03-02', 2.5), log(t1, '2026-03-01'), { ...log(t1, '2026-03-03'), annullatoIl: '2026-03-03T18:00:00Z', aPosteriori: true }],
    [t1, t2],
    [AREA],
    'Europe/Rome',
  )
    .replace('﻿', '')
    .trim()
    .split('\r\n');

  it('ha intestazione, BOM e righe in ordine di giorno', () => {
    expect(righe[0]).toBe('giorno;ora;task;area;tipo;quantita;unita;a_posteriori;annullato;origine;demo');
    expect(righe.slice(1).map((r) => r.slice(0, 10))).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
  });

  it('protegge separatori e virgolette, usa la virgola decimale e l\'ora locale', () => {
    expect(righe[1]).toContain('"Lettura; ""seria"""');
    expect(righe[1]!.split(';')[1]).toBe('18:00'); // 17:00Z = 18:00 a Roma d'inverno
    expect(righe[2]).toContain(';2,5;km;');
  });

  it('segna annullati e a posteriori', () => {
    expect(righe[3]).toMatch(/;sì;sì;/);
  });

  it('un task cancellato non rompe l\'export', () => {
    const csv = csvLog([log(task({ id: 'sparito' }), '2026-03-01')], [], [], 'Europe/Rome');
    expect(csv).toContain('(task eliminato)');
  });
});

describe('promemoria come calendario', () => {
  const adesso = new Date('2026-12-09T23:30:00Z'); // a Roma è già il 10
  it('nessun promemoria attivo: niente file', () => {
    expect(icsPromemoria(IMPOSTAZIONI_PREDEFINITE, { adesso })).toBeNull();
  });

  it('eventi giornalieri con avviso all\'ora scelta, in ora locale', () => {
    const ics = icsPromemoria(
      { ...IMPOSTAZIONI_PREDEFINITE, promemoria: { mattina: { attivo: true, ora: 7 * 60 + 45 }, sera: { attivo: true, ora: 21 * 60 + 30 } } },
      { adesso, url: 'https://passo.example' },
    )!;
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261210T074500');
    expect(ics).toContain('DTSTART:20261210T213000');
    expect(ics.match(/RRULE:FREQ=DAILY/g)).toHaveLength(2);
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain("SUMMARY:Passo · com'è andata?");
    expect(ics.split('\r\n').every((r) => new TextEncoder().encode(r).length <= 75)).toBe(true);
  });
});
