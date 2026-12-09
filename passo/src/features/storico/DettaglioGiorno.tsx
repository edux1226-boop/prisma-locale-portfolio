import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni, differenzaGiorni, giornoADate } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { calcolaGiorno, GIORNI_RECUPERO_SERIE, ordinaVoci, type Voce } from '../../domain/piano';
import type { Area, Task } from '../../domain/tipi';
import { AnelloGiorno } from '../../ui/Anello';
import { Intestazione, Pulsante, PulsanteIcona } from '../../ui/base';
import { stileArea } from '../../ui/colori';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { annullaCheck, registra, togliUltimo } from '../azioni';
import { CardTask } from '../oggi/CardTask';
import { FoglioAzioni } from '../oggi/FoglioAzioni';
import { maiuscola } from '../oggi/Oggi';
import { Riflessione } from '../oggi/Riflessione';
import { EditorTask } from '../task/EditorTask';

/** Il dettaglio di un giorno: cosa hai fatto, cosa no, come stavi. Si può correggere a posteriori. */
export function DettaglioGiorno({ giorno }: { giorno: string }) {
  const repo = useRepo();
  const dati = useDati();
  const { indice, oggi, aree, impostazioni, diario, pause } = dati;
  const [, naviga] = useLocation();
  const [azioni, setAzioni] = useState<string | null>(null);
  const [editor, setEditor] = useState<string | null>(null);
  const [aggiungi, setAggiungi] = useState(false);
  const [sbloccato, setSbloccato] = useState<string | null>(null);

  const mappaAree = useMemo(() => new Map(aree.map((a) => [a.id, a])), [aree]);
  const futuro = giorno > oggi;
  const distanza = differenzaGiorni(giorno, oggi);
  const primo = indice.primoGiorno && indice.primoGiorno < oggi ? indice.primoGiorno : aggiungiGiorni(oggi, -1);
  const data = giornoADate(giorno);
  const titolo = maiuscola(format(data, 'EEEE d MMMM', { locale: it }));
  const sotto = distanza === 0 ? 'Oggi' : distanza === 1 ? 'Ieri' : `${format(data, 'yyyy')} · ${distanza} giorni fa`;

  const indietro = () => naviga('/storico');
  const vai = (g: string) => naviga(`/storico/${g}`, { replace: true });
  const navigazione = (
    <div className="flex">
      <PulsanteIcona icona="sinistra" etichetta="Giorno precedente" onClick={() => vai(aggiungiGiorni(giorno, -1))} disabled={giorno <= primo} className="disabled:opacity-30" />
      <PulsanteIcona icona="destra" etichetta="Giorno successivo" onClick={() => vai(aggiungiGiorni(giorno, 1))} disabled={giorno >= oggi} className="disabled:opacity-30" />
    </div>
  );

  if (futuro) {
    return (
      <div>
        <Intestazione titolo={titolo} sotto="Deve ancora arrivare" indietro={indietro} />
        <p className="px-5 text-[15.5px] leading-relaxed text-tenue">Lo storico raccoglie i giorni passati. Per pianificare domani usa la vista Domani nella schermata Oggi.</p>
      </div>
    );
  }

  const gc = calcolaGiorno(indice, giorno);
  const pausa = gc.pausa ? pause.find((p) => p.dal <= giorno && (!p.al || giorno <= p.al)) : undefined;
  const ordinate = ordinaVoci(gc.voci);
  const fatti = ordinate.filter((v) => v.completato);
  const nonFatti = ordinate.filter((v) => !v.completato && !v.saltato && v.modo === 'richiesto');
  const parziali = ordinate.filter((v) => !v.completato && !v.saltato && v.modo !== 'richiesto' && v.quantita > 0);
  const saltati = ordinate.filter((v) => v.saltato);
  const vociAnello = gc.voci
    .filter((v) => v.conta)
    .sort((a, b) => (mappaAree.get(a.areaId)?.ordine ?? 99) - (mappaAree.get(b.areaId)?.ordine ?? 99) || a.task.ordine - b.task.ordine);
  const percentuale = gc.percentuale === null ? null : Math.round(gc.percentuale);
  const diarioGiorno = diario.find((d) => d.giorno === giorno);
  const voceAzioni = gc.voci.find((v) => v.task.id === azioni) ?? null;

  // Ciò che si può ancora aggiungere a quel giorno: task esistenti, non ancora in lista.
  const inLista = new Set([...fatti, ...nonFatti, ...parziali, ...saltati].map((v) => v.task.id));
  const aggiungibili = dati.task.filter((t) => !inLista.has(t.id) && (!t.archiviato || (t.archiviatoIl ?? '') > giorno));

  // Oltre i 2 giorni il passato si guarda e basta, finché non lo sblocchi: un tocco distratto
  // mentre scorri non deve cambiare le statistiche.
  const bloccato = distanza > GIORNI_RECUPERO_SERIE && sbloccato !== giorno;
  const incrementa = (v: Voce) => void registra(repo, impostazioni, v.task, giorno, v.task.passo);
  const riga = (v: Voce) => (
    <CardTask
      key={v.task.id}
      voce={v}
      area={mappaAree.get(v.areaId)}
      sola={bloccato}
      passato={distanza > 0}
      onIncrementa={() => incrementa(v)}
      onDecrementa={() => void togliUltimo(repo, v.task, giorno)}
      onToggle={() => void (v.completato ? annullaCheck(repo, v.task, giorno) : registra(repo, impostazioni, v.task, giorno, 1))}
      onAzioni={bloccato ? undefined : () => setAzioni(v.task.id)}
    />
  );

  const puoPausa = distanza <= GIORNI_RECUPERO_SERIE && !gc.pausa;
  const segnaPausa = async () => {
    const adesso = adessoIso();
    const p = { id: nuovoId(), dal: giorno, al: giorno, motivo: 'Giorno di pausa', creatoIl: adesso, aggiornatoIl: adesso };
    await repo.salvaPausa(p);
    mostraToast({ testo: 'Giorno di pausa: non conta e non rompe la serie', annulla: () => repo.eliminaPausa(p.id) });
  };
  const togliPausa = async () => {
    if (!pausa) return;
    const prima = pausa;
    await repo.eliminaPausa(pausa.id);
    mostraToast({ testo: 'Pausa tolta', annulla: () => repo.salvaPausa(prima) });
  };

  return (
    <div className="pb-6">
      <Intestazione titolo={titolo} sotto={sotto} indietro={indietro} destra={navigazione} />

      <div className="space-y-3 px-4">
        <section className="flex items-center gap-4 rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Riepilogo del giorno">
          <AnelloGiorno voci={vociAnello.length ? vociAnello : gc.voci.filter((v) => v.modo === 'richiesto')} aree={mappaAree} dimensione={88} spessore={9}>
            {gc.pausa ? (
              <Icona nome="pausa" dimensione={22} className="text-tenue" />
            ) : percentuale === null ? (
              <span className="text-[20px] text-tenue">–</span>
            ) : (
              <span className="titolo-display text-[24px]">
                {percentuale}
                <span className="text-[15px] text-tenue">%</span>
              </span>
            )}
          </AnelloGiorno>
          <div className="min-w-0 flex-1 space-y-1">
            {gc.pausa ? (
              <>
                <p className="text-[16px] font-bold">Giorno di pausa</p>
                <p className="text-[14px] leading-snug text-tenue">{pausa?.motivo && pausa.motivo !== 'Giorno di pausa' ? `${pausa.motivo}. ` : ''}Non conta e non rompe la serie.</p>
              </>
            ) : gc.contati === 0 ? (
              <p className="text-[15px] leading-snug text-tenue">Niente in programma quel giorno.</p>
            ) : (
              <>
                <p className="text-[16px] font-bold">
                  {gc.completati} di {gc.contati} {gc.contati === 1 ? 'fatto' : 'fatti'}
                </p>
                {gc.saltati > 0 && <p className="text-[14px] text-tenue">{gc.saltati === 1 ? '1 saltato' : `${gc.saltati} saltati`}, senza pesare sulla percentuale</p>}
              </>
            )}
            {gc.minimo && (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-superficie-2 px-2.5 py-1 text-[13px] font-semibold">
                <Icona nome="foglia" dimensione={15} /> Giorno minimo
              </p>
            )}
          </div>
        </section>

        {distanza > 0 && distanza <= GIORNI_RECUPERO_SERIE && (
          <p className="flex gap-2.5 px-1 text-[14px] leading-snug text-tenue">
            <Icona nome="info" dimensione={18} className="mt-px shrink-0" />
            Sei ancora in tempo: quello che registri adesso conta anche per la serie.
          </p>
        )}
        {distanza > GIORNI_RECUPERO_SERIE &&
          (bloccato ? (
            <button
              type="button"
              onClick={() => setSbloccato(giorno)}
              className="flex min-h-13 w-full items-center gap-3 rounded-[var(--radius-gruppo)] bg-superficie px-4 text-left active:bg-premuto"
            >
              <Icona nome="lucchetto" dimensione={20} className="text-tenue" />
              <span className="flex-1">
                <span className="block text-[15.5px] font-semibold">Modifica questo giorno</span>
                <span className="text-[13.5px] text-tenue">Per correggere qualcosa che hai dimenticato</span>
              </span>
            </button>
          ) : (
            <p className="flex gap-2.5 px-1 text-[14px] leading-snug text-tenue">
              <Icona nome="info" dimensione={18} className="mt-px shrink-0" />
              {`Quello che registri adesso entra nei totali e nelle statistiche, ma non ripara la serie: per quella valgono ${GIORNI_RECUPERO_SERIE} giorni.`}
            </p>
          ))}

        {fatti.length > 0 && <Gruppo titolo="Fatti" conteggio={fatti.length} voci={fatti} riga={riga} />}
        {nonFatti.length > 0 && <Gruppo titolo={distanza === 0 ? 'Da fare' : 'Non fatti'} conteggio={nonFatti.length} voci={nonFatti} riga={riga} />}
        {parziali.length > 0 && <Gruppo titolo="Iniziati" conteggio={parziali.length} voci={parziali} riga={riga} />}
        {saltati.length > 0 && <Gruppo titolo="Saltati" conteggio={saltati.length} voci={saltati} riga={riga} />}

        {aggiungibili.length > 0 && !bloccato && (
          <button
            type="button"
            onClick={() => setAggiungi(true)}
            className="flex min-h-13 w-full items-center gap-3 rounded-[var(--radius-gruppo)] border border-dashed border-filo px-4 text-left text-[15.5px] font-semibold text-tenue active:bg-premuto"
          >
            <Icona nome="piu" dimensione={20} tratto={2.2} />
            {distanza === 0 ? 'Registra un altro task' : 'Registra qualcosa che avevi fatto'}
          </button>
        )}

        <Riflessione key={giorno} giorno={giorno} diario={diarioGiorno} titolo={distanza === 0 ? "Com'è andata oggi?" : "Com'era andata?"}
          segnaposto={distanza === 0 ? undefined : "Una riga su com'era andata"}
        />

        {puoPausa && (
          <Pulsante variante="fantasma" pieno icona="pausa" onClick={() => void segnaPausa()}>
            Segna come giorno di pausa
          </Pulsante>
        )}
        {pausa && pausa.dal === pausa.al && distanza <= GIORNI_RECUPERO_SERIE && (
          <Pulsante variante="fantasma" pieno icona="play" onClick={() => void togliPausa()}>
            Togli la pausa
          </Pulsante>
        )}
      </div>

      <FoglioAzioni voce={voceAzioni} giorno={giorno} onChiudi={() => setAzioni(null)} onModifica={(id) => setEditor(id)} />
      <EditorTask aperto={!!editor} onChiudi={() => setEditor(null)} task={dati.task.find((t) => t.id === editor)} />
      <Foglio aperto={aggiungi} onChiudi={() => setAggiungi(false)} titolo="Cosa avevi fatto?">
        {aggiungi && (
          <ScegliTask
            task={aggiungibili}
            aree={aree}
            onScegli={(t) => {
              setAggiungi(false);
              void registra(repo, impostazioni, t, giorno, t.tipo === 'check' ? 1 : t.passo);
            }}
          />
        )}
      </Foglio>
    </div>
  );
}

