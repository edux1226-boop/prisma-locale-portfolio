/**
 * Dati demo: 90 giorni verosimili per provare statistiche e grafici.
 * Ogni riga ha `demo: true` e si elimina in blocco senza toccare i dati veri.
 * Generatore deterministico (stesso seme → stessi dati).
 */
import type { Tabelle } from './backup';
import { aggiungiGiorni, differenzaGiorni, giornoSettimana, parseGiorno, type GiornoKey } from './giorno';
import { calcolaGiorno, creaIndice, type OpzioniCalcolo } from './piano';
import type { Argomento, DiarioGiorno, Eccezione, Log, Pausa, Revisione, SessioneStudio, Task } from './tipi';

function prng(seme: number) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Modello {
  titolo: string;
  areaId: string;
  tipo: 'check' | 'contatore';
  unita?: string;
  passo?: number;
  obiettivo: number;
  ric: Revisione['ricorrenza'];
  durata?: number;
  essenziale?: boolean;
  priorita?: 1 | 2 | 3;
  /** Probabilità base di farlo, e fascia oraria tipica [da, a). */
  p: number;
  ore: [number, number];
}

const MODELLI: Modello[] = [
  { titolo: 'Pomodori di studio', areaId: 'area-studio', tipo: 'contatore', unita: 'pomodori', obiettivo: 4, ric: { tipo: 'giorni', giorni: [1, 2, 3, 4, 5] }, durata: 25, essenziale: true, priorita: 1, p: 0.78, ore: [15, 20] },
  { titolo: 'Ripasso prima di dormire', areaId: 'area-studio', tipo: 'check', obiettivo: 1, ric: { tipo: 'giorni', giorni: [1, 2, 3, 4] }, durata: 20, p: 0.6, ore: [22, 26] },
  { titolo: 'Lettura libera', areaId: 'area-curiosita', tipo: 'contatore', unita: 'pagine', passo: 5, obiettivo: 20, ric: { tipo: 'volte-settimana', volte: 3 }, durata: 2, p: 0.55, ore: [21, 25] },
  { titolo: 'Palestra', areaId: 'area-allenamento', tipo: 'check', obiettivo: 1, ric: { tipo: 'volte-settimana', volte: 3 }, durata: 75, essenziale: true, priorita: 1, p: 0.62, ore: [17, 20] },
  { titolo: 'Corsa', areaId: 'area-allenamento', tipo: 'contatore', unita: 'km', obiettivo: 5, ric: { tipo: 'giorni', giorni: [6] }, durata: 6, p: 0.6, ore: [9, 11] },
  { titolo: 'Partita con gli amici', areaId: 'area-divertimento', tipo: 'check', obiettivo: 1, ric: { tipo: 'volte-settimana', volte: 2 }, durata: 60, priorita: 3, p: 0.7, ore: [21, 25] },
  { titolo: 'Serata con Giorgia', areaId: 'area-giorgia', tipo: 'check', obiettivo: 1, ric: { tipo: 'giorni', giorni: [5, 6] }, durata: 180, p: 0.85, ore: [20, 24] },
  { titolo: 'Una sorpresa per Giorgia', areaId: 'area-giorgia', tipo: 'check', obiettivo: 1, ric: { tipo: 'volte-settimana', volte: 1 }, durata: 30, p: 0.5, ore: [12, 20] },
  { titolo: 'Lavoro per i clienti', areaId: 'area-prisma', tipo: 'contatore', unita: 'min', passo: 15, obiettivo: 90, ric: { tipo: 'giorni', giorni: [1, 2, 3, 4, 5] }, essenziale: true, priorita: 1, p: 0.75, ore: [14, 19] },
  { titolo: 'Contenuto social dello studio', areaId: 'area-prisma', tipo: 'check', obiettivo: 1, ric: { tipo: 'giorni', giorni: [2, 4] }, durata: 45, p: 0.55, ore: [10, 13] },
];

