// Manutenzione quotidiana: rinnovi in scadenza, sessioni vecchie, clienti eliminati da più di 30 giorni.
// Uso: npm run jobs   (da pianificare una volta al giorno; ripeterla non fa danni)
import { need } from './env.mjs';

const url = `${(process.env.JOBS_URL || need('APP_URL')).replace(/\/+$/, '')}/api/cron`;
const res = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${need('CRON_SECRET')}` }, signal: AbortSignal.timeout(120_000) }).catch((e) => ({ ok: false, status: e.message, text: async () => '' }));
console.log(res.ok ? `manutenzione eseguita: ${await res.text()}` : `manutenzione non riuscita (${res.status}) su ${url}`);
process.exitCode = res.ok ? 0 : 1;
