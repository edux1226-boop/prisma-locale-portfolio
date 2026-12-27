import 'server-only';
import { ZodError } from 'zod';
import { AppError, type Result } from '@/lib/errors';
import { logError } from './log';

/** next/navigation usa eccezioni per redirect e notFound: vanno lasciate passare. */
const isNavigation = (e: unknown) =>
  typeof e === 'object' && e !== null && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_');

export function describe(e: unknown, where: string): string {
  if (e instanceof AppError) return e.message;
  if (e instanceof ZodError) return e.issues[0]?.message ?? 'Dati non validi.';
  logError(where, e);
  return 'Qualcosa non ha funzionato dalla nostra parte. Riprova; se si ripete, contatta l\'assistenza.';
}

/** Ogni server action passa da qui: chi la chiama riceve sempre un esito con un messaggio leggibile. */
export async function act<T>(where: string, fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (isNavigation(e)) throw e;
    return { ok: false, error: describe(e, where) };
  }
}
