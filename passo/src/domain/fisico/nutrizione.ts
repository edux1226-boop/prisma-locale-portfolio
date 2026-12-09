/**
 * Obiettivi del giorno (calorie, proteine, acqua, frutta e verdura) e lettura
 * dell'andamento del peso. Stime ragionevoli, non una dieta medica: il peso medio
 * settimanale dice se la stima va corretta, ±150 kcal alla volta.
 */
import { aggiungiGiorni, type GiornoKey } from '../giorno';
import type { FaseNutrizione, GiornoAlimentazione, LivelloAttivita, MisuraCorpo, ProfiloFisico, TipoFase } from './tipi';

export const LIVELLI_ATTIVITA: Record<LivelloAttivita, { fattore: number; testo: string; dettaglio: string }> = {
  bassa: { fattore: 1.5, testo: 'Poco movimento', dettaglio: 'Scuola o scrivania quasi tutto il giorno, pochi passi, più le tre sedute in palestra' },
  media: { fattore: 1.6, testo: 'Spesso in piedi o a piedi', dettaglio: 'Sui 7–10 mila passi al giorno, più la palestra' },
  alta: { fattore: 1.75, testo: 'Molto attivo', dettaglio: 'Lavoro fisico o altro sport oltre alla palestra' },
};

/** Il deficit più forte concesso sotto i 18 anni: si cresce ancora. */
export const DEFICIT_MAX_MINORENNI = -300;

const arrotonda = (n: number, a: number) => Math.round(n / a) * a;

/** Metabolismo basale (Mifflin-St Jeor). */
export function metabolismoBasale(p: Pick<ProfiloFisico, 'sesso' | 'anni' | 'altezzaCm'>, pesoKg: number): number {
  return 10 * pesoKg + 6.25 * p.altezzaCm - 5 * p.anni + (p.sesso === 'm' ? 5 : -161);
}

export function mantenimento(p: ProfiloFisico, pesoKg: number): number {
  return metabolismoBasale(p, pesoKg) * LIVELLI_ATTIVITA[p.attivita].fattore;
}

export interface Obiettivi {
  kcal: number;
  proteine: number;
  acqua: number;
  verdure: number;
  /** Il delta effettivo (può essere ridotto sotto i 18 anni). */
  deltaKcal: number;
  mantenimento: number;
}

export function obiettivi(p: ProfiloFisico, fase: Pick<FaseNutrizione, 'deltaKcal' | 'proteineGKg'>, pesoKg: number): Obiettivi {
  const base = mantenimento(p, pesoKg);
  let delta = fase.deltaKcal;
  if (p.anni < 18) delta = Math.max(delta, DEFICIT_MAX_MINORENNI);
  const kcal = arrotonda(base + delta + p.aggiustamentoKcal, 50);
  return {
    kcal,
    proteine: arrotonda(pesoKg * fase.proteineGKg, 5),
    acqua: Math.min(14, Math.max(8, Math.round((pesoKg * 35) / 250))),
    verdure: 5,
    deltaKcal: delta,
    mantenimento: arrotonda(base, 50),
  };
}

export function totali(g: GiornoAlimentazione | undefined): { proteine: number; kcal: number } {
  if (!g) return { proteine: 0, kcal: 0 };
  return g.voci.reduce((t, v) => ({ proteine: t.proteine + v.proteine, kcal: t.kcal + (v.kcal ?? 0) }), { proteine: 0, kcal: 0 });
}

/** Media delle pesate in una finestra di giorni che finisce in `al` (compreso). */
export function mediaPeso(misure: MisuraCorpo[], al: GiornoKey, giorni = 7): { media: number; quante: number } | null {
  const dal = aggiungiGiorni(al, -(giorni - 1));
  const pesi = misure.filter((m) => m.pesoKg && m.giorno >= dal && m.giorno <= al).map((m) => m.pesoKg!);
  if (!pesi.length) return null;
  return { media: pesi.reduce((a, b) => a + b, 0) / pesi.length, quante: pesi.length };
}

/** Il peso da usare per i calcoli: la media recente, l'ultima pesata o quello del profilo. */
export function pesoAttuale(misure: MisuraCorpo[], oggi: GiornoKey, profilo: Pick<ProfiloFisico, 'pesoKg'>): number {
  const m = mediaPeso(misure, oggi, 7);
  if (m) return Math.round(m.media * 10) / 10;
  const ultime = misure.filter((x) => x.pesoKg && x.giorno <= oggi).sort((a, b) => b.giorno.localeCompare(a.giorno));
  return ultime[0]?.pesoKg ?? profilo.pesoKg;
}

export type StatoAndamento = 'pochi-dati' | 'in-linea' | 'lento' | 'veloce';

export interface Andamento {
  stato: StatoAndamento;
  /** Variazione settimanale della media (kg). */
  variazione?: number;
  /** Correzione proposta alle calorie. */
  correzione: number;
  titolo: string;
  testo: string;
}

/** Variazione settimanale ideale, in percentuale del peso. */
const RITMO: Record<TipoFase, [number, number]> = {
  massa: [0.1, 0.4],
  definizione: [-1, -0.4],
  mantenimento: [-0.3, 0.3],
};

