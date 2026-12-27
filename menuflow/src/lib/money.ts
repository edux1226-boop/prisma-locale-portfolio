const formatters = new Map<string, Intl.NumberFormat>();

export function money(cents: number, currency = 'EUR', locale = 'it-IT'): string {
  const key = `${currency}|${locale}`;
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.NumberFormat(locale, { style: 'currency', currency })));
  return f.format(cents / 100);
}

/** "12,50", "€ 12.50", "1.200,00" → centesimi. null se non è un prezzo leggibile. */
export function parseCents(input: string): number | null {
  let s = input.replace(/[€\s]|eur(o)?/gi, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  // L'ultimo separatore è quello decimale solo se seguito da 1 o 2 cifre.
  if (last >= 0 && s.length - last - 1 <= 2) s = `${s.slice(0, last).replace(/[.,]/g, '')}.${s.slice(last + 1)}`;
  else s = s.replace(/[.,]/g, '');
  const cents = Math.round(Number(s) * 100);
  return Number.isFinite(cents) && cents <= 10_000_00 ? cents : null;
}

export const centsToInput = (cents: number | null): string =>
  cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',');
