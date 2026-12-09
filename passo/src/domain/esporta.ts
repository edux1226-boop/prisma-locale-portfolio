/**
 * Esportazioni "leggibili": i log in CSV (per Excel o Numbers) e i promemoria come
 * eventi ricorrenti di calendario (.ics), l'unico modo affidabile per avere una
 * notifica all'ora giusta su iPhone senza un server.
 */
import { formatoOra, giornoCalendario, partiOrologio } from './giorno';
import type { Area, Impostazioni, Log, Task } from './tipi';

const SEP = ';';

function cella(v: string | number | undefined): string {
  const s = v === undefined ? '' : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Numeri con la virgola decimale, come li aspetta Excel in italiano. */
function numero(n: number): string {
  return String(n).replace('.', ',');
}

/**
 * Un evento per riga, compresi quelli annullati (colonna dedicata): è il registro
 * completo, non un riassunto. Separatore ";" e BOM, così Excel lo apre bene.
 */
export function csvLog(logs: Log[], task: Task[], aree: Area[], fuso: string): string {
  const perTask = new Map(task.map((t) => [t.id, t]));
  const perArea = new Map(aree.map((a) => [a.id, a]));
  const intestazione = ['giorno', 'ora', 'task', 'area', 'tipo', 'quantita', 'unita', 'a_posteriori', 'annullato', 'origine', 'demo'];
  const righe = [...logs]
    .sort((a, b) => (a.giorno === b.giorno ? a.timestamp.localeCompare(b.timestamp) : a.giorno.localeCompare(b.giorno)))
    .map((l) => {
      const t = perTask.get(l.taskId);
      const a = t ? perArea.get(t.areaId) : undefined;
      const o = partiOrologio(new Date(l.timestamp), fuso);
      return [
        l.giorno,
        formatoOra(o.ora * 60 + o.minuto),
        t?.titolo ?? '(task eliminato)',
        a?.nome ?? '',
        t?.tipo === 'contatore' ? 'contatore' : 'check',
        numero(l.quantita),
        t?.unita ?? '',
        l.aPosteriori ? 'sì' : 'no',
        l.annullatoIl ? 'sì' : 'no',
        l.origine ?? '',
        l.demo ? 'sì' : 'no',
      ]
        .map(cella)
        .join(SEP);
    });
  return `\uFEFF${[intestazione.join(SEP), ...righe].join('\r\n')}\r\n`;
}

function testoIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function dataIcs(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Spezza le righe oltre 75 ottetti come chiede RFC 5545. */
function piega(riga: string): string {
  const out: string[] = [];
  let resto = riga;
  const enc = new TextEncoder();
  while (enc.encode(resto).length > 75) {
    let n = 74;
    while (enc.encode(resto.slice(0, n)).length > 74) n--;
    out.push(resto.slice(0, n));
    resto = ` ${resto.slice(n)}`;
  }
  out.push(resto);
  return out.join('\r\n');
}

export interface OpzioniIcs {
  adesso: Date;
  /** Indirizzo dell'app, aggiunto all'evento per aprirla con un tocco. */
  url?: string;
}

/**
 * Promemoria attivi come eventi giornalieri con avviso. L'ora è "fluttuante" (senza fuso):
 * resta alle 8:00 ovunque tu sia, come una sveglia.
 */
export function icsPromemoria(imp: Pick<Impostazioni, 'promemoria' | 'fuso'>, opz: OpzioniIcs): string | null {
  const voci = [
    { chiave: 'mattina', p: imp.promemoria.mattina, titolo: 'Passo · la tua giornata', testo: 'Apri Passo e scegli da cosa cominciare.' },
    { chiave: 'sera', p: imp.promemoria.sera, titolo: "Passo · com'è andata?", testo: 'Segna quello che hai fatto e scrivi una riga sulla giornata.' },
  ].filter((v) => v.p.attivo);
  if (voci.length === 0) return null;

  const giorno = giornoCalendario(opz.adesso, imp.fuso).replace(/-/g, '');
  const righe = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Passo//Promemoria//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const v of voci) {
    const hh = String(Math.floor(v.p.ora / 60)).padStart(2, '0');
    const mm = String(v.p.ora % 60).padStart(2, '0');
    righe.push(
      'BEGIN:VEVENT',
      `UID:passo-${v.chiave}@passo.app`,
      `DTSTAMP:${dataIcs(opz.adesso)}`,
      `DTSTART:${giorno}T${hh}${mm}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${testoIcs(v.titolo)}`,
      `DESCRIPTION:${testoIcs(opz.url ? `${v.testo}\n${opz.url}` : v.testo)}`,
      ...(opz.url ? [`URL:${opz.url}`] : []),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${testoIcs(v.titolo)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  righe.push('END:VCALENDAR');
  return `${righe.map(piega).join('\r\n')}\r\n`;
}
