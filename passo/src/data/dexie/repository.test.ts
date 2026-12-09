import { describe, expect, it } from 'vitest';
import { validaBackup } from '../../domain/backup';
import { generaDemo } from '../../domain/demo';
import { OPZ } from '../../domain/test/fabbrica';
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
