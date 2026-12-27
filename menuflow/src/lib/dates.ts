export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** Mese di abbonamento che contiene `now`, ancorato al giorno di attivazione. */
export function monthWindow(anchor: Date, now = new Date()): { start: Date; end: Date } {
  let k = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth();
  if (addMonths(anchor, k) > now) k--;
  return { start: addMonths(anchor, k), end: addMonths(anchor, k + 1) };
}

export function yearWindow(anchor: Date, now = new Date()): { start: Date; end: Date } {
  let k = now.getUTCFullYear() - anchor.getUTCFullYear();
  if (addMonths(anchor, k * 12) > now) k--;
  return { start: addMonths(anchor, k * 12), end: addMonths(anchor, (k + 1) * 12) };
}

const TZ = 'Europe/Rome';
const day = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
const dayTime = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ });
const hour = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
export const fmtDate = (d: Date | string | null) => (d ? day.format(new Date(d)) : 'non impostata');
export const fmtDateTime = (d: Date | string) => dayTime.format(new Date(d));
export const fmtTime = (d: Date | string) => hour.format(new Date(d));
/** Valore per <input type="date">. */
export const isoDay = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');
