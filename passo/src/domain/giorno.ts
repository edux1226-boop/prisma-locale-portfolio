/**
 * Giorni come chiavi `YYYY-MM-DD` e aritmetica di calendario pura.
 *
 * Nessun calcolo qui usa millisecondi tra due istanti locali: aggiungere un giorno è
 * aritmetica sul calendario (in UTC, dove non esiste l'ora legale), quindi il passaggio
 * all'ora legale o solare non può mai spostare o duplicare un giorno.
 */

export type GiornoKey = string;

/** Giorno della settimana ISO: 1 = lunedì … 7 = domenica. */
export type GiornoSettimana = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const RE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isGiornoKey(v: unknown): v is GiornoKey {
  if (typeof v !== 'string') return false;
  const m = RE_KEY.exec(v);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= giorniNelMeseDi(y, mo);
}

export function parseGiorno(k: GiornoKey): { y: number; m: number; d: number } {
  const m = RE_KEY.exec(k);
  if (!m) throw new Error(`Giorno non valido: ${k}`);
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function creaGiorno(y: number, m: number, d: number): GiornoKey {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function utcMs(k: GiornoKey): number {
  const { y, m, d } = parseGiorno(k);
  return Date.UTC(y, m - 1, d);
}

function daUtcMs(ms: number): GiornoKey {
  const dt = new Date(ms);
  return creaGiorno(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

const GIORNO_MS = 86_400_000;

export function aggiungiGiorni(k: GiornoKey, n: number): GiornoKey {
  return daUtcMs(utcMs(k) + n * GIORNO_MS);
}

/** Numero di giorni da `a` a `b` (positivo se b è dopo a). */
export function differenzaGiorni(a: GiornoKey, b: GiornoKey): number {
  return Math.round((utcMs(b) - utcMs(a)) / GIORNO_MS);
}

export function giornoSettimana(k: GiornoKey): GiornoSettimana {
  const dow = new Date(utcMs(k)).getUTCDay(); // 0 = domenica
  return (dow === 0 ? 7 : dow) as GiornoSettimana;
}

/** Primo giorno della settimana che contiene `k`. `primo` è ISO (1 = lunedì, 7 = domenica). */
export function inizioSettimana(k: GiornoKey, primo: GiornoSettimana = 1): GiornoKey {
  const dow = giornoSettimana(k);
  const indietro = (dow - primo + 7) % 7;
  return aggiungiGiorni(k, -indietro);
}

export function fineSettimana(k: GiornoKey, primo: GiornoSettimana = 1): GiornoKey {
  return aggiungiGiorni(inizioSettimana(k, primo), 6);
}

export function giorniNelMeseDi(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function inizioMese(k: GiornoKey): GiornoKey {
  const { y, m } = parseGiorno(k);
  return creaGiorno(y, m, 1);
}

export function fineMese(k: GiornoKey): GiornoKey {
  const { y, m } = parseGiorno(k);
  return creaGiorno(y, m, giorniNelMeseDi(y, m));
}

export function aggiungiMesi(k: GiornoKey, n: number): GiornoKey {
  const { y, m, d } = parseGiorno(k);
  const totale = y * 12 + (m - 1) + n;
  const ny = Math.floor(totale / 12);
  const nm = (totale % 12) + 1;
  return creaGiorno(ny, nm, Math.min(d, giorniNelMeseDi(ny, nm)));
}

export function inizioAnno(k: GiornoKey): GiornoKey {
  return creaGiorno(parseGiorno(k).y, 1, 1);
}

export function fineAnno(k: GiornoKey): GiornoKey {
  return creaGiorno(parseGiorno(k).y, 12, 31);
}

/** Tutti i giorni da `da` a `a` inclusi. Vuoto se `a` è prima di `da`. */
export function intervalloGiorni(da: GiornoKey, a: GiornoKey): GiornoKey[] {
  const n = differenzaGiorni(da, a);
  const out: GiornoKey[] = [];
  for (let i = 0; i <= n; i++) out.push(aggiungiGiorni(da, i));
  return out;
}

export function minGiorno(a: GiornoKey, b: GiornoKey): GiornoKey {
  return a <= b ? a : b;
}

export function maxGiorno(a: GiornoKey, b: GiornoKey): GiornoKey {
  return a >= b ? a : b;
}

/* ------------------------------------------------------------------ */
/* Orologio nel fuso scelto e giorno logico                            */
/* ------------------------------------------------------------------ */

export interface OpzioniGiorno {
  /** Minuti dopo la mezzanotte in cui finisce la giornata (240 = 04:00). */
  fineGiornataMin: number;
  /** Fuso IANA, es. `Europe/Rome`. */
  fuso: string;
}

export interface PartiOrologio {
  y: number;
  m: number;
  d: number;
  ora: number;
  minuto: number;
}

const formatter = new Map<string, Intl.DateTimeFormat>();

function formatterPer(fuso: string): Intl.DateTimeFormat {
  let f = formatter.get(fuso);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-GB', {
        timeZone: fuso,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });
    } catch {
      // Fuso sconosciuto: si ripiega su Europe/Rome, mai su un errore.
      f = formatterPer('Europe/Rome');
    }
    formatter.set(fuso, f);
  }
  return f;
}

/** Data e ora "da orologio da muro" di un istante nel fuso indicato. */
export function partiOrologio(istante: Date, fuso: string): PartiOrologio {
  const parti = formatterPer(fuso).formatToParts(istante);
  const val = (t: string) => Number(parti.find((p) => p.type === t)?.value ?? 0);
  return { y: val('year'), m: val('month'), d: val('day'), ora: val('hour') % 24, minuto: val('minute') };
}

/** Il giorno di calendario (a mezzanotte) di un istante nel fuso. */
export function giornoCalendario(istante: Date, fuso: string): GiornoKey {
  const p = partiOrologio(istante, fuso);
  return creaGiorno(p.y, p.m, p.d);
}

/**
 * Il giorno "vissuto": prima dell'ora di fine giornata si è ancora nel giorno precedente.
 * Con fine alle 04:00, le 02:30 di martedì appartengono a lunedì.
 */
export function giornoLogico(istante: Date, opz: OpzioniGiorno): GiornoKey {
  const p = partiOrologio(istante, opz.fuso);
  const oggi = creaGiorno(p.y, p.m, p.d);
  return p.ora * 60 + p.minuto < opz.fineGiornataMin ? aggiungiGiorni(oggi, -1) : oggi;
}

/** Ora (0–23) dell'orologio nel fuso: per le statistiche sulle fasce orarie. */
export function oraOrologio(istante: Date, fuso: string): number {
  return partiOrologio(istante, fuso).ora;
}

/** Data JavaScript a mezzogiorno locale del giorno: sicura per date-fns e per la formattazione. */
export function giornoADate(k: GiornoKey): Date {
  const { y, m, d } = parseGiorno(k);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function formatoOra(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
