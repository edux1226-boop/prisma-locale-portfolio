import { describe, expect, it } from 'vitest';
import { calcolaGiorno, mancatiDaRecuperare, quotaScalata, rientroDaPausa, vociPrincipali, vociSettimana } from './piano';
import { conNuovaRevisione, descriviRicorrenza } from './ricorrenza';
import { aggiunta, indice, log, pausa, salto, task } from './test/fabbrica';

// Settimana di riferimento: lunedì 2 – domenica 8 novembre 2026.

describe('piano del giorno', () => {
  it('ogni giorno: un check fatto vale 100%, uno no 0%', () => {
    const a = task({ titolo: 'A' });
    const b = task({ titolo: 'B' });
    const ix = indice({ task: [a, b], log: [log(a, '2026-11-03')] });
    const g = calcolaGiorno(ix, '2026-11-03');
    expect(g.voci).toHaveLength(2);
    expect(g.percentuale).toBe(50);
    expect(g.completati).toBe(1);
  });

  it('un contatore a metà vale mezzo task', () => {
    const p = task({ obiettivo: 4, unita: 'pomodori' });
    const ix = indice({ task: [p], log: [log(p, '2026-11-03'), log(p, '2026-11-03')] });
    expect(calcolaGiorno(ix, '2026-11-03').percentuale).toBe(50);
  });

  it('si può andare oltre l\'obiettivo senza superare il 100%', () => {
    const p = task({ obiettivo: 2 });
    const ix = indice({ task: [p], log: [log(p, '2026-11-03', 5)] });
    const g = calcolaGiorno(ix, '2026-11-03');
    expect(g.percentuale).toBe(100);
    expect(g.voci[0]!.quantita).toBe(5);
  });

  it('i log annullati non contano', () => {
    const a = task();
    const ix = indice({ task: [a], log: [log(a, '2026-11-03', 1, { annullatoIl: '2026-11-03T18:00:00Z' })] });
    expect(calcolaGiorno(ix, '2026-11-03').percentuale).toBe(0);
  });

  it('giorni della settimana: previsto solo lun/mer/ven', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1, 3, 5] } });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-02').voci).toHaveLength(1);
    expect(calcolaGiorno(ix, '2026-11-03').voci).toHaveLength(0);
    expect(calcolaGiorno(ix, '2026-11-03').percentuale).toBeNull(); // giorno vuoto, non 0%
    expect(calcolaGiorno(ix, '2026-11-06').voci).toHaveLength(1);
  });

  it('una volta: solo nel suo giorno', () => {
    const t = task({ ricorrenza: { tipo: 'una-volta', data: '2026-11-04' }, dal: '2026-11-04' });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-04').voci).toHaveLength(1);
    expect(calcolaGiorno(ix, '2026-11-05').voci).toHaveLength(0);
  });

  it('un task non esiste prima della sua data di inizio', () => {
    const t = task({ dal: '2026-11-05' });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-04').voci).toHaveLength(0);
  });

  it('modificare la ricorrenza non altera lo storico', () => {
    const t = task();
    t.revisioni = conNuovaRevisione(t, { dal: '2026-11-09', ricorrenza: { tipo: 'giorni', giorni: [1] }, obiettivo: 1 });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-04').voci).toHaveLength(1); // mercoledì prima: ogni giorno
    expect(calcolaGiorno(ix, '2026-11-11').voci).toHaveLength(0); // mercoledì dopo: solo lunedì
    expect(calcolaGiorno(ix, '2026-11-16').voci).toHaveLength(1);
  });

  it('modificare l\'obiettivo non cambia la percentuale dei giorni passati', () => {
    const t = task({ obiettivo: 2 });
    t.revisioni = conNuovaRevisione(t, { dal: '2026-11-10', ricorrenza: { tipo: 'ogni-giorno' }, obiettivo: 4 });
    const ix = indice({ task: [t], log: [log(t, '2026-11-04', 2), log(t, '2026-11-10', 2)] });
    expect(calcolaGiorno(ix, '2026-11-04').percentuale).toBe(100);
    expect(calcolaGiorno(ix, '2026-11-10').percentuale).toBe(50);
  });

  it('archiviare un task lo toglie da quel giorno in poi, non prima', () => {
    const t = task({ archiviato: true, archiviatoIl: '2026-11-05' });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-04').voci).toHaveLength(1);
    expect(calcolaGiorno(ix, '2026-11-05').voci).toHaveLength(0);
  });

  it('salta oggi: il giorno è neutro, non 0%', () => {
    const t = task();
    const ix = indice({ task: [t], eccezioni: [salto(t, '2026-11-03', 'Influenza')] });
    const g = calcolaGiorno(ix, '2026-11-03');
    expect(g.voci[0]!.saltato).toBe(true);
    expect(g.voci[0]!.motivoSalto).toBe('Influenza');
    expect(g.percentuale).toBeNull();
    expect(g.saltati).toBe(1);
  });

  it('aggiunta (sposta a domani, template): previsto anche fuori ricorrenza', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1] } });
    const ix = indice({ task: [t], eccezioni: [aggiunta(t, '2026-11-04')] });
    expect(calcolaGiorno(ix, '2026-11-04').voci[0]!.modo).toBe('richiesto');
  });

  it('un log in un giorno non previsto conta come extra fatto, senza abbassare la %', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1] } });
    const altro = task();
    const ix = indice({ task: [t, altro], log: [log(t, '2026-11-04'), log(altro, '2026-11-04')] });
    const g = calcolaGiorno(ix, '2026-11-04');
    expect(g.voci.find((v) => v.task.id === t.id)!.modo).toBe('extra');
    expect(g.percentuale).toBe(100);
  });
});