/** Istante ISO di un'ora "da orologio" del giorno logico `g` (ore ≥ 24 = dopo mezzanotte). */
function istante(g: GiornoKey, ora: number, minuto: number): string {
  const giorno = ora >= 24 ? aggiungiGiorni(g, 1) : g;
  const { y, m, d } = parseGiorno(giorno);
  return new Date(y, m - 1, d, ora % 24, minuto, Math.floor(minuto * 0.7)).toISOString();
}

export function generaDemo(oggi: GiornoKey, opzioni: OpzioniCalcolo, seme = 42): Partial<Tabelle> {
  const rnd = prng(seme);
  const inizio = aggiungiGiorni(oggi, -90);
  const adesso = new Date().toISOString();
  const creato = istante(inizio, 9, 0);

  const task: Task[] = MODELLI.map((m, i) => ({
    id: `demo-task-${i + 1}`,
    titolo: m.titolo,
    areaId: m.areaId,
    tipo: m.tipo,
    unita: m.unita,
    passo: m.passo ?? 1,
    priorita: m.priorita ?? 2,
    essenziale: m.essenziale ?? false,
    ordine: 1000 + i,
    archiviato: false,
    creatoIl: creato,
    aggiornatoIl: creato,
    demo: true,
    revisioni: [{ dal: inizio, ricorrenza: m.ric, obiettivo: m.obiettivo, durataStimataMin: m.durata }],
  }));

  const pausa: Pausa = {
    id: 'demo-pausa-1',
    dal: aggiungiGiorni(oggi, -41),
    al: aggiungiGiorni(oggi, -40),
    motivo: 'Influenza',
    creatoIl: creato,
    aggiornatoIl: creato,
    demo: true,
  };

  const eccezioni: Eccezione[] = [];
  const log: Log[] = [];
  const diario: DiarioGiorno[] = [];
  let forma = 0.1;
  let n = 0;

  // Indice senza log: serve solo a sapere cosa era previsto ogni giorno.
  const ix = creaIndice({ task, aree: [], log: [], eccezioni: [], pause: [pausa], diario: [], opzioni });

  for (let g = inizio; g <= oggi; g = aggiungiGiorni(g, 1)) {
    const giorniDaInizio = differenzaGiorni(inizio, g);
    // Forma: passeggiata casuale + lento miglioramento + un periodo storto a metà.
    forma = Math.max(-0.35, Math.min(0.3, forma * 0.7 + (rnd() - 0.5) * 0.25));
    const trendMiglioramento = (giorniDaInizio / 90) * 0.12;
    const slump = giorniDaInizio > 52 && giorniDaInizio < 58 ? -0.3 : 0;
    const dow = giornoSettimana(g);
    const effettoGiorno = dow === 1 ? 0.06 : dow === 7 ? -0.08 : dow === 5 ? -0.03 : 0;
    const quota = forma + trendMiglioramento + slump + effettoGiorno;
    const eOggi = g === oggi;

    const gc = calcolaGiorno(ix, g);
    let fatti = 0;
    let previsti = 0;
    for (const v of gc.voci) {
      const m = MODELLI[task.indexOf(v.task)]!;
      if (v.modo === 'richiesto') previsti++;
      const flessibileExtra = v.modo === 'facoltativo' ? 0.55 : 1;
      let p = Math.min(0.97, Math.max(0.05, (m.p + quota) * flessibileExtra));
      if (gc.pausa) p *= 0.15;
      if (eOggi) p *= 0.5;
      if (rnd() > p) {
        if (v.modo === 'richiesto' && !gc.pausa && rnd() < 0.06) {
          eccezioni.push({ id: `demo-ecc-${++n}`, taskId: v.task.id, giorno: g, tipo: 'salto', motivo: rnd() < 0.5 ? 'Verifica a scuola' : undefined, creatoIl: istante(g, 8, 0), demo: true });
        }
        continue;
      }
      // Quante unità: a volte meno dell'obiettivo, a volte di più.
      const unita = m.tipo === 'check' ? 1 : Math.max(1, Math.round(m.obiettivo * (0.55 + rnd() * 0.75)));
      const passo = m.passo ?? 1;
      let fatto = 0;
      while (fatto < unita) {
        const q = Math.min(passo, unita - fatto);
        const ora = m.ore[0] + rnd() * (m.ore[1] - m.ore[0]);
        log.push({
          id: `demo-log-${++n}`,
          taskId: v.task.id,
          giorno: g,
          quantita: q,
          timestamp: istante(g, Math.floor(ora), Math.floor(rnd() * 60)),
          aPosteriori: false,
          origine: 'tocco',
          demo: true,
        });
        fatto += q;
      }
      if (unita >= v.obiettivo) fatti++;
    }

    // Diario in circa due giorni su tre, con umore ed energia legati alla giornata.
    if (!eOggi && rnd() < 0.68) {
      const rapporto = previsti > 0 ? fatti / previsti : 0.6;
      const umore = clamp(Math.round(2 + rapporto * 2.4 + (rnd() - 0.5) * 1.4), 1, 5);
      const energia = clamp(Math.round(2 + forma * 4 + rapporto * 1.6 + (rnd() - 0.5) * 1.6), 1, 5);
      diario.push({ giorno: g, nota: NOTE[Math.floor(rnd() * NOTE.length)]!, umore, energia, aggiornatoIl: istante(g, 23, 10), demo: true });
    }
  }

  const argomenti: Argomento[] = [
    { id: 'demo-arg-1', titolo: 'Come funzionano i buchi neri', perche: 'Ho visto un video sull\'orizzonte degli eventi e non ho capito niente. Voglio capirlo davvero.', stato: 'in-corso', note: 'Partire dalla relatività ristretta, poi la curvatura.', risorse: [{ titolo: 'Wikipedia: Buco nero', url: 'https://it.wikipedia.org/wiki/Buco_nero' }], cosaHoImparato: '', dataInizio: aggiungiGiorni(oggi, -30), ordine: 0, creatoIl: creato, aggiornatoIl: creato, demo: true },
    { id: 'demo-arg-2', titolo: 'La Repubblica romana', perche: 'A scuola si fa di corsa, mi interessa come funzionava davvero il potere.', stato: 'completato', note: '', risorse: [], cosaHoImparato: 'Consoli in coppia, un anno solo, per non far nascere un re.\nIl Senato non votava le leggi: consigliava, ma pesava tantissimo.\nLe guerre puniche hanno cambiato l\'economia più di qualsiasi riforma.', dataInizio: aggiungiGiorni(oggi, -80), dataFine: aggiungiGiorni(oggi, -35), ordine: 1, creatoIl: creato, aggiornatoIl: creato, demo: true },
    { id: 'demo-arg-3', titolo: 'Fotografia: l\'esposizione', perche: 'Per fare foto migliori ai locali dei clienti.', stato: 'da-iniziare', note: '', risorse: [], cosaHoImparato: '', ordine: 2, creatoIl: creato, aggiornatoIl: creato, demo: true },
  ];
  const sessioni: SessioneStudio[] = [];
  for (let i = 0; i < 26; i++) {
    const arg = i < 14 ? 'demo-arg-2' : 'demo-arg-1';
    const g = aggiungiGiorni(oggi, i < 14 ? -80 + i * 3 : -30 + (i - 14) * 2);
    sessioni.push({ id: `demo-sess-${i}`, argomentoId: arg, giorno: g, inizio: istante(g, 21, 15), minuti: 25, origine: 'timer', demo: true });
  }

  return { task, log, eccezioni, pause: [pausa], diario, argomenti, sessioni };
}

const NOTE = [
  'Giornata piena, ma ce l\'ho fatta.',
  'Stanco, però la palestra mi ha rimesso al mondo.',
  'Cliente contento della bozza del sito.',
  'Verifica andata meglio del previsto.',
  'Poca voglia oggi. Domani si riparte.',
  'Serata bellissima con Giorgia.',
  'Troppo telefono, poco studio.',
  'Ho chiuso il preventivo che rimandavo da giorni.',
  '',
];

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}
