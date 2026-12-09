/**
 * "Chiedi a Claude": costruisce un prompt in italiano da copiare in una chat.
 * Niente rete: il testo resta sul dispositivo finché l'utente non lo incolla da qualche parte.
 */
import type { StatoArgomento } from './tipi';

export type TempoPrompt = 15 | 30 | 60 | 120;
export type FormatoPrompt = 'spiegazione' | 'domande' | 'progetto';

export interface ArgomentoPrompt {
  titolo: string;
  perche: string;
  stato: StatoArgomento;
  note: string;
  cosaHoImparato: string;
  minuti: number;
}

export interface RichiestaPrompt {
  tempo: TempoPrompt;
  formato: FormatoPrompt;
  /** 1–5, dal diario di oggi se c'è. */
  umore?: number;
  energia?: number;
  /** L'argomento scelto; senza, Claude aiuta a scegliere tra `altri`. */
  argomento?: ArgomentoPrompt;
  altri: ArgomentoPrompt[];
}

export const TEMPI: { valore: TempoPrompt; etichetta: string }[] = [
  { valore: 15, etichetta: '15 min' },
  { valore: 30, etichetta: '30 min' },
  { valore: 60, etichetta: '1 ora' },
  { valore: 120, etichetta: '2 ore +' },
];

export const FORMATI: { valore: FormatoPrompt; etichetta: string }[] = [
  { valore: 'spiegazione', etichetta: 'Spiegamelo' },
  { valore: 'domande', etichetta: 'Fammi domande' },
  { valore: 'progetto', etichetta: 'Una cosa pratica' },
];

const STATI: Record<StatoArgomento, string> = {
  'da-iniziare': 'da iniziare',
  'in-corso': 'in corso',
  'in-pausa': 'in pausa',
  completato: 'completato',
};

export function testoTempo(t: TempoPrompt): string {
  return t === 15 ? '15 minuti' : t === 30 ? "mezz'ora" : t === 60 ? "un'ora" : 'due ore o più';
}

function taglia(s: string, max: number): string {
  const t = s.trim().replace(/\n{3,}/g, '\n\n');
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

function minutiTesto(m: number): string {
  if (m <= 0) return 'non ci ho ancora passato tempo';
  if (m < 90) return `ci ho passato ${m} minuti`;
  const ore = Math.round((m / 60) * 2) / 2;
  return `ci ho passato circa ${String(ore).replace('.', ',')} ore`;
}

/** Versione breve per gli elenchi: "45 min", "circa 2,5 ore", niente se zero. */
function minutiBreve(m: number): string {
  if (m <= 0) return '';
  if (m < 90) return `${m} min`;
  return `circa ${String(Math.round((m / 60) * 2) / 2).replace('.', ',')} ore`;
}

function comeMiSento(umore?: number, energia?: number): string[] {
  const righe: string[] = [];
  const parti: string[] = [];
  if (umore !== undefined) parti.push(umore <= 2 ? "l'umore è basso" : umore >= 4 ? "l'umore è buono" : "l'umore è nella media");
  if (energia !== undefined) parti.push(energia <= 2 ? 'ho poca energia' : energia >= 4 ? 'ho parecchia energia' : 'ho un’energia normale');
  if (parti.length) righe.push(`Oggi ${parti.join(' e ')}.`);
  if (energia !== undefined && energia <= 2) righe.push('Tienilo leggero: frasi brevi, esempi concreti, niente muri di testo.');
  else if (energia !== undefined && energia >= 4) righe.push('Puoi spingere: va bene anche qualcosa di impegnativo.');
  return righe;
}

function istruzioneFormato(f: FormatoPrompt, tempo: string): string {
  switch (f) {
    case 'spiegazione':
      return `Spiegamelo in modo che in ${tempo} io capisca davvero un pezzo: parti da un esempio concreto, poi il concetto, poi un errore comune. Chiudi con 3 domande per verificare se ho capito.`;
    case 'domande':
      return `Fammi da insegnante: una domanda alla volta, aspetta la mia risposta, correggimi con gentilezza e alza il livello man mano. Andiamo avanti per circa ${tempo}.`;
    case 'progetto':
      return `Proponimi una piccola cosa pratica da fare in ${tempo} (un esperimento, un esercizio, uno schema da disegnare) che mi faccia capire l'argomento facendolo. Dammi i passi e cosa dovrei osservare.`;
  }
}

function descrivi(a: ArgomentoPrompt): string {
  const tempo = minutiBreve(a.minuti);
  const righe = [`«${a.titolo}» (${STATI[a.stato]}${tempo ? `, ${tempo}` : ''})`];
  if (a.perche.trim()) righe.push(`  Perché mi interessa: ${taglia(a.perche, 200)}`);
  return righe.join('\n');
}

export function generaPrompt(r: RichiestaPrompt): string {
  const tempo = testoTempo(r.tempo);
  // Nelle istruzioni "per circa due ore o più" suona male: lì basta "un paio d'ore".
  const durata = r.tempo === 120 ? "un paio d'ore" : tempo;
  const blocchi: string[] = [];
  blocchi.push([`Ho ${tempo} da dedicare a imparare qualcosa per curiosità.`, ...comeMiSento(r.umore, r.energia)].join(' '));

  if (r.argomento) {
    const a = r.argomento;
    const righe = [`L'argomento è «${a.titolo}». Finora ${minutiTesto(a.minuti)}.`];
    if (a.perche.trim()) righe.push(`Perché mi interessa: ${taglia(a.perche, 400)}`);
    if (a.note.trim()) righe.push(`Le mie note:\n${taglia(a.note, 600)}`);
    if (a.cosaHoImparato.trim()) righe.push(`Quello che ho già capito (non ripeterlo, parti da qui):\n${taglia(a.cosaHoImparato, 600)}`);
    blocchi.push(righe.join('\n'));
    blocchi.push(istruzioneFormato(r.formato, durata));
  } else {
    const aperti = r.altri.filter((a) => a.stato !== 'completato');
    const chiusi = r.altri.filter((a) => a.stato === 'completato');
    const righe = ['Aiutami a scegliere cosa approfondire oggi.'];
    if (aperti.length) righe.push(`I miei argomenti aperti:\n${aperti.slice(0, 8).map((a) => `- ${descrivi(a)}`).join('\n')}`);
    if (chiusi.length) righe.push(`Già fatti: ${chiusi.slice(0, 8).map((a) => `«${a.titolo}»`).join(', ')}.`);
    righe.push(
      aperti.length
        ? 'Scegline uno in base al tempo e all’energia che ho, e dimmi perché in una riga. Se nessuno è adatto, proponimi qualcosa di nuovo vicino ai miei interessi.'
        : 'Proponimi un argomento nuovo che possa appassionarmi, in base a quello che ho già fatto.',
    );
    blocchi.push(righe.join('\n'));
    blocchi.push(`Poi: ${istruzioneFormato(r.formato, durata).replace(/^./, (c) => c.toLowerCase())}`);
  }

  blocchi.push('Rispondi in italiano, con un tono diretto e amichevole. Alla fine scrivimi in una o due frasi cosa potrei annotare in «Cosa ho imparato».');
  return blocchi.join('\n\n');
}