describe('X volte a settimana', () => {
  const palestra = () => task({ titolo: 'Palestra', ricorrenza: { tipo: 'volte-settimana', volte: 3 } });

  it('lunedì è facoltativo: non conta se non lo fai', () => {
    const t = palestra();
    const ix = indice({ task: [t] });
    const g = calcolaGiorno(ix, '2026-11-02');
    expect(g.voci[0]!.modo).toBe('facoltativo');
    expect(g.percentuale).toBeNull();
    expect(vociSettimana(g)).toHaveLength(1);
    expect(vociPrincipali(g)).toHaveLength(0);
  });

  it('diventa richiesto quando i giorni rimasti sono quelli che mancano', () => {
    const t = palestra();
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-05').voci[0]!.modo).toBe('facoltativo'); // gio: 4 giorni, ne mancano 3
    expect(calcolaGiorno(ix, '2026-11-06').voci[0]!.modo).toBe('richiesto'); // ven: 3 giorni, ne mancano 3
  });

  it('conta "2/3 questa settimana" e si ferma alla quota', () => {
    const t = palestra();
    const ix = indice({ task: [t], log: [log(t, '2026-11-02'), log(t, '2026-11-04'), log(t, '2026-11-06')] });
    const mer = calcolaGiorno(ix, '2026-11-04').voci[0]!;
    expect(mer.settimana).toMatchObject({ quota: 3, fatte: 2 });
    expect(mer.conta).toBe(true);
    const sab = calcolaGiorno(ix, '2026-11-07').voci[0]!;
    expect(sab.settimana!.raggiunta).toBe(true);
    expect(sab.modo).toBe('facoltativo');
    expect(sab.conta).toBe(false);
    // sabato richiesto? Con 2 fatte e domenica rimasta sarebbe facoltativo
    const ix2 = indice({ task: [t], log: [log(t, '2026-11-02'), log(t, '2026-11-04')] });
    expect(calcolaGiorno(ix2, '2026-11-07').voci[0]!.modo).toBe('facoltativo');
    expect(calcolaGiorno(ix2, '2026-11-08').voci[0]!.modo).toBe('richiesto');
  });

  it('la settimana nuova riparte da zero (cambio settimana)', () => {
    const t = palestra();
    const ix = indice({ task: [t], log: [log(t, '2026-11-06'), log(t, '2026-11-07'), log(t, '2026-11-08')] });
    const lun = calcolaGiorno(ix, '2026-11-09').voci[0]!;
    expect(lun.settimana).toMatchObject({ quota: 3, fatte: 0, mancanti: 3, rimanenti: 7 });
  });

  it('con la settimana che parte di domenica cambia la finestra', () => {
    const t = palestra();
    const ix = indice({ task: [t], log: [log(t, '2026-11-08')], opzioni: { primoGiornoSettimana: 7 } });
    expect(calcolaGiorno(ix, '2026-11-09').voci[0]!.settimana!.fatte).toBe(1);
  });

  it('prima settimana parziale: quota in proporzione (nato di sabato → 1)', () => {
    const t = task({ ricorrenza: { tipo: 'volte-settimana', volte: 3 }, dal: '2026-11-07' });
    const ix = indice({ task: [t] });
    expect(calcolaGiorno(ix, '2026-11-07').voci[0]!.settimana!.quota).toBe(1);
  });

  it('giorni di pausa riducono la quota', () => {
    const t = palestra();
    const ix = indice({ task: [t], pause: [pausa('2026-11-02', '2026-11-05')] });
    expect(calcolaGiorno(ix, '2026-11-06').voci[0]!.settimana!.quota).toBe(1);
  });

  it('quota scalata', () => {
    expect(quotaScalata(3, 7)).toBe(3);
    expect(quotaScalata(3, 0)).toBe(0);
    expect(quotaScalata(5, 4)).toBe(3);
    expect(quotaScalata(7, 2)).toBe(2);
    expect(quotaScalata(1, 1)).toBe(1);
  });

  it('quota impossibile segnalata senza drammi', () => {
    const t = palestra();
    const ix = indice({ task: [t] });
    const dom = calcolaGiorno(ix, '2026-11-08').voci[0]!;
    expect(dom.settimana!.impossibile).toBe(true);
    expect(dom.modo).toBe('richiesto');
  });
});

