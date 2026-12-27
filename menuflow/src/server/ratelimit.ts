import 'server-only';
import { headers } from 'next/headers';
import { AppError } from '@/lib/errors';
import { sha256 } from './crypto';
import { system } from './db';

/** Finestra fissa su database: vale anche con più istanze dell'applicazione. */
export async function rateLimit(key: string, max: number, seconds: number, message?: string): Promise<void> {
  const [row] = await system((sql) => sql<{ count: number }[]>`
    insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count`);
  if (row.count > max) throw new AppError(message ?? 'Troppe richieste ravvicinate. Aspetta un momento e riprova.', 429);
}

/** Impronta dell'indirizzo, mai salvata in chiaro. Vive solo nei contatori, che scadono. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  // Ogni proxy aggiunge in coda l'indirizzo che vede: ciò che sta più a sinistra lo scrive il visitatore e può essere falso.
  const hops = Number(process.env.TRUSTED_PROXIES) || 1;
  const ip = h.get('x-forwarded-for')?.split(',').at(-hops)?.trim() || h.get('x-real-ip') || 'locale';
  return sha256(`ip:${ip}:${new Date().toISOString().slice(0, 10)}`).slice(0, 24);
}
