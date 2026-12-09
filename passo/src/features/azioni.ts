/**
 * Le azioni dell'utente. Ognuna scrive tramite il repository e restituisce come annullarla:
 * il toast "Annulla" usa proprio questa funzione.
 */
import { aggiungiGiorni, giornoLogico, type GiornoKey } from '../domain/giorno';
import { adessoIso, nuovoId } from '../domain/id';
import { conNuovaRevisione } from '../domain/ricorrenza';
import type { Eccezione, Impostazioni, Log, Pausa, Revisione, Task } from '../domain/tipi';
import type { Repository } from '../data/repository';
import { mostraToast } from '../ui/toast';
import { vibra } from '../ui/feedback';

type Annulla = () => Promise<void>;

function conToast(testo: string, annulla: Annulla) {
  mostraToast({ testo, annulla });
}

/** Giorno logico "adesso" per decidere se un log è a posteriori. */
function giornoAdesso(imp: Pick<Impostazioni, 'fineGiornataMin' | 'fuso'>): GiornoKey {
  return giornoLogico(new Date(), imp);
}

export async function registra(
  repo: Repository,
  imp: Impostazioni,
  task: Task,
  giorno: GiornoKey,
  quantita: number,
  opz: { origine?: Log['origine']; silenzioso?: boolean; testo?: string } = {},
): Promise<Log> {
  const l: Log = {
    id: nuovoId(),
    taskId: task.id,
    giorno,
    quantita,
    timestamp: adessoIso(),
    aPosteriori: giorno < giornoAdesso(imp),
    origine: opz.origine ?? 'tocco',
  };
  await repo.aggiungiLog(l);
  vibra('tocco');
  if (!opz.silenzioso) {
    const testo =
      opz.testo ??
      (task.tipo === 'check' ? `«${task.titolo}» fatto` : `+${quantita}${task.unita ? ` ${task.unita}` : ''} · ${task.titolo}`);
    conToast(testo, async () => {
      await repo.annullaLog(l.id);
    });
  }
  return l;
}

/** "−" su un contatore o "non fatto" su un check: annulla l'ultimo evento attivo. */
export async function togliUltimo(repo: Repository, task: Task, giorno: GiornoKey, testo?: string): Promise<boolean> {
  const logs = (await repo.logDelTask(task.id, giorno)).filter((l) => !l.annullatoIl && l.quantita > 0);
  const ultimo = logs[logs.length - 1];
  if (!ultimo) return false;
  await repo.annullaLog(ultimo.id);
  vibra('tocco');
  conToast(testo ?? (task.tipo === 'check' ? `«${task.titolo}» da fare` : `−${ultimo.quantita} · ${task.titolo}`), async () => {
    await repo.ripristinaLog(ultimo.id);
  });
  return true;
}

/** Check già fatto toccato di nuovo: torna "da fare" (annulla tutti gli eventi del giorno). */
export async function annullaCheck(repo: Repository, task: Task, giorno: GiornoKey) {
  const attivi = (await repo.logDelTask(task.id, giorno)).filter((l) => !l.annullatoIl && l.quantita > 0);
  for (const l of attivi) await repo.annullaLog(l.id);
  vibra('tocco');
  conToast(`«${task.titolo}» da fare`, async () => {
    for (const l of attivi) await repo.ripristinaLog(l.id);
  });
}

export async function salta(repo: Repository, task: Task, giorno: GiornoKey, motivo?: string, quando = 'oggi') {
  const e: Eccezione = { id: nuovoId(), giorno, taskId: task.id, tipo: 'salto', motivo: motivo?.trim() || undefined, creatoIl: adessoIso() };
  await repo.aggiungiEccezioni([e]);
  conToast(`«${task.titolo}» saltato ${quando}`, () => repo.rimuoviEccezioni([e.id]));
}

export async function togliEccezioni(repo: Repository, ids: string[], testo: string, ripristina: Eccezione[]) {
  await repo.rimuoviEccezioni(ids);
  conToast(testo, () => repo.aggiungiEccezioni(ripristina));
}

