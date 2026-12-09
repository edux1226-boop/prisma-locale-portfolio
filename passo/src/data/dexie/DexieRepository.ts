import { liveQuery, type Table } from 'dexie';
import { areeIniziali } from '../../domain/aree';
import { FORMATO_BACKUP, NOMI_TABELLE, type BackupDati, type Tabelle } from '../../domain/backup';
import type { GiornoKey } from '../../domain/giorno';
import { adessoIso } from '../../domain/id';
import { IMPOSTAZIONI_PREDEFINITE, type Impostazioni } from '../../domain/tipi';
import { segnalaErroreDati, type Lettura, type Osservabile, type Repository } from '../repository';
import { PassoDB, VERSIONE_SCHEMA } from './db';

/** Esegue una scrittura; se fallisce avvisa la UI (che propone l'export) e rilancia. */
async function scrivi<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    segnalaErroreDati(e);
    throw e;
  }
}

const tra = <T>(t: Table<T, string>, indice: string, da?: GiornoKey, a?: GiornoKey) =>
  da || a ? t.where(indice).between(da ?? '0000-00-00', a ?? '9999-99-99', true, true).toArray() : t.toArray();

export class DexieRepository implements Repository {
  readonly db: PassoDB;

  constructor(nome = 'passo') {
    this.db = new PassoDB(nome);
    // Al primo avvio: impostazioni e le sei aree.
    this.db.on('populate', (tx) => {
      const adesso = adessoIso();
      void tx.table('impostazioni').add({ ...IMPOSTAZIONI_PREDEFINITE, aggiornatoIl: adesso });
      void tx.table('aree').bulkAdd(areeIniziali(adesso));
    });
  }

  async apri(): Promise<void> {
    await this.db.open();
  }

  /* --------------------------- lettura --------------------------- */

  async impostazioni(): Promise<Impostazioni> {
    const i = await this.db.impostazioni.get('app');
    return { ...IMPOSTAZIONI_PREDEFINITE, ...i, pomodoro: { ...IMPOSTAZIONI_PREDEFINITE.pomodoro, ...i?.pomodoro } };
  }
  aree() {
    return this.db.aree.orderBy('ordine').toArray();
  }
  task() {
    return this.db.task.orderBy('ordine').toArray();
  }
  log(da?: GiornoKey, a?: GiornoKey) {
    return tra(this.db.log, 'giorno', da, a);
  }
  logDelTask(taskId: string, giorno: GiornoKey) {
    return this.db.log.where('[taskId+giorno]').equals([taskId, giorno]).sortBy('timestamp');
  }
  eccezioni(da?: GiornoKey, a?: GiornoKey) {
    return tra(this.db.eccezioni, 'giorno', da, a);
  }
  pause() {
    return this.db.pause.orderBy('dal').toArray();
  }
  template() {
    return this.db.template.orderBy('ordine').toArray();
  }
  diario(da?: GiornoKey, a?: GiornoKey) {
    return tra(this.db.diario, 'giorno', da, a);
  }
  diarioGiorno(giorno: GiornoKey) {
    return this.db.diario.get(giorno);
  }
  argomenti() {
    return this.db.argomenti.orderBy('ordine').toArray();
  }
  sessioni(argomentoId?: string) {
    return argomentoId ? this.db.sessioni.where('argomentoId').equals(argomentoId).toArray() : this.db.sessioni.toArray();
  }
  frasiMie() {
    return this.db.frasi.toArray();
  }
  frasiPreferite() {
    return this.db.frasiPreferite.toArray();
  }
  traguardi() {
    return this.db.traguardi.toArray();
  }
  schede() {
    return this.db.schede.toArray();
  }
  allenamenti(da?: GiornoKey, a?: GiornoKey) {
    return tra(this.db.allenamenti, 'giorno', da, a);
  }
  alimentazione(da?: GiornoKey, a?: GiornoKey) {
    return tra(this.db.alimentazione, 'giorno', da, a);
  }
  corpo() {
    return this.db.corpo.orderBy('giorno').toArray();
  }
  async contaDemo() {
    const [t, l] = await Promise.all([
      this.db.task.filter((x) => !!x.demo).count(),
      this.db.log.filter((x) => !!x.demo).count(),
    ]);
    return t + l;
  }

  osserva<T>(query: (r: Lettura) => Promise<T>): Osservabile<T> {
    const obs = liveQuery(() => query(this));
    return {
      subscribe: (onDato, onErrore) => {
        const s = obs.subscribe({ next: onDato, error: (e) => (onErrore ?? segnalaErroreDati)(e) });
        return { unsubscribe: () => s.unsubscribe() };
      },
    };
  }

