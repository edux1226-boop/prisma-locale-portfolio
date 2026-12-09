import { describe, expect, it } from 'vitest';
import {
  aggiungiGiorni, aggiungiMesi, differenzaGiorni, fineMese, giornoLogico, giornoSettimana,
  inizioSettimana, intervalloGiorni, isGiornoKey, oraOrologio,
} from './giorno';

const ROMA = { fineGiornataMin: 240, fuso: 'Europe/Rome' };
const lg = (iso: string, opz = ROMA) => giornoLogico(new Date(iso), opz);

describe('giorno logico con fine giornata alle 04:00', () => {
  it('le 02:30 contano per il giorno prima', () => {
    expect(lg('2026-12-08T01:30:00Z')).toBe('2026-12-07'); // 02:30 a Roma
  });
  it('le 03:59 contano ancora per il giorno prima, le 04:00 no', () => {
    expect(lg('2026-12-08T02:59:00Z')).toBe('2026-12-07');
    expect(lg('2026-12-08T03:00:00Z')).toBe('2026-12-08');
  });
  it('a mezzogiorno il giorno è quello di calendario', () => {
    expect(lg('2026-12-08T11:00:00Z')).toBe('2026-12-08');
  });
  it('in estate usa l\'ora legale (UTC+2)', () => {
    expect(lg('2026-07-10T00:30:00Z')).toBe('2026-07-09'); // 02:30 CEST
    expect(lg('2026-07-10T02:00:00Z')).toBe('2026-07-10'); // 04:00 CEST
  });
  it('la notte del ritorno all\'ora solare (25 ottobre 2026) resta nel 24 fino alle 04:00', () => {
    expect(lg('2026-10-25T00:30:00Z')).toBe('2026-10-24'); // 02:30 CEST
    expect(lg('2026-10-25T01:30:00Z')).toBe('2026-10-24'); // 02:30 CET (ripetuta)
    expect(lg('2026-10-25T02:30:00Z')).toBe('2026-10-24'); // 03:30 CET
    expect(lg('2026-10-25T03:00:00Z')).toBe('2026-10-25'); // 04:00 CET
  });
  it('la notte del passaggio all\'ora legale (29 marzo 2026) non perde il giorno', () => {
    expect(lg('2026-03-29T00:30:00Z')).toBe('2026-03-28'); // 01:30 CET
    expect(lg('2026-03-29T01:00:00Z')).toBe('2026-03-28'); // 03:00 CEST
    expect(lg('2026-03-29T02:00:00Z')).toBe('2026-03-29'); // 04:00 CEST
  });
  it('con fine giornata a mezzanotte vale il calendario', () => {
    expect(lg('2026-12-08T01:30:00Z', { ...ROMA, fineGiornataMin: 0 })).toBe('2026-12-08');
  });
  it('a capodanno alle 02:00 è ancora il 31 dicembre', () => {
    expect(lg('2027-01-01T01:00:00Z')).toBe('2026-12-31');
  });
  it('il fuso è quello impostato, non quello del dispositivo', () => {
    expect(lg('2026-12-08T03:30:00Z', { fineGiornataMin: 240, fuso: 'America/New_York' })).toBe('2026-12-07');
  });
  it('ora dell\'orologio nel fuso', () => {
    expect(oraOrologio(new Date('2026-12-08T17:00:00Z'), 'Europe/Rome')).toBe(18);
    expect(oraOrologio(new Date('2026-07-08T17:00:00Z'), 'Europe/Rome')).toBe(19);
  });
});

describe('aritmetica di calendario', () => {
  it('somma giorni attraverso i cambi d\'ora', () => {
    expect(aggiungiGiorni('2026-03-28', 1)).toBe('2026-03-29');
    expect(aggiungiGiorni('2026-03-28', 2)).toBe('2026-03-30');
    expect(aggiungiGiorni('2026-10-24', 2)).toBe('2026-10-26');
    expect(aggiungiGiorni('2026-12-31', 1)).toBe('2027-01-01');
    expect(aggiungiGiorni('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('differenza in giorni', () => {
    expect(differenzaGiorni('2026-03-01', '2026-04-01')).toBe(31);
    expect(differenzaGiorni('2026-10-01', '2026-11-01')).toBe(31);
    expect(intervalloGiorni('2026-03-28', '2026-03-31')).toHaveLength(4);
  });
  it('giorno della settimana e inizio settimana', () => {
    expect(giornoSettimana('2026-12-09')).toBe(3); // mercoledì
    expect(giornoSettimana('2026-12-13')).toBe(7);
    expect(inizioSettimana('2026-12-09', 1)).toBe('2026-12-07');
    expect(inizioSettimana('2026-12-13', 1)).toBe('2026-12-07');
    expect(inizioSettimana('2026-12-09', 7)).toBe('2026-12-06');
    expect(inizioSettimana('2026-12-06', 7)).toBe('2026-12-06');
  });
  it('mesi', () => {
    expect(fineMese('2028-02-10')).toBe('2028-02-29');
    expect(aggiungiMesi('2026-01-31', 1)).toBe('2026-02-28');
    expect(aggiungiMesi('2026-01-15', -1)).toBe('2025-12-15');
  });
  it('valida le chiavi', () => {
    expect(isGiornoKey('2026-02-29')).toBe(false);
    expect(isGiornoKey('2028-02-29')).toBe(true);
    expect(isGiornoKey('2026-13-01')).toBe(false);
    expect(isGiornoKey('ieri')).toBe(false);
  });
});
