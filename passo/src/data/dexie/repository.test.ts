import { describe, expect, it } from 'vitest';
import { validaBackup } from '../../domain/backup';
import { generaDemo } from '../../domain/demo';
import { OPZ } from '../../domain/test/fabbrica';
import Dexie from 'dexie';
import { creaScheda } from '../../domain/fisico/scheda';
import { DexieRepository } from './DexieRepository';

let n = 0;
const nuovoRepo = async () => {
  const r = new DexieRepository(`test-${++n}`);
  await r.apri();
  return r;
};

describe('repository Dexie', () => {
  it('al primo avvio crea impostazioni e le sei aree', async () => {
    const r = await nuovoRepo();
    const aree = await r.aree();
    expect(aree.map((a) => a.nome)).toEqual(['Studio', 'Curiosità', 'Allenamento', 'Divertimento', 'Giorgia', 'Prisma Locale']);
    const imp = await r.impostazioni();
    expect(imp.fineGiornataMin).toBe(240);
    expect(imp.onboardingFatto).toBe(false);
  });

  it('annullare un log non lo cancella: resta nello storico', async () => {
    const r = await nuovoRepo();
    await r.aggiungiLog({ id: 'l1', taskId: 't1', giorno: '2026-12-01', quantita: 1, timestamp: '2026-12-01T10:00:00Z', aPosteriori: false });
    await r.annullaLog('l1');
    const [l] = await r.log();
    expect(l!.annullatoIl).toBeTruthy();
    await r.ripristinaLog('l1');
    const [l2] = await r.log();
    expect(l2!.annullatoIl).toBeUndefined();
  });

  it('legge i log per intervallo di giorni e per task', async () => {
    const r = await nuovoRepo();
    for (const g of ['2026-11-30', '2026-12-01', '2026-12-02']) {
      await r.aggiungiLog({ id: g, taskId: 't1', giorno: g, quantita: 1, timestamp: `${g}T10:00:00Z`, aPosteriori: false });
    }
    expect(await r.log('2026-12-01', '2026-12-02')).toHaveLength(2);
    expect(await r.logDelTask('t1', '2026-12-01')).toHaveLength(1);
  });

  it('backup: export → import è un giro senza perdite', async () => {
    const r = await nuovoRepo();
    await r.inserisciDemo(generaDemo('2026-12-09', OPZ));
    await r.salvaImpostazioni({ nome: 'Edo', sogliaSerie: 70, onboardingFatto: true });
    await r.salvaDiario({ giorno: '2026-12-09', nota: 'Nota con "virgolette", emoji 🎉 e a capo\nseconda riga', umore: 4, aggiornatoIl: 'x' });
    await r.impostaPreferita('b:001', true);
    const backup = await r.esporta();
    const testo = JSON.stringify(backup);

    const esito = validaBackup(testo);
    expect(esito.ok).toBe(true);
    if (!esito.ok) return;
    expect(esito.anteprima.conteggi.task).toBe(10);

    const r2 = await nuovoRepo();
    await r2.importa(esito.dati);
    const backup2 = await r2.esporta();
    expect(backup2.tabelle).toEqual(backup.tabelle);
    expect((await r2.impostazioni()).nome).toBe('Edo');
  });

  it('dati demo separati: si eliminano senza toccare i dati veri', async () => {
    const r = await nuovoRepo();
    await r.salvaTask({
      id: 'vero', titolo: 'Vero', areaId: 'area-studio', tipo: 'check', passo: 1, priorita: 2, essenziale: false, ordine: 0,
      archiviato: false, creatoIl: 'x', aggiornatoIl: 'x', revisioni: [{ dal: '2026-12-01', ricorrenza: { tipo: 'ogni-giorno' }, obiettivo: 1 }],
    });
    await r.aggiungiLog({ id: 'lv', taskId: 'vero', giorno: '2026-12-01', quantita: 1, timestamp: 'x', aPosteriori: false });
    await r.inserisciDemo(generaDemo('2026-12-09', OPZ));
    expect(await r.contaDemo()).toBeGreaterThan(100);
    await r.eliminaDemo();
    expect(await r.contaDemo()).toBe(0);
    expect((await r.task()).map((t) => t.id)).toEqual(['vero']);
    expect(await r.log()).toHaveLength(1);
    expect(await r.aree()).toHaveLength(6);
  });

  it('reset totale: tutto torna come al primo avvio', async () => {
    const r = await nuovoRepo();
    await r.inserisciDemo(generaDemo('2026-12-09', OPZ));
    await r.salvaImpostazioni({ onboardingFatto: true });
    await r.resetTotale();
    expect(await r.task()).toHaveLength(0);
    expect(await r.aree()).toHaveLength(6);
    expect((await r.impostazioni()).onboardingFatto).toBe(false);
  });
});