  /* --------------------------- scrittura --------------------------- */

  salvaImpostazioni(patch: Partial<Omit<Impostazioni, 'id'>>) {
    return scrivi(async () => {
      await this.db.transaction('rw', this.db.impostazioni, async () => {
        const attuali = await this.impostazioni();
        await this.db.impostazioni.put({ ...attuali, ...patch, id: 'app', aggiornatoIl: adessoIso() });
      });
    });
  }

  salvaArea(a: Parameters<Repository['salvaArea']>[0]) {
    return scrivi(async () => void (await this.db.aree.put(a)));
  }
  salvaAree(a: Parameters<Repository['salvaAree']>[0]) {
    return scrivi(async () => void (await this.db.aree.bulkPut(a)));
  }
  salvaTask(t: Parameters<Repository['salvaTask']>[0]) {
    return scrivi(async () => void (await this.db.task.put(t)));
  }
  salvaTasks(t: Parameters<Repository['salvaTasks']>[0]) {
    return scrivi(async () => void (await this.db.task.bulkPut(t)));
  }
  aggiungiLog(l: Parameters<Repository['aggiungiLog']>[0]) {
    return scrivi(async () => void (await this.db.log.add(l)));
  }
  annullaLog(id: string) {
    return scrivi(async () => void (await this.db.log.update(id, { annullatoIl: adessoIso() })));
  }
  ripristinaLog(id: string) {
    return scrivi(async () => {
      await this.db.log
        .where('id')
        .equals(id)
        .modify((l) => {
          delete l.annullatoIl;
        });
    });
  }
  aggiungiEccezioni(e: Parameters<Repository['aggiungiEccezioni']>[0]) {
    return scrivi(async () => void (await this.db.eccezioni.bulkPut(e)));
  }
  rimuoviEccezioni(ids: string[]) {
    return scrivi(() => this.db.eccezioni.bulkDelete(ids));
  }
  salvaPausa(p: Parameters<Repository['salvaPausa']>[0]) {
    return scrivi(async () => void (await this.db.pause.put(p)));
  }
  eliminaPausa(id: string) {
    return scrivi(() => this.db.pause.delete(id));
  }
  salvaTemplate(t: Parameters<Repository['salvaTemplate']>[0]) {
    return scrivi(async () => void (await this.db.template.put(t)));
  }
  eliminaTemplate(id: string) {
    return scrivi(() => this.db.template.delete(id));
  }
  salvaDiario(d: Parameters<Repository['salvaDiario']>[0]) {
    return scrivi(async () => void (await this.db.diario.put(d)));
  }
  salvaArgomento(a: Parameters<Repository['salvaArgomento']>[0]) {
    return scrivi(async () => void (await this.db.argomenti.put(a)));
  }
  eliminaArgomento(id: string) {
    return scrivi(() =>
      this.db.transaction('rw', this.db.argomenti, this.db.sessioni, async () => {
        await this.db.sessioni.where('argomentoId').equals(id).delete();
        await this.db.argomenti.delete(id);
      }),
    );
  }
  aggiungiSessione(s: Parameters<Repository['aggiungiSessione']>[0]) {
    return scrivi(async () => void (await this.db.sessioni.put(s)));
  }
  eliminaSessione(id: string) {
    return scrivi(() => this.db.sessioni.delete(id));
  }
  salvaFraseMia(f: Parameters<Repository['salvaFraseMia']>[0]) {
    return scrivi(async () => void (await this.db.frasi.put(f)));
  }
  eliminaFraseMia(id: string) {
    return scrivi(() =>
      this.db.transaction('rw', this.db.frasi, this.db.frasiPreferite, async () => {
        await this.db.frasi.delete(id);
        await this.db.frasiPreferite.delete(id);
      }),
    );
  }
  impostaPreferita(fraseId: string, preferita: boolean) {
    return scrivi(async () => {
      if (preferita) await this.db.frasiPreferite.put({ fraseId, creatoIl: adessoIso() });
      else await this.db.frasiPreferite.delete(fraseId);
    });
  }
  sbloccaTraguardi(t: Parameters<Repository['sbloccaTraguardi']>[0]) {
    return scrivi(async () => void (await this.db.traguardi.bulkPut(t)));
  }