export async function spostaADomani(repo: Repository, task: Task, oggi: GiornoKey) {
  const domani = aggiungiGiorni(oggi, 1);
  const rev = task.revisioni[task.revisioni.length - 1]!;
  if (rev.ricorrenza.tipo === 'una-volta') {
    const prima = task;
    const nuova: Revisione = { ...rev, dal: oggi, ricorrenza: { tipo: 'una-volta', data: domani } };
    const aggiornato = { ...task, revisioni: conNuovaRevisione(task, nuova), aggiornatoIl: adessoIso() };
    await repo.salvaTask(aggiornato);
    conToast(`«${task.titolo}» spostato a domani`, () => repo.salvaTask(prima));
    return;
  }
  const e: Eccezione[] = [
    { id: nuovoId(), giorno: oggi, taskId: task.id, tipo: 'salto', motivo: 'Spostato a domani', creatoIl: adessoIso() },
    { id: nuovoId(), giorno: domani, taskId: task.id, tipo: 'aggiunta', creatoIl: adessoIso() },
  ];
  await repo.aggiungiEccezioni(e);
  conToast(`«${task.titolo}» spostato a domani`, () => repo.rimuoviEccezioni(e.map((x) => x.id)));
}

export async function archivia(repo: Repository, task: Task, oggi: GiornoKey) {
  const prima = task;
  await repo.salvaTask({ ...task, archiviato: true, archiviatoIl: oggi, aggiornatoIl: adessoIso() });
  conToast(`«${task.titolo}» archiviato`, () => repo.salvaTask(prima));
}

export async function ripristina(repo: Repository, task: Task) {
  await repo.salvaTask({ ...task, archiviato: false, archiviatoIl: undefined, aggiornatoIl: adessoIso() });
  mostraToast({ testo: `«${task.titolo}» di nuovo attivo` });
}

/** Aggiunge le occorrenze dei task di un template in un giorno, senza doppioni. */
export async function applicaTemplate(repo: Repository, taskIds: string[], giorno: GiornoKey, giaPrevisti: Set<string>, nome: string) {
  const nuove: Eccezione[] = taskIds
    .filter((id) => !giaPrevisti.has(id))
    .map((taskId) => ({ id: nuovoId(), giorno, taskId, tipo: 'aggiunta' as const, creatoIl: adessoIso() }));
  if (nuove.length === 0) {
    mostraToast({ testo: `I task di «${nome}» ci sono già tutti` });
    return;
  }
  await repo.aggiungiEccezioni(nuove);
  conToast(`«${nome}»: ${nuove.length === 1 ? 'aggiunto 1 task' : `aggiunti ${nuove.length} task`}`, () =>
    repo.rimuoviEccezioni(nuove.map((x) => x.id)),
  );
}

export async function attivaGiornoMinimo(repo: Repository, imp: Impostazioni, giorno: GiornoKey, attivo: boolean) {
  const prima = imp.giorniMinimi;
  const dopo = attivo ? [...new Set([...prima, giorno])].sort() : prima.filter((g) => g !== giorno);
  await repo.salvaImpostazioni({ giorniMinimi: dopo });
  vibra('tocco');
  mostraToast({
    testo: attivo ? 'Giorno minimo attivo: contano solo gli essenziali' : 'Giorno minimo disattivato',
    annulla: () => repo.salvaImpostazioni({ giorniMinimi: prima }),
  });
}

/** "Riparto oggi": la pausa finisce ieri (o sparisce, se cominciava oggi). */
export async function terminaPausa(repo: Repository, p: Pausa, oggi: GiornoKey) {
  const prima = p;
  if (p.dal >= oggi) await repo.eliminaPausa(p.id);
  else await repo.salvaPausa({ ...p, al: aggiungiGiorni(oggi, -1), aggiornatoIl: adessoIso() });
  vibra('successo');
  conToast('Pausa finita: da oggi si riparte', () => repo.salvaPausa(prima));
}

/** La pausa che copre `giorno`, se c'è. */
export function pausaDel(pause: Pausa[], giorno: GiornoKey): Pausa | undefined {
  return pause.find((p) => p.dal <= giorno && (!p.al || giorno <= p.al));
}