describe('Giorno minimo e pause', () => {
  it('nel Giorno minimo contano solo gli essenziali, e per un contatore basta 1', () => {
    const studio = task({ obiettivo: 4, essenziale: true });
    const extra = task();
    const ix = indice({ task: [studio, extra], log: [log(studio, '2026-11-03')], opzioni: { giorniMinimi: ['2026-11-03'] } });
    const g = calcolaGiorno(ix, '2026-11-03');
    expect(g.minimo).toBe(true);
    expect(g.percentuale).toBe(100);
    expect(g.voci.find((v) => v.task.id === extra.id)!.modo).toBe('facoltativo');
  });

  it('un essenziale compare nel Giorno minimo anche se oggi non era previsto', () => {
    const t = task({ ricorrenza: { tipo: 'giorni', giorni: [1] }, essenziale: true });
    const ix = indice({ task: [t], opzioni: { giorniMinimi: ['2026-11-04'] } });
    expect(calcolaGiorno(ix, '2026-11-04').voci[0]!.modo).toBe('richiesto');
  });

  it('un giorno di pausa è neutro ma quello che fai conta', () => {
    const t = task();
    const ix = indice({ task: [t], log: [log(t, '2026-11-03')], pause: [pausa('2026-11-03', '2026-11-04')] });
    const g = calcolaGiorno(ix, '2026-11-03');
    expect(g.pausa).toBe(true);
    expect(g.percentuale).toBeNull();
    expect(g.completati).toBe(1);
    expect(rientroDaPausa(ix, '2026-11-05')).toBe(true);
    expect(rientroDaPausa(ix, '2026-11-04')).toBe(false);
  });

  it('una pausa aperta copre i giorni finché non la chiudi', () => {
    const t = task();
    const ix = indice({ task: [t], pause: [pausa('2026-11-03')] });
    expect(calcolaGiorno(ix, '2026-11-02').pausa).toBe(false);
    expect(calcolaGiorno(ix, '2026-11-03').pausa).toBe(true);
    expect(calcolaGiorno(ix, '2026-12-20').pausa).toBe(true);
    // Chiusa con "Riparto oggi" il 6: dal 6 si conta di nuovo.
    const chiusa = indice({ task: [t], pause: [pausa('2026-11-03', '2026-11-05')] });
    expect(calcolaGiorno(chiusa, '2026-11-06').pausa).toBe(false);
    expect(rientroDaPausa(chiusa, '2026-11-06')).toBe(true);
  });
});

