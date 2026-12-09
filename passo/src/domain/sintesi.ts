/**
 * La frase in cima alle statistiche: il periodo in una riga, come lo direbbe un amico.
 * "Dicembre: 86%, 26 punti più di novembre. Giorgia e Prisma Locale vanno bene;
 * Curiosità ha avuto poco spazio."
 */
import type { StatPeriodo } from './statistiche';
import type { Area } from './tipi';

export function sintesiPeriodo(
  nomePeriodo: string,
  s: StatPeriodo,
  prec: StatPeriodo | null,
  nomeConfronto: string | null,
  aree: Map<string, Area>,
): string | null {
  if (s.percentualeMedia === null) return null;
  const p = Math.round(s.percentualeMedia);
  let frase = `${nomePeriodo}: ${p}%`;
  if (prec?.percentualeMedia != null && nomeConfronto) {
    const delta = Math.round(s.percentualeMedia - prec.percentualeMedia);
    if (delta >= 3) frase += `, ${delta} punti più di ${nomeConfronto}`;
    else if (delta <= -3) frase += `, ${-delta} punti meno di ${nomeConfronto}`;
    else frase += `, come ${nomeConfronto}`;
  }
  frase += '.';

  const conDati = s.perArea.filter((a) => aree.has(a.areaId) && a.percentuale !== null && a.contati >= 3);
  if (conDati.length >= 2) {
    const nome = (id: string) => aree.get(id)!.nome;
    const bene = conDati
      .filter((a) => a.percentuale! >= 85)
      .sort((a, b) => b.percentuale! - a.percentuale!)
      .slice(0, 2);
    const peggiore = [...conDati].sort((a, b) => a.percentuale! - b.percentuale!)[0]!;
    const male = peggiore.percentuale! < 60 && !bene.includes(peggiore) ? peggiore : null;
    const elenco = bene.map((a) => nome(a.areaId));
    if (elenco.length) frase += ` ${elenco.join(' e ')} ${elenco.length === 1 ? 'va' : 'vanno'} bene`;
    if (male) frase += `${elenco.length ? ';' : ''} ${nome(male.areaId)} ha avuto poco spazio`;
    if (elenco.length || male) frase += '.';
  }
  return frase;
}

/** Ore stimate dette come stima: "circa 10 h", "45 min". */
export function durataStimata(min: number): string {
  if (min < 60) return `${Math.max(5, Math.round(min / 5) * 5)} min`;
  if (min < 600) {
    const mezze = Math.round(min / 30) / 2;
    return `circa ${String(mezze).replace('.', ',')} h`;
  }
  return `circa ${Math.round(min / 60)} h`;
}
