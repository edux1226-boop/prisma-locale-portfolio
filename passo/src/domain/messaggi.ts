/**
 * Messaggi contestuali per la schermata Oggi. Sempre gentili, mai giudicanti:
 * dicono cosa fare adesso, non cosa è andato storto.
 */
import { aggiungiGiorni, differenzaGiorni, giornoADate, type GiornoKey } from './giorno';
import { calcolaGiorno, mancatiDaRecuperare, rientroDaPausa, type Indice, type Mancato } from './piano';
import type { Impostazioni } from './tipi';

export type TipoMessaggio = 'rientro' | 'mai-due-volte' | 'giornata-storta' | 'riepilogo-mese' | 'riepilogo-anno' | 'backup' | 'mattina' | 'sera' | 'tutto-fatto';

export interface Messaggio {
  id: string;
  tipo: TipoMessaggio;
  titolo: string;
  testo: string;
  /** Task da evidenziare (mai saltare due volte). */
  taskIds?: string[];
  chiudibile: boolean;
}

const GIORNI_SETTIMANA = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

export function quandoRelativo(g: GiornoKey, oggi: GiornoKey): string {
  const d = differenzaGiorni(g, oggi);
  if (d === 1) return 'ieri';
  if (d === 2) return 'l\'altro ieri';
  if (d < 7) return GIORNI_SETTIMANA[giornoADate(g).getDay()]!;
  return `${d} giorni fa`;
}

const maiuscolaIniziale = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function messaggioMaiDueVolte(m: Mancato[], oggi: GiornoKey): Messaggio | null {
  const primo = m[0];
  if (!primo) return null;
  const altri = m.length - 1;
  const titolo =
    primo.tipo === 'settimana'
      ? `La settimana scorsa non hai chiuso «${primo.task.titolo}»`
      : // "Saltare" in Passo è la scelta neutra (Salta oggi): qui si parla di una cosa rimasta fuori, senza accuse.
        `${maiuscolaIniziale(quandoRelativo(primo.giorno, oggi))} niente «${primo.task.titolo}»`;
  const testo =
    primo.tipo === 'settimana'
      ? 'Questa settimana si riparte: basta la prima volta per rimettere in moto tutto.'
      : 'Capita: oggi basta farlo una volta.';
  return {
    id: `mai-due-volte:${oggi}`,
    tipo: 'mai-due-volte',
    titolo,
    testo: altri > 0 ? `${testo} ${altri === 1 ? 'L\'altro è segnato' : `Gli altri ${altri} sono segnati`} con un punto.` : testo,
    taskIds: m.map((x) => x.task.id),
    chiudibile: true,
  };
}

export interface ContestoMessaggi {
  ix: Indice;
  oggi: GiornoKey;
  imp: Impostazioni;
  /** Minuti dalla mezzanotte, ora locale. */
  minutiAdesso: number;
  adesso: Date;
  haDati: boolean;
  haDiarioOggi: boolean;
}

export function messaggiOggi(c: ContestoMessaggi): Messaggio[] {
  const { ix, oggi, imp } = c;
  const out: Messaggio[] = [];
  const chiusi = new Set(imp.bannerChiusi);
  const oggiCalc = calcolaGiorno(ix, oggi);

  if (rientroDaPausa(ix, oggi)) {
    out.push({ id: `rientro:${oggi}`, tipo: 'rientro', titolo: 'Eccoti di nuovo', testo: 'Si riparte da qui, con calma. La pausa non ha toccato la tua serie.', chiudibile: true });
  }

  const ieri = calcolaGiorno(ix, aggiungiGiorni(oggi, -1));
  const mancati = mancatiDaRecuperare(ix, oggi);
  const mdv = messaggioMaiDueVolte(mancati, oggi);
  if (mdv) out.push(mdv);
  else if (!ieri.pausa && ieri.percentuale !== null && ieri.percentuale < 40 && (oggiCalc.percentuale ?? 0) < 100) {
    out.push({
      id: `storta:${oggi}`,
      tipo: 'giornata-storta',
      titolo: 'Ieri è stata una giornata storta',
      testo: 'Una giornata storta non cancella i progressi. Riparti da un solo task.',
      chiudibile: true,
    });
  }

  const d = giornoADate(oggi);
  if (d.getDate() <= 7 && c.haDati) {
    const mese = aggiungiGiorni(oggi, -d.getDate());
    const idMese = `mese:${mese.slice(0, 7)}`;
    if (!imp.riepiloghiVisti.includes(idMese)) {
      out.push({ id: idMese, tipo: d.getMonth() === 0 ? 'riepilogo-anno' : 'riepilogo-mese', titolo: '', testo: '', chiudibile: true });
    }
  }

  if (c.haDati) {
    const ultimo = imp.ultimoBackup ? new Date(imp.ultimoBackup) : null;
    const giorniDa = ultimo ? (c.adesso.getTime() - ultimo.getTime()) / 86_400_000 : Infinity;
    const primo = ix.primoGiorno;
    const etaDati = primo ? differenzaGiorni(primo, oggi) : 0;
    if (giorniDa >= 7 && etaDati >= 3) {
      out.push({
        id: `backup:${oggi}`,
        tipo: 'backup',
        titolo: ultimo ? `Ultimo backup ${Math.floor(giorniDa)} giorni fa` : 'Non hai ancora un backup',
        testo: 'I tuoi dati vivono solo su questo telefono. Un backup richiede due tocchi.',
        chiudibile: true,
      });
    }
  }

  const { mattina, sera } = imp.promemoria;
  if (mattina.attivo && c.minutiAdesso >= mattina.ora && c.minutiAdesso < mattina.ora + 180 && oggiCalc.voci.every((v) => v.quantita === 0)) {
    out.push({ id: `mattina:${oggi}`, tipo: 'mattina', titolo: 'Pianifica la giornata', testo: 'Dai un\'occhiata a cosa ti aspetta oggi e scegli da dove partire.', chiudibile: true });
  }
  const minutiSera = c.minutiAdesso < imp.fineGiornataMin ? c.minutiAdesso + 1440 : c.minutiAdesso;
  if (sera.attivo && minutiSera >= sera.ora && !c.haDiarioOggi) {
    out.push({ id: `sera:${oggi}`, tipo: 'sera', titolo: 'Com\'è andata?', testo: 'Dieci secondi per umore, energia e una riga sulla giornata. Trovi tutto in fondo.', chiudibile: true });
  }

  return out.filter((m) => !chiusi.has(m.id));
}
