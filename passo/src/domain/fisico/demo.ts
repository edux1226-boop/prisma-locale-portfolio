/**
 * Demo di allenamento e alimentazione: otto settimane di scheda già avviata, pesi che
 * salgono come nella realtà (qualche seduta saltata, qualche ripetizione in meno).
 */
import { prng } from '../demo';
import { aggiungiGiorni, differenzaGiorni, giornoSettimana, inizioSettimana, type GiornoKey } from '../giorno';
import { CIBI_RAPIDI } from './nutrizione';
import { suggerisci } from './progressione';
import { bloccoDi, creaScheda, schemaPer } from './scheda';
import type { Allenamento, GiornoAlimentazione, MisuraCorpo, Scheda } from './tipi';

const PARTENZA: Record<string, number> = {
  squat: 60, panca: 50, 'rematore-manubrio': 22, 'lento-manubri': 14, 'leg-curl': 30, 'alzate-laterali': 6, 'crunch-cavi': 25,
  'stacco-rumeno': 60, 'lat-machine': 45, 'panca-inclinata-manubri': 18, 'leg-press': 120, 'face-pull': 15, 'curl-manubri': 10, pushdown: 20,
  military: 35, 'rematore-bilanciere': 45, bulgaro: 12, 'hip-thrust': 70, 'croci-cavi': 10, 'curl-martello': 12,
};

const iso = (g: GiornoKey, ore: number, min = 0) => `${g}T${String(ore).padStart(2, '0')}:${String(min).padStart(2, '0')}:00.000Z`;

export function generaDemoFisico(oggi: GiornoKey, seme = 7): { schede: Scheda[]; allenamenti: Allenamento[]; alimentazione: GiornoAlimentazione[]; corpo: MisuraCorpo[] } {
  const rnd = prng(seme);
  const inizio = aggiungiGiorni(inizioSettimana(oggi, 1), -7 * 8);
  const scheda: Scheda = { ...creaScheda({ inizio, adesso: iso(inizio, 9) }), id: 'demo-scheda', demo: true };
  const allenamenti: Allenamento[] = [];
  let indice = 0;
  for (let g = inizio; g < oggi; g = aggiungiGiorni(g, 1)) {
    if (!scheda.giorni.includes(giornoSettimana(g)) || rnd() < 0.12) continue;
    const seduta = scheda.sedute[indice % scheda.sedute.length]!;
    indice++;
    const settimana = Math.floor(differenzaGiorni(inizio, g) / 7) + 1;
    const blocco = bloccoDi(scheda, settimana);
    const ora = 16 + Math.floor(rnd() * 3);
    const a: Allenamento = {
      id: `demo-allenamento-${indice}`,
      giorno: g,
      schedaId: scheda.id,
      sedutaId: seduta.id,
      settimana,
      scarico: blocco.tipo === 'scarico' || undefined,
      iniziatoIl: iso(g, ora, 10),
      finitoIl: iso(g, ora + 1, 5 + Math.floor(rnd() * 20)),
      esercizi: seduta.esercizi.map((e) => {
        const schema = schemaPer(e, blocco);
        const s = suggerisci({ chiave: e.chiave, schema, scarico: blocco.tipo === 'scarico', storico: allenamenti });
        const kg = s.kg ?? PARTENZA[e.chiave] ?? 20;
        return {
          id: e.id,
          chiave: e.chiave,
          serie: Array.from({ length: schema.serie }, (_, i) => {
            const fatica = i === schema.serie - 1 && rnd() < 0.45 ? -1 : 0;
            const slancio = rnd() < 0.55 ? 1 : 0;
            return { kg, rip: Math.max(schema.ripMin - 1, Math.min(schema.ripMax, s.rip + slancio + fatica)), fatta: true };
          }),
        };
      }),
      creatoIl: iso(g, ora, 10),
      aggiornatoIl: iso(g, ora + 1, 30),
      demo: true,
    };
    allenamenti.push(a);
  }

  // Peso: massa pulita, circa +0,2 kg a settimana, con il rumore di tutti i giorni.
  const corpo: MisuraCorpo[] = [];
  for (let g = inizio; g <= oggi; g = aggiungiGiorni(g, 1)) {
    if (rnd() < 0.45) continue;
    const settimane = differenzaGiorni(inizio, g) / 7;
    const peso = 70 + settimane * 0.2 + (rnd() - 0.5) * 1.2;
    corpo.push({ giorno: g, pesoKg: Math.round(peso * 10) / 10, vitaCm: differenzaGiorni(inizio, g) % 14 === 0 ? 80 + Math.round(settimane * 0.05 * 10) / 10 : undefined, aggiornatoIl: iso(g, 7), demo: true });
  }

  // Alimentazione: le ultime due settimane, ieri e prima (oggi resta da riempire).
  const alimentazione: GiornoAlimentazione[] = [];
  for (let i = 14; i >= 1; i--) {
    const g = aggiungiGiorni(oggi, -i);
    const n = 3 + Math.floor(rnd() * 4);
    const voci = Array.from({ length: n }, (_, k) => {
      const c = CIBI_RAPIDI[Math.floor(rnd() * CIBI_RAPIDI.length)]!;
      return { id: `demo-cibo-${i}-${k}`, nome: c.nome, proteine: c.proteine, kcal: c.kcal, ora: iso(g, 8 + k * 3) };
    });
    alimentazione.push({ giorno: g, voci, acqua: 5 + Math.floor(rnd() * 6), verdure: 2 + Math.floor(rnd() * 4), aggiornatoIl: iso(g, 21), demo: true });
  }

  return { schede: [scheda], allenamenti, alimentazione, corpo };
}