const kg = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} kg`;

/** Confronta la media degli ultimi 7 giorni con quella dei 7 prima. Servono almeno 3 pesate in ciascuna. */
export function andamentoPeso(misure: MisuraCorpo[], tipo: TipoFase, oggi: GiornoKey): Andamento {
  const ora = mediaPeso(misure, oggi, 7);
  const prima = mediaPeso(misure, aggiungiGiorni(oggi, -7), 7);
  if (!ora || !prima || ora.quante < 3 || prima.quante < 3) {
    return {
      stato: 'pochi-dati',
      correzione: 0,
      titolo: 'Pesati tre volte a settimana',
      testo: 'La mattina, appena ti alzi, dopo il bagno. Con due settimane di pesate Passo ti dice se le calorie sono giuste.',
    };
  }
  const variazione = Math.round((ora.media - prima.media) * 10) / 10;
  const perc = ((ora.media - prima.media) / prima.media) * 100;
  const [min, max] = RITMO[tipo];
  if (perc < min) {
    if (tipo === 'definizione') {
      return {
        stato: 'veloce',
        variazione,
        correzione: 150,
        titolo: `${kg(variazione)} in una settimana: troppo in fretta`,
        testo: 'Così rischi di perdere anche muscolo. Aggiungi circa 150 kcal: per esempio uno yogurt greco con una manciata di frutta secca.',
      };
    }
    return {
      stato: 'lento',
      variazione,
      correzione: 150,
      titolo: tipo === 'massa' ? `${kg(variazione)} in una settimana: il peso non sale` : `${kg(variazione)} in una settimana: stai scendendo`,
      testo: 'Aggiungi circa 150 kcal al giorno: un panino in più a merenda, o un bicchiere di latte con i cereali.',
    };
  }
  if (perc > max) {
    if (tipo === 'definizione') {
      return {
        stato: 'lento',
        variazione,
        correzione: -150,
        titolo: `${kg(variazione)} in una settimana: il peso non scende`,
        testo: 'Togli circa 150 kcal al giorno (mezza porzione di pasta o pane) oppure fai 2.000 passi in più.',
      };
    }
    return {
      stato: 'veloce',
      variazione,
      correzione: -150,
      titolo: `${kg(variazione)} in una settimana: un po' troppo`,
      testo: 'Stai mettendo anche grasso. Togli circa 150 kcal al giorno: mezza porzione di pasta o un dolce in meno.',
    };
  }
  return {
    stato: 'in-linea',
    variazione,
    correzione: 0,
    titolo: `${kg(variazione)} in una settimana: in linea`,
    testo: tipo === 'massa' ? 'Cresci al ritmo giusto. Continua così.' : tipo === 'definizione' ? 'Perdi grasso al ritmo giusto, senza toccare i muscoli.' : 'Il peso è stabile: il risultato tiene.',
  };
}

export interface CiboRapido {
  nome: string;
  porzione: string;
  proteine: number;
  kcal: number;
}

/** Porzioni comuni, valori indicativi (a crudo dove serve). */
export const CIBI_RAPIDI: CiboRapido[] = [
  { nome: 'Petto di pollo', porzione: '150 g', proteine: 35, kcal: 165 },
  { nome: 'Tonno al naturale', porzione: '1 scatoletta', proteine: 20, kcal: 85 },
  { nome: 'Uova', porzione: '2 uova', proteine: 13, kcal: 145 },
  { nome: 'Yogurt greco 0%', porzione: '170 g', proteine: 17, kcal: 95 },
  { nome: 'Fiocchi di latte', porzione: '200 g', proteine: 24, kcal: 200 },
  { nome: 'Bresaola', porzione: '80 g', proteine: 26, kcal: 120 },
  { nome: 'Carne magra', porzione: '150 g', proteine: 32, kcal: 190 },
  { nome: 'Salmone', porzione: '150 g', proteine: 30, kcal: 280 },
  { nome: 'Lenticchie cotte', porzione: '200 g', proteine: 18, kcal: 230 },
  { nome: 'Latte parz. scremato', porzione: '250 ml', proteine: 8, kcal: 115 },
  { nome: 'Proteine in polvere', porzione: '1 misurino', proteine: 24, kcal: 120 },
  { nome: 'Mozzarella', porzione: '125 g', proteine: 23, kcal: 315 },
  { nome: 'Parmigiano', porzione: '30 g', proteine: 10, kcal: 120 },
  { nome: 'Pasta', porzione: '100 g', proteine: 12, kcal: 355 },
  { nome: 'Riso', porzione: '100 g', proteine: 7, kcal: 350 },
  { nome: 'Pane', porzione: '100 g', proteine: 9, kcal: 270 },
  { nome: 'Frutta secca', porzione: '30 g', proteine: 6, kcal: 180 },
  { nome: 'Pizza margherita', porzione: '1 pizza', proteine: 30, kcal: 850 },
];

/** I cibi scritti a mano negli ultimi giorni, per ripeterli con un tocco. */
export function cibiRecenti(giorni: GiornoAlimentazione[], max = 6): CiboRapido[] {
  const noti = new Set(CIBI_RAPIDI.map((c) => c.nome));
  const visti = new Map<string, CiboRapido>();
  const ordinati = [...giorni].sort((a, b) => b.giorno.localeCompare(a.giorno));
  for (const g of ordinati) {
    for (const v of [...g.voci].reverse()) {
      if (noti.has(v.nome) || visti.has(v.nome)) continue;
      visti.set(v.nome, { nome: v.nome, porzione: '', proteine: v.proteine, kcal: v.kcal ?? 0 });
      if (visti.size >= max) return [...visti.values()];
    }
  }
  return [...visti.values()];
}
