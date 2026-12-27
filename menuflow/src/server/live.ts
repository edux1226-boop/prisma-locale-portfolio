import 'server-only';
import postgres from 'postgres';
import { env } from './env';
import { logError } from './log';

/**
 * Una sola connessione in ascolto per processo, condivisa da tutti gli schermi collegati.
 * Serve una connessione diretta o in modalità sessione: con un pooler in modalità
 * transazione si imposta DATABASE_LISTEN_URL.
 */
type Listener = (kind: string) => void;
type Hub = { rooms: Map<string, Set<Listener>>; ready: Promise<unknown> | null };
const store = globalThis as unknown as { __mfHub?: Hub };
const hub = (): Hub => (store.__mfHub ??= { rooms: new Map(), ready: null });

function start() {
  const h = hub();
  h.ready ??= (async () => {
    const sql = postgres(process.env.DATABASE_LISTEN_URL || env.databaseUrl, { max: 1, idle_timeout: 0, max_lifetime: 0, prepare: false });
    await sql.listen('service', (raw) => {
      const { rid, t } = JSON.parse(raw) as { rid: string; t: string };
      h.rooms.get(rid)?.forEach((fn) => fn(t));
    }, () => {
      // Dopo una riconnessione può essersi perso qualcosa: tutti rileggono.
      h.rooms.forEach((room) => room.forEach((fn) => fn('resync')));
    });
  })().catch((e) => { h.ready = null; logError('live.listen', e); });
}

export function subscribe(rid: string, fn: Listener): () => void {
  start();
  const { rooms } = hub();
  if (!rooms.has(rid)) rooms.set(rid, new Set());
  rooms.get(rid)!.add(fn);
  return () => { rooms.get(rid)?.delete(fn); if (!rooms.get(rid)?.size) rooms.delete(rid); };
}