  salvaScheda(x: Parameters<Repository['salvaScheda']>[0]) {
    return scrivi(async () => void (await this.db.schede.put(x)));
  }
  salvaAllenamento(x: Parameters<Repository['salvaAllenamento']>[0]) {
    return scrivi(async () => void (await this.db.allenamenti.put(x)));
  }
  eliminaAllenamento(id: string) {
    return scrivi(() => this.db.allenamenti.delete(id));
  }
  salvaAlimentazione(x: Parameters<Repository['salvaAlimentazione']>[0]) {
    return scrivi(async () => void (await this.db.alimentazione.put(x)));
  }
  salvaCorpo(x: Parameters<Repository['salvaCorpo']>[0]) {
    return scrivi(async () => void (await this.db.corpo.put(x)));
  }
  eliminaCorpo(giorno: GiornoKey) {
    return scrivi(() => this.db.corpo.delete(giorno));
  }

  /* --------------------------- backup e demo --------------------------- */

  private tab(n: keyof Tabelle): Table<unknown, string> {
    return this.db.table<unknown, string>(n);
  }

  private tutte(): Table<unknown, string>[] {
    return NOMI_TABELLE.map((n) => this.tab(n));
  }

  async esporta(): Promise<BackupDati> {
        const tabelle = {} as Record<keyof Tabelle, unknown[]>;
    await this.db.transaction('r', this.tutte(), async () => {
      for (const n of NOMI_TABELLE) tabelle[n] = await this.tab(n).toArray();
    });
    return {
      app: 'passo',
      formato: FORMATO_BACKUP,
      schema: VERSIONE_SCHEMA,
      esportatoIl: adessoIso(),
      tabelle: tabelle as unknown as Tabelle,
    };
  }

  importa(dati: BackupDati) {
    return scrivi(async () => {
      await this.db.transaction('rw', this.tutte(), async () => {
        for (const n of NOMI_TABELLE) {
          const tab = this.tab(n);
          await tab.clear();
          await tab.bulkAdd(dati.tabelle[n]);
        }
        // Un backup senza impostazioni o senza aree non lascia l'app vuota.
        if (dati.tabelle.impostazioni.length === 0) {
          await this.db.impostazioni.put({ ...IMPOSTAZIONI_PREDEFINITE, onboardingFatto: true, aggiornatoIl: adessoIso() });
        }
      });
    });
  }

  inserisciDemo(dati: Partial<Tabelle>) {
    return scrivi(async () => {
      await this.db.transaction('rw', this.tutte(), async () => {
        for (const n of NOMI_TABELLE) {
          const righe = dati[n];
          if (righe?.length) await this.tab(n).bulkPut(righe);
        }
      });
    });
  }

  eliminaDemo() {
    return scrivi(async () => {
      const db = this.db;
      const tabelle = [db.task, db.log, db.eccezioni, db.pause, db.diario, db.argomenti, db.sessioni, db.traguardi, db.template, db.schede, db.allenamenti, db.alimentazione, db.corpo];
      await db.transaction('rw', tabelle, async () => {
        await db.task.filter((x) => !!x.demo).delete();
        await db.log.filter((x) => !!x.demo).delete();
        await db.eccezioni.filter((x) => !!x.demo).delete();
        await db.pause.filter((x) => !!x.demo).delete();
        await db.diario.filter((x) => !!x.demo).delete();
        await db.argomenti.filter((x) => !!x.demo).delete();
        await db.sessioni.filter((x) => !!x.demo).delete();
        await db.traguardi.filter((x) => !!x.demo).delete();
        await db.template.filter((x) => !!x.demo).delete();
        await db.schede.filter((x) => !!x.demo).delete();
        await db.allenamenti.filter((x) => !!x.demo).delete();
        await db.alimentazione.filter((x) => !!x.demo).delete();
        await db.corpo.filter((x) => !!x.demo).delete();
      });
    });
  }

  resetTotale() {
    return scrivi(async () => {
      await this.db.transaction('rw', this.tutte(), async () => {
        for (const n of NOMI_TABELLE) await this.tab(n).clear();
        const adesso = adessoIso();
        await this.db.impostazioni.put({ ...IMPOSTAZIONI_PREDEFINITE, aggiornatoIl: adesso });
        await this.db.aree.bulkAdd(areeIniziali(adesso));
      });
    });
  }

  async chiediPersistenza(): Promise<boolean> {
    try {
      if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
      return (await navigator.storage?.persist?.()) ?? false;
    } catch {
      return false;
    }
  }
}