describe('allenamento e alimentazione', () => {
  it('salva scheda, sedute, giorni di alimentazione e pesate; il backup li porta con sé', async () => {
    const r = await nuovoRepo();
    const sc = creaScheda({ inizio: '2026-12-09' });
    await r.salvaScheda(sc);
    await r.salvaAllenamento({
      id: 'a1', giorno: '2026-12-09', schedaId: sc.id, sedutaId: sc.sedute[0]!.id, settimana: 1,
      iniziatoIl: '2026-12-09T17:00:00Z', finitoIl: '2026-12-09T18:00:00Z',
      esercizi: [{ id: 'e', chiave: 'squat', serie: [{ kg: 60, rip: 10, fatta: true }] }],
      creatoIl: '', aggiornatoIl: '',
    });
    await r.salvaAlimentazione({ giorno: '2026-12-09', voci: [{ id: 'v', nome: 'Uova', proteine: 13, kcal: 145, ora: '' }], acqua: 4, verdure: 2, aggiornatoIl: '' });
    await r.salvaCorpo({ giorno: '2026-12-09', pesoKg: 70.4, aggiornatoIl: '' });
    expect(await r.allenamenti('2026-12-01', '2026-12-31')).toHaveLength(1);
    expect((await r.alimentazione('2026-12-09', '2026-12-09'))[0]!.acqua).toBe(4);

    const backup = await r.esporta();
    expect(backup.schema).toBe(2);
    const e = validaBackup(JSON.stringify(backup));
    expect(e.ok).toBe(true);
    const r2 = await nuovoRepo();
    if (e.ok) await r2.importa(e.dati);
    expect(await r2.schede()).toHaveLength(1);
    expect(await r2.allenamenti()).toHaveLength(1);
    expect((await r2.corpo())[0]!.pesoKg).toBe(70.4);
    await r2.eliminaCorpo('2026-12-09');
    expect(await r2.corpo()).toHaveLength(0);
  });

  it('un database della versione 1 si apre con le tabelle nuove e i dati di prima', async () => {
    const nome = `test-v1-${++n}`;
    const v1 = new Dexie(nome);
    v1.version(1).stores({
      aree: 'id, ordine', task: 'id, areaId, ordine', log: 'id, giorno, taskId, [taskId+giorno], timestamp',
      eccezioni: 'id, giorno, taskId, [taskId+giorno]', pause: 'id, dal, al', template: 'id, ordine', diario: 'giorno',
      argomenti: 'id, stato, ordine', sessioni: 'id, argomentoId, giorno', frasi: 'id', frasiPreferite: 'fraseId', traguardi: 'id', impostazioni: 'id',
    });
    await v1.open();
    await v1.table('log').add({ id: 'l1', taskId: 't', giorno: '2026-12-01', quantita: 1, timestamp: '', aPosteriori: false });
    v1.close();
    const r = new DexieRepository(nome);
    await r.apri();
    expect(await r.log()).toHaveLength(1);
    expect(await r.schede()).toEqual([]);
  });

  it('un backup vecchio senza le tabelle nuove resta valido; una seduta rotta no', () => {
    expect(validaBackup('{"app":"passo","formato":1,"schema":1,"tabelle":{"task":[]}}').ok).toBe(true);
    expect(validaBackup('{"app":"passo","formato":1,"tabelle":{"allenamenti":[{"id":"x"}]}}').ok).toBe(false);
  });
});

describe('validazione del backup', () => {
  it('rifiuta file non validi senza toccare nulla', () => {
    expect(validaBackup('non json').ok).toBe(false);
    expect(validaBackup('{"app":"altro"}').ok).toBe(false);
    expect(validaBackup('{"app":"passo","formato":99,"tabelle":{}}').ok).toBe(false);
    expect(validaBackup('{"app":"passo","formato":1,"tabelle":{"task":[{"id":"x"}]}}').ok).toBe(false);
    expect(validaBackup('{"app":"passo","formato":1,"tabelle":{"log":[{"id":"x","taskId":"t","giorno":"2026-02-30","quantita":1}]}}').ok).toBe(false);
  });
  it('accetta un backup minimo e avvisa dei log orfani', () => {
    const e = validaBackup('{"app":"passo","formato":1,"tabelle":{"log":[{"id":"x","taskId":"t","giorno":"2026-02-03","quantita":1}]}}');
    expect(e.ok).toBe(true);
    if (e.ok) expect(e.avvisi).toHaveLength(1);
  });
});
