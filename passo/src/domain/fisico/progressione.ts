/**
 * Doppia progressione: stesso peso finché non chiudi tutte le serie al massimo delle
 * ripetizioni, poi si sale del passo più piccolo. Quando cambia il blocco (e quindi il
 * numero di ripetizioni) il peso si ricalcola dal massimale stimato.
 */
import { arrotondaPeso, infoEsercizio } from './esercizi';
import type { Allenamento, SchemaSerie, SerieFatta } from './tipi';

export interface Suggerimento {
  /** null: primo giro, il peso lo trovi tu. */
  kg: number | null;
  /** Ripetizioni da cercare in ogni serie. */
  rip: number;
  serie: number;
  motivo: string;
  ultima?: { giorno: string; kg: number | null; rip: number[] };
}

/** Massimale stimato (Epley). */
export function massimaleStimato(kg: number, rip: number): number {
  if (rip <= 0 || kg <= 0) return 0;
  return rip === 1 ? kg : kg * (1 + rip / 30);
}

const valida = (x: SerieFatta): x is SerieFatta & { rip: number } => x.fatta && x.rip !== null && x.rip > 0;

/** L'ultima volta che hai fatto l'esercizio (sedute chiuse, la più recente per prima). */
export function ultimaVolta(chiave: string, storico: Allenamento[], escludiId?: string) {
  const ordinate = storico
    .filter((a) => a.finitoIl && a.id !== escludiId)
    .sort((x, y) => (x.giorno === y.giorno ? y.iniziatoIl.localeCompare(x.iniziatoIl) : y.giorno.localeCompare(x.giorno)));
  const cerca = (lista: Allenamento[]) => {
    for (const a of lista) {
      const e = a.esercizi.find((x) => x.chiave === chiave);
      const serie = e?.serie.filter(valida) ?? [];
      if (serie.length) return { allenamento: a, serie };
    }
    return null;
  };
  // Le sedute di scarico hanno pesi volutamente bassi: si riparte dall'ultima seduta normale.
  return cerca(ordinate.filter((a) => !a.scarico)) ?? cerca(ordinate);
}

export function suggerisci(opz: { chiave: string; schema: SchemaSerie; scarico: boolean; storico: Allenamento[]; escludiId?: string }): Suggerimento {
  const { chiave, schema, scarico } = opz;
  const info = infoEsercizio(chiave);
  const prec = ultimaVolta(chiave, opz.storico, opz.escludiId);
  const serie = schema.serie;

  if (!prec) {
    return {
      kg: info.corpoLibero ? 0 : null,
      rip: schema.ripMax,
      serie,
      motivo: info.corpoLibero
        ? `Primo giro: a corpo libero, punta a ${schema.ripMax} ripetizioni.`
        : `Primo giro: scegli un peso con cui arrivi a ${schema.ripMax} ripetizioni e te ne restano ${schema.rir} in tasca.`,
    };
  }

  const pesi = prec.serie.map((x) => x.kg ?? 0);
  const kgLavoro = Math.max(...pesi);
  const diLavoro = prec.serie.filter((x) => (x.kg ?? 0) === kgLavoro);
  const ripLavoro = diLavoro.map((x) => x.rip);
  const maxRip = Math.max(...ripLavoro);
  const minRip = Math.min(...ripLavoro);
  const ultima = { giorno: prec.allenamento.giorno, kg: info.corpoLibero && kgLavoro === 0 ? 0 : kgLavoro, rip: prec.serie.map((x) => x.rip) };
  const passo = info.passoKg;

  if (scarico) {
    const kg = kgLavoro > 0 ? arrotondaPeso(kgLavoro * 0.9, passo) : 0;
    return { kg, rip: schema.ripMin, serie, ultima, motivo: 'Settimana di scarico: peso un po\' più basso, lontano dal cedimento.' };
  }

  // Schema cambiato (nuovo blocco) o serie molto fuori dal range: si ricalcola dal massimale.
  if (kgLavoro > 0 && (maxRip > schema.ripMax + 2 || maxRip < schema.ripMin - 2)) {
    const migliore = Math.max(...prec.serie.map((x) => massimaleStimato(x.kg ?? 0, x.rip)));
    const kg = arrotondaPeso(migliore / (1 + (schema.ripMin + schema.rir) / 30), passo);
    return { kg, rip: schema.ripMin, serie, ultima, motivo: `Nuovo schema da ${schema.ripMin}–${schema.ripMax}: peso ricalcolato dalla tua ultima seduta.` };
  }

  if (minRip >= schema.ripMax) {
    const kg = Math.round((kgLavoro + passo) * 100) / 100;
    return {
      kg,
      rip: schema.ripMin,
      serie,
      ultima,
      motivo: info.corpoLibero && kgLavoro === 0 ? `Tutte le serie a ${schema.ripMax}: aggiungi ${passo} kg di zavorra.` : `Tutte le serie a ${schema.ripMax}: si sale di ${passo} kg.`,
    };
  }

  if (maxRip < schema.ripMin && kgLavoro > 0) {
    let kg = arrotondaPeso(kgLavoro * 0.95, passo);
    if (kg >= kgLavoro) kg = Math.max(0, kgLavoro - passo);
    return { kg, rip: schema.ripMin, serie, ultima, motivo: `L'ultima volta era troppo pesante: si scende un po' per stare in ${schema.ripMin}–${schema.ripMax}.` };
  }

  const rip = Math.min(schema.ripMax, Math.max(schema.ripMin, minRip + 1));
  return { kg: kgLavoro, rip, serie, ultima, motivo: `Stesso peso: punta a ${rip} in ogni serie.` };
}