function Gruppo({ titolo, conteggio, voci, riga }: { titolo: string; conteggio: number; voci: Voce[]; riga: (v: Voce) => React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
      <h2 className="flex items-baseline justify-between px-4 pt-3.5 pb-1">
        <span className="text-[16px] font-bold tracking-tight">{titolo}</span>
        <span className="text-[14px] font-semibold text-tenue">{conteggio}</span>
      </h2>
      <div className="divide-y divide-filo/70 pb-1">{voci.map(riga)}</div>
    </section>
  );
}

function ScegliTask({ task, aree, onScegli }: { task: Task[]; aree: Area[]; onScegli: (t: Task) => void }) {
  const ordinati = [...task].sort((a, b) => {
    const ia = aree.findIndex((x) => x.id === a.areaId);
    const ib = aree.findIndex((x) => x.id === b.areaId);
    return ia - ib || a.ordine - b.ordine;
  });
  return (
    <div className="pb-2">
      <p className="mb-3 text-[14.5px] leading-snug text-tenue">Tocca un task per segnarlo fatto in quel giorno. Per un contatore aggiunge un passo: poi lo regoli con − e +.</p>
      <ul className="-mx-5 divide-y divide-filo">
        {ordinati.map((t) => {
          const a = aree.find((x) => x.id === t.areaId);
          return (
            <li key={t.id} style={stileArea(a)}>
              <button type="button" onClick={() => onScegli(t)} className="flex min-h-14 w-full items-center gap-3 px-5 text-left active:bg-premuto">
                <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--a-v)] text-[17px]" aria-hidden="true">
                  {a?.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-medium">{t.titolo}</span>
                  {(t.tipo === 'contatore' || t.demo) && (
                    <span className="text-[13.5px] text-tenue">
                      {t.tipo === 'contatore' ? `+${t.passo}${t.unita ? ` ${t.unita}` : ''}` : ''}
                      {t.tipo === 'contatore' && t.demo ? ' · ' : ''}
                      {t.demo ? 'demo' : ''}
                    </span>
                  )}
                </span>
                <Icona nome={t.tipo === 'check' ? 'spunta' : 'piu'} dimensione={20} className="text-[var(--a-t)]" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