describe('log a posteriori', () => {
  it('entro 2 giorni ripara la serie, oltre conta solo nei totali', () => {
    const t = task();
    const tardi = log(t, '2026-11-03', 1, { aPosteriori: true, timestamp: '2026-11-08T10:00:00Z' });
    const inTempo = log(t, '2026-11-04', 1, { aPosteriori: true, timestamp: '2026-11-06T10:00:00Z' });
    const ix = indice({ task: [t], log: [tardi, inTempo] });
    expect(calcolaGiorno(ix, '2026-11-03').percentuale).toBe(100);
    expect(calcolaGiorno(ix, '2026-11-03').percentualeSerie).toBe(0);
    expect(calcolaGiorno(ix, '2026-11-04').percentualeSerie).toBe(100);
  });
});

describe('mai saltare due volte', () => {
  const gym = () => task({ titolo: 'Palestra', ricorrenza: { tipo: 'giorni', giorni: [1, 3, 5] } });

  it('palestra lun/mer/ven: se salto lunedì, mercoledì è evidenziato', () => {
    const t = gym();
    const ix = indice({ task: [t] });
    expect(mancatiDaRecuperare(ix, '2026-11-04').map((m) => m.giorno)).toEqual(['2026-11-02']);
    // martedì non è previsto: nessun messaggio
    expect(mancatiDaRecuperare(ix, '2026-11-03')).toHaveLength(0);
  });

  it('niente rimprovero se l\'occorrenza precedente è stata fatta o saltata di proposito', () => {
    const t = gym();
    expect(mancatiDaRecuperare(indice({ task: [t], log: [log(t, '2026-11-02')] }), '2026-11-04')).toHaveLength(0);
    expect(mancatiDaRecuperare(indice({ task: [t], eccezioni: [salto(t, '2026-11-02')] }), '2026-11-04')).toHaveLength(0);
  });

  it('le occorrenze in pausa non contano: si guarda l\'ultima fuori pausa', () => {
    const t = gym();
    const ix = indice({ task: [t], log: [log(t, '2026-11-02')], pause: [pausa('2026-11-03', '2026-11-05')] });
    expect(mancatiDaRecuperare(ix, '2026-11-06')).toHaveLength(0);
  });

  it('se oggi è già fatto non serve il messaggio', () => {
    const t = gym();
    const ix = indice({ task: [t], log: [log(t, '2026-11-04')] });
    expect(mancatiDaRecuperare(ix, '2026-11-04')).toHaveLength(0);
  });

  it('X volte a settimana: confronta con la settimana precedente', () => {
    const t = task({ ricorrenza: { tipo: 'volte-settimana', volte: 3 }, dal: '2026-10-26' });
    const ix = indice({ task: [t], log: [log(t, '2026-10-27')] });
    const m = mancatiDaRecuperare(ix, '2026-11-02');
    expect(m).toHaveLength(1);
    expect(m[0]!.tipo).toBe('settimana');
  });

  it('ordina per priorità', () => {
    const a = task({ titolo: 'Bassa', priorita: 3 });
    const b = task({ titolo: 'Alta', priorita: 1 });
    const ix = indice({ task: [a, b] });
    expect(mancatiDaRecuperare(ix, '2026-11-04').map((m) => m.task.titolo)).toEqual(['Alta', 'Bassa']);
  });
});

describe('descrizione ricorrenza', () => {
  it('in italiano', () => {
    expect(descriviRicorrenza({ tipo: 'giorni', giorni: [5, 1, 3] })).toBe('Lun, mer, ven');
    expect(descriviRicorrenza({ tipo: 'giorni', giorni: [1, 2, 3, 4, 5] })).toBe('Dal lunedì al venerdì');
    expect(descriviRicorrenza({ tipo: 'volte-settimana', volte: 3 })).toBe('3 volte a settimana');
  });
});