/** Kg × ripetizioni delle serie fatte. */
export function volume(a: Allenamento): number {
  return a.esercizi.reduce((t, e) => t + e.serie.filter(valida).reduce((s, x) => s + (x.kg ?? 0) * x.rip, 0), 0);
}

export function serieFatte(a: Allenamento): number {
  return a.esercizi.reduce((t, e) => t + e.serie.filter(valida).length, 0);
}

/** Esercizi in cui questa seduta batte il massimale stimato di tutte le precedenti. */
export function recordDellaSeduta(a: Allenamento, storico: Allenamento[]): string[] {
  if (a.scarico) return [];
  const prima = storico.filter((x) => x.id !== a.id && x.finitoIl && (x.giorno < a.giorno || (x.giorno === a.giorno && x.iniziatoIl < a.iniziatoIl)));
  const record: string[] = [];
  for (const e of a.esercizi) {
    const oggi = Math.max(0, ...e.serie.filter(valida).map((x) => massimaleStimato(x.kg ?? 0, x.rip)));
    if (oggi <= 0) continue;
    const precedenti = prima.flatMap((x) => x.esercizi.filter((y) => y.chiave === e.chiave).flatMap((y) => y.serie.filter(valida)));
    if (precedenti.length === 0) continue;
    const meglio = Math.max(...precedenti.map((x) => massimaleStimato(x.kg ?? 0, x.rip)));
    if (oggi > meglio + 0.01) record.push(e.chiave);
  }
  return record;
}

/** Il massimale stimato di ogni seduta, per il grafico dei progressi (senza le settimane di scarico). */
export function andamentoEsercizio(chiave: string, storico: Allenamento[]): Array<{ giorno: string; massimale: number; kg: number; rip: number }> {
  const punti: Array<{ giorno: string; massimale: number; kg: number; rip: number }> = [];
  for (const a of [...storico].filter((x) => x.finitoIl && !x.scarico).sort((x, y) => x.giorno.localeCompare(y.giorno))) {
    const serie = a.esercizi.filter((e) => e.chiave === chiave).flatMap((e) => e.serie.filter(valida));
    if (!serie.length) continue;
    const top = serie.reduce((m, x) => (massimaleStimato(x.kg ?? 0, x.rip) > massimaleStimato(m.kg ?? 0, m.rip) ? x : m));
    punti.push({ giorno: a.giorno, massimale: Math.round(massimaleStimato(top.kg ?? 0, top.rip) * 10) / 10, kg: top.kg ?? 0, rip: top.rip });
  }
  return punti;
}
