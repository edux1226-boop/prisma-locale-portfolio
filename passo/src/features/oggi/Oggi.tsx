import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni, formatoOra, giornoADate, giornoCalendario, partiOrologio } from '../../domain/giorno';
import { adessoIso } from '../../domain/id';
import { messaggiOggi, type Messaggio } from '../../domain/messaggi';
import { calcolaGiorno, ordinaVoci, vociPrincipali, vociSettimana, type Voce } from '../../domain/piano';
import { serieGlobale } from '../../domain/serie';
import { minutiPrevisti } from '../../domain/statistiche';
import type { Area } from '../../domain/tipi';
import { Pulsante, Segmentato, Vuoto } from '../../ui/base';
import { AnelloGiorno } from '../../ui/Anello';
import { stileArea } from '../../ui/colori';
import { lanciaCoriandoli } from '../../ui/Coriandoli';
import { vibra } from '../../ui/feedback';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { annullaCheck, attivaGiornoMinimo, pausaDel, registra, terminaPausa, togliUltimo } from '../azioni';
import { EditorPausa } from '../altro/EditorPausa';
import { descriviPausa } from '../altro/Pause';
import { Foglio } from '../../ui/Foglio';
import { CardRiepilogo } from '../statistiche/CardRiepilogo';
import { EditorTask, type BozzaTask } from '../task/EditorTask';
import { CardFisicoOggi } from '../fisico/CardOggi';
import { CardTask } from './CardTask';
import { FoglioAzioni } from './FoglioAzioni';
import { FraseGiorno } from './FraseGiorno';
import { NuovoRapido } from './NuovoRapido';
import { Riflessione } from './Riflessione';
import { FoglioTemplate } from '../task/Template';
import { qui } from '../../app/percorso';

const CHIAVE_CHIUSE = 'passo:aree-chiuse';
const SECONDARI = new Set<Messaggio['tipo']>(['backup', 'mattina', 'sera']);

function durata(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r === 0 ? `${h} h` : `${h} h ${r}`;
}

function saluto(ora: number, nome?: string): string {
  const base = ora >= 5 && ora < 13 ? 'Buongiorno' : ora >= 13 && ora < 18 ? 'Buon pomeriggio' : ora >= 18 ? 'Buonasera' : 'Buonanotte';
  const n = nome?.trim();
  return n ? `${base}, ${n}` : base;
}

export const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Oggi() {
  const repo = useRepo();
  const dati = useDati();
  const { oggi, indice, aree, impostazioni, diario } = dati;
  const [, naviga] = useLocation();
  const [vista, setVista] = useState<'oggi' | 'domani'>('oggi');
  const giorno = vista === 'oggi' ? oggi : aggiungiGiorni(oggi, 1);
  const [azioni, setAzioni] = useState<string | null>(null);
  const [rapido, setRapido] = useState(false);
  const [editor, setEditor] = useState<{ taskId?: string; bozza?: BozzaTask } | null>(null);
  const [template, setTemplate] = useState(false);
  const [fermo, setFermo] = useState(false);
  const [sceltaEssenziali, setSceltaEssenziali] = useState(false);
  const [chiuse, setChiuse] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CHIAVE_CHIUSE) ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const gc = calcolaGiorno(indice, giorno);
  const pausaOggi = vista === 'oggi' ? pausaDel(dati.pause, oggi) : undefined;
  const mappaAree = useMemo(() => new Map(aree.map((a) => [a.id, a])), [aree]);
  const serie = useMemo(() => serieGlobale(indice, oggi), [indice, oggi]);
  const adesso = new Date();
  const orologio = partiOrologio(adesso, impostazioni.fuso);
  const dopoMezzanotte = giornoCalendario(adesso, impostazioni.fuso) !== oggi;
  const diarioOggi = diario.find((d) => d.giorno === oggi);

  const messaggi = useMemo(
    () =>
      vista === 'oggi'
        ? messaggiOggi({
            ix: indice,
            oggi,
            imp: impostazioni,
            minutiAdesso: orologio.ora * 60 + orologio.minuto,
            adesso,
            haDati: dati.log.length > 0,
            haDiarioOggi: !!diarioOggi && (!!diarioOggi.umore || !!diarioOggi.nota),
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [indice, oggi, impostazioni, vista, dati.log.length, diarioOggi, orologio.ora],
  );
  // In cima solo ciò che cambia il modo di affrontare la giornata; il resto dopo i task.
  const inCima = messaggi.filter((x) => !SECONDARI.has(x.tipo)).slice(0, 1);
  const inFondo = messaggi.filter((x) => SECONDARI.has(x.tipo)).slice(0, 1);
  const daRecuperare = new Set(messaggi.find((x) => x.tipo === 'mai-due-volte')?.taskIds ?? []);

  const principali = ordinaVoci(vociPrincipali(gc));
  const settimana = ordinaVoci(vociSettimana(gc));
  const vociAnello = gc.voci
    .filter((v) => v.conta || (v.modo === 'richiesto' && !v.saltato && !gc.pausa))
    .sort((a, b) => (mappaAree.get(a.areaId)?.ordine ?? 99) - (mappaAree.get(b.areaId)?.ordine ?? 99) || a.task.ordine - b.task.ordine);
  const percentuale = gc.percentuale === null ? null : Math.round(gc.percentuale);
  const fatti = vociAnello.filter((v) => v.completato).length;
  const aMeta = vociAnello.filter((v) => !v.completato && v.frazione > 0).length;
  const minutiDomani = vociAnello.reduce((s, v) => s + minutiPrevisti(v), 0);
  const haTemplate = dati.template.length > 0;

  // Celebrazione quando la giornata arriva al 100% (solo se succede adesso, non all'apertura).
  const precedente = useRef<{ giorno: string; p: number | null } | null>(null);
  useEffect(() => {
    const prima = precedente.current;
    precedente.current = { giorno, p: gc.percentuale };
    if (vista !== 'oggi' || !prima || prima.giorno !== giorno) return;
    if (gc.percentuale === 100 && (prima.p ?? 0) < 100 && gc.contati > 0) {
      vibra('successo');
      lanciaCoriandoli();
      mostraToast({ testo: gc.minimo ? 'Essenziali fatti. La catena tiene.' : 'Tutto fatto. Goditi il resto della giornata.' });
    }
  }, [gc.percentuale, gc.contati, gc.minimo, giorno, vista]);

  const toggleArea = (id: string) => {
    const n = chiuse.includes(id) ? chiuse.filter((x) => x !== id) : [...chiuse, id];
    setChiuse(n);
    localStorage.setItem(CHIAVE_CHIUSE, JSON.stringify(n));
  };

  const voceAzioni = gc.voci.find((v) => v.task.id === azioni) ?? null;

  const incrementa = async (v: Voce) => {
    const prima = v.quantita;
    await registra(repo, impostazioni, v.task, giorno, v.task.passo);
    if (prima < v.obiettivo && prima + v.task.passo >= v.obiettivo) {
      vibra('successo');
      mostraToast({
        testo: `Obiettivo raggiunto: ${prima + v.task.passo} ${v.task.unita ?? ''}`.trim(),
        annulla: () => togliUltimo(repo, v.task, giorno).then(() => undefined),
      });
    }
  };

  const chiudiMessaggio = (msg: Messaggio) => {
    if (msg.tipo === 'riepilogo-mese' || msg.tipo === 'riepilogo-anno') {
      void repo.salvaImpostazioni({ riepiloghiVisti: [...impostazioni.riepiloghiVisti, msg.id] });
    } else {
      // Tiene solo gli ultimi banner chiusi: niente crescita infinita.
      void repo.salvaImpostazioni({ bannerChiusi: [...impostazioni.bannerChiusi.slice(-60), msg.id] });
    }
  };

  const gruppi = raggruppa(gc.minimo && vista === 'oggi' ? principali.filter((v) => v.task.essenziale) : principali, aree);
  const facoltativiMinimo = gc.minimo && vista === 'oggi' ? principali.filter((v) => !v.task.essenziale) : [];
  const nessunTask = dati.task.filter((t) => !t.archiviato).length === 0;

  return (
    <div className="pb-6">
      <header className="px-5 pt-5">
        <p className="text-[15px] font-medium text-tenue">{saluto(orologio.ora, impostazioni.nome)}</p>
        <h1 className="titolo-display mt-0.5 text-[34px]">{maiuscola(format(giornoADate(giorno), 'EEEE d MMMM', { locale: it }))}</h1>
        {dopoMezzanotte && vista === 'oggi' && (
          <p className="mt-1 text-[14px] leading-snug text-tenue">
            Ancora {format(giornoADate(oggi), 'EEEE', { locale: it })}: la giornata finisce alle {formatoOra(impostazioni.fineGiornataMin)}.
          </p>
        )}
        <div className="mt-3.5 flex items-center gap-2">
          <div className="min-w-0 flex-1">
          <Segmentato
            etichetta="Giorno"
            valore={vista}
            onCambia={setVista}
            opzioni={[
              { valore: 'oggi', testo: 'Oggi' },
              { valore: 'domani', testo: 'Domani' },
            ]}
          />
          </div>
          <button
            type="button"
            onClick={() => setRapido(true)}
            aria-label={vista === 'oggi' ? 'Aggiungi un task per oggi' : 'Aggiungi un task per domani'}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-inchiostro text-fondo transition-transform active:scale-90"
          >
            <Icona nome="piu" dimensione={22} tratto={2.2} />
          </button>
        </div>
      </header>

      {nessunTask ? (
        <Vuoto
          icona="🌱"
          titolo="Una pagina bianca"
          testo="Qui ci saranno le cose che vuoi fare ogni giorno. Comincia da una sola, piccola: domani ne aggiungi un'altra."
          azione={
            <Pulsante icona="piu" onClick={() => setRapido(true)}>
              Crea il primo task
            </Pulsante>
          }
        />
      ) : (
        <>
          <section className="mt-4 flex items-center gap-5 px-5" aria-label="Andamento della giornata">
            <AnelloGiorno voci={vociAnello} aree={mappaAree} dimensione={108} spessore={10}>
              {gc.pausa ? (
                <span className="px-4 text-[15px] leading-tight font-semibold text-tenue">Giorno di pausa</span>
              ) : vista === 'domani' ? (
                <span>
                  <span className="titolo-display block text-[30px]">{vociAnello.length}</span>
                  <span className="block text-[12.5px] text-tenue">task</span>
                </span>
              ) : percentuale === null ? (
                <span className="px-4 text-[13px] leading-tight text-tenue">Niente in programma</span>
              ) : (
                <span className="titolo-display block text-[30px]">
                  {percentuale}
                  <span className="text-[18px] text-tenue">%</span>
                </span>
              )}
            </AnelloGiorno>
            <div className="min-w-0 flex-1 space-y-2">
              {vista === 'oggi' ? (
                <>
                  {!gc.pausa && vociAnello.length > 0 && (
                    <p className="text-[15px] leading-tight">
                      <span className="font-bold">
                        {fatti} di {vociAnello.length} {vociAnello.length === 1 ? 'fatto' : 'fatti'}
                      </span>
                      {aMeta > 0 && <span className="text-tenue"> · {aMeta} a metà</span>}
                    </p>
                  )}
                  <a href={qui('/statistiche')} className="flex items-center gap-1.5 rounded-xl active:opacity-70">
                    <Icona nome="fiamma" dimensione={19} className={serie.attuale > 0 ? 'text-[var(--corallo)]' : 'text-tenue'} />
                    <span className="text-[14.5px] leading-tight">
                      <span className="font-semibold">
                        {serie.attuale} {serie.attuale === 1 ? 'giorno' : 'giorni'} di fila
                      </span>
                      <span className="text-tenue">
                        {' · '}
                        {serie.record > serie.attuale ? `record ${serie.record}` : serie.attuale > 0 ? 'record' : 'si parte'}
                      </span>
                    </span>
                  </a>
                  {pausaOggi ? (
                    <>
                      <p className="text-[14px] leading-snug text-tenue">
                        {pausaOggi.motivo ? `${pausaOggi.motivo}, ` : ''}
                        {descriviPausa(pausaOggi, oggi)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void terminaPausa(repo, pausaOggi, oggi)}
                        className="-ml-1 flex min-h-11 items-center gap-2 rounded-full bg-inchiostro px-3.5 text-[14px] font-semibold text-fondo active:opacity-85"
                      >
                        <Icona nome="play" dimensione={16} />
                        Riparto oggi
                      </button>
                    </>
                  ) : (
                    !gc.pausa && (
                      <div className="-ml-1 flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={gc.minimo}
                          onClick={() =>
                            // Senza essenziali in programma il giorno minimo sarebbe vuoto: prima si sceglie cosa conta.
                            !gc.minimo && !principali.some((v) => v.task.essenziale)
                              ? setSceltaEssenziali(true)
                              : void attivaGiornoMinimo(repo, impostazioni, oggi, !gc.minimo)
                          }
                          className={`flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${
                            gc.minimo ? 'bg-inchiostro text-fondo' : 'bg-superficie text-inchiostro active:bg-premuto'
                          }`}
                        >
                          <Icona nome="foglia" dimensione={18} />
                          {gc.minimo ? 'Minimo attivo' : 'Giorno minimo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFermo(true)}
                          aria-label="Oggi mi fermo: segna una pausa"
                          className="flex min-h-11 items-center gap-1.5 rounded-full bg-superficie px-3.5 text-[14px] font-semibold active:bg-premuto"
                        >
                          <Icona nome="pausa" dimensione={18} />
                          Pausa
                        </button>
                      </div>
                    )
                  )}
                </>
              ) : (
                <>
                  <p className="text-[15px] leading-tight font-bold">
                    {vociAnello.length} task
                    {minutiDomani > 0 && <span className="font-normal text-tenue"> · circa {durata(minutiDomani)}</span>}
                  </p>
                  <p className="text-[14px] leading-snug text-tenue">Pianifica stasera, domattina devi solo cominciare.</p>
                  {haTemplate && (
                    <button type="button" onClick={() => setTemplate(true)} className="-ml-1 flex min-h-11 items-center gap-2 rounded-full bg-superficie px-3.5 text-[14px] font-semibold active:bg-premuto">
                      <Icona nome="modello" dimensione={18} />
                      Applica un template
                    </button>
                  )}
                </>
              )}
            </div>
          </section>

          <div className="mt-4 space-y-3 px-4">
            <Messaggi lista={inCima} onChiudi={chiudiMessaggio} onBackup={() => naviga('/altro/backup')} />
            {vista === 'oggi' && <CardFisicoOggi />}
            {vista === 'oggi' && impostazioni.mostraFrase && <FraseGiorno />}
          </div>

          {gc.minimo && vista === 'oggi' && (
            <p className="mx-5 mt-5 text-[14.5px] leading-snug text-tenue">
              Oggi contano solo gli essenziali, e per un contatore basta 1. Il resto è un di più.
            </p>
          )}

          <div className="mt-5 space-y-3 px-4">
            {gruppi.map(({ area, voci }) => (
              <GruppoArea
                key={area?.id ?? 'x'}
                area={area}
                voci={voci}
                chiuso={chiuse.includes(area?.id ?? 'x')}
                onToggle={() => toggleArea(area?.id ?? 'x')}
                render={(v) => (
                  <CardTask
                    key={v.task.id}
                    voce={v}
                    area={area}
                    sola={vista === 'domani'}
                    daRecuperare={daRecuperare.has(v.task.id) && !v.completato}
                    onIncrementa={() => void incrementa(v)}
                    onDecrementa={() => void togliUltimo(repo, v.task, giorno)}
                    onToggle={() => void (v.completato ? annullaCheck(repo, v.task, giorno) : registra(repo, impostazioni, v.task, giorno, 1))}
                    onAzioni={() => setAzioni(v.task.id)}
                  />
                )}
              />
            ))}

            {gruppi.length === 0 && (
              <div className="rounded-[var(--radius-gruppo)] bg-superficie px-5 py-6 text-center">
                <p className="text-[16px] font-semibold">{vista === 'oggi' ? 'Niente in programma per oggi' : 'Domani è ancora libero'}</p>
                <p className="mt-1 text-[14.5px] text-tenue">{vista === 'oggi' ? 'Aggiungi qualcosa, o goditi la giornata.' : 'Aggiungi un task o applica un template di giornata.'}</p>
              </div>
            )}

            {facoltativiMinimo.length > 0 && (
              <GruppoArea
                area={undefined}
                titolo="Il resto, se ti va"
                voci={facoltativiMinimo}
                chiuso={!chiuse.includes('minimo-resto-aperto')}
                onToggle={() => toggleArea('minimo-resto-aperto')}
                render={(v) => (
                  <CardTask
                    key={v.task.id}
                    voce={v}
                    area={mappaAree.get(v.areaId)}
                    onIncrementa={() => void incrementa(v)}
                    onDecrementa={() => void togliUltimo(repo, v.task, giorno)}
                    onToggle={() => void (v.completato ? annullaCheck(repo, v.task, giorno) : registra(repo, impostazioni, v.task, giorno, 1))}
                    onAzioni={() => setAzioni(v.task.id)}
                  />
                )}
              />
            )}

            {settimana.length > 0 && (
              <QuestaSettimana
                voci={settimana}
                aree={mappaAree}
                sola={vista === 'domani'}
                onFatto={(v) => void (v.task.tipo === 'check' ? registra(repo, impostazioni, v.task, giorno, 1) : incrementa(v))}
                onAzioni={(v) => setAzioni(v.task.id)}
              />
            )}

            <button
              type="button"
              onClick={() => setRapido(true)}
              className="flex min-h-13 w-full items-center gap-3 rounded-[var(--radius-gruppo)] border border-dashed border-filo px-4 text-left text-[15.5px] font-semibold text-tenue active:bg-premuto"
            >
              <Icona nome="piu" dimensione={20} tratto={2.2} />
              {vista === 'oggi' ? 'Aggiungi un task' : 'Aggiungi un task per domani'}
            </button>
          </div>

          {inFondo.length > 0 && (
            <div className="mt-3 space-y-3 px-4">
              <Messaggi lista={inFondo} onChiudi={chiudiMessaggio} onBackup={() => naviga('/altro/backup')} />
            </div>
          )}

          {vista === 'oggi' && (
            <div className="mt-3 px-4">
              <Riflessione key={oggi} giorno={oggi} diario={diarioOggi} />
            </div>
          )}
        </>
      )}

      <NuovoRapido
        aperto={rapido}
        onChiudi={() => setRapido(false)}
        giorno={giorno}
        onTemplate={haTemplate ? () => {
          setRapido(false);
          setTemplate(true);
        } : undefined}
        onAltreOpzioni={(b) => {
          setRapido(false);
          setEditor({ bozza: b });
        }}
      />
      <FoglioAzioni voce={voceAzioni} giorno={giorno} onChiudi={() => setAzioni(null)} onModifica={(id) => setEditor({ taskId: id })} />
      <EditorTask aperto={!!editor} onChiudi={() => setEditor(null)} task={dati.task.find((t) => t.id === editor?.taskId)} bozza={editor?.bozza} />
      <FoglioTemplate aperto={template} onChiudi={() => setTemplate(false)} giorno={giorno} />
      <Foglio aperto={fermo} onChiudi={() => setFermo(false)} titolo="Oggi mi fermo">
        {fermo && <EditorPausa rapida oggi={oggi} onChiudi={() => setFermo(false)} />}
      </Foglio>
      <SceltaEssenziali aperto={sceltaEssenziali} voci={principali} aree={mappaAree} onChiudi={() => setSceltaEssenziali(false)} />
    </div>
  );
}

/** Giorno minimo senza essenziali: prima si sceglie cosa conta davvero oggi. */
function SceltaEssenziali({ aperto, voci, aree, onChiudi }: { aperto: boolean; voci: Voce[]; aree: Map<string, Area>; onChiudi: () => void }) {
  const repo = useRepo();
  const { impostazioni, oggi } = useDati();
  const [scelti, setScelti] = useState<string[]>([]);
  const [eraAperto, setEraAperto] = useState(aperto);
  if (eraAperto !== aperto) {
    // Ogni apertura riparte da zero.
    setEraAperto(aperto);
    if (aperto) setScelti([]);
  }
  const chiudi = onChiudi;
  const conferma = async () => {
    const adesso = adessoIso();
    const task = voci.filter((v) => scelti.includes(v.task.id)).map((v) => ({ ...v.task, essenziale: true, aggiornatoIl: adesso }));
    await repo.salvaTasks(task);
    await attivaGiornoMinimo(repo, impostazioni, oggi, true);
    chiudi();
  };
  return (
    <Foglio
      aperto={aperto}
      onChiudi={chiudi}
      titolo="Scegli i tuoi essenziali"
      azioni={
        <Pulsante pieno icona="foglia" disabled={scelti.length === 0} onClick={() => void conferma()}>
          Attiva il giorno minimo
        </Pulsante>
      }
    >
      <p className="text-[15px] leading-snug text-tenue">
        Nel giorno minimo contano solo gli essenziali. Scegli le cose che non vuoi mai saltare, anche nei giorni pesanti: due o tre bastano. Restano essenziali anche nei prossimi giorni.
      </p>
      {voci.length === 0 ? (
        <p className="mt-4 text-[15px]">Oggi non hai niente in programma: aggiungi un task e segnalo come essenziale.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {voci.map((v) => {
            const a = aree.get(v.areaId);
            const on = scelti.includes(v.task.id);
            return (
              <li key={v.task.id} style={stileArea(a)}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setScelti(on ? scelti.filter((x) => x !== v.task.id) : [...scelti, v.task.id])}
                  className={`flex min-h-13 w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-2 text-left transition-colors ${on ? 'border-[var(--a)] bg-[var(--a-v)]' : 'border-filo bg-fondo'}`}
                >
                  <span className="text-[18px]" aria-hidden="true">{a?.emoji}</span>
                  <span className="min-w-0 flex-1 text-[15.5px] leading-snug font-medium break-words">{v.task.titolo}</span>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-[var(--a)] bg-[var(--a)] text-[var(--su-pieno)]' : 'border-filo'}`} aria-hidden="true">
                    {on && <Icona nome="spunta" dimensione={14} tratto={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Foglio>
  );
}

function raggruppa(voci: Voce[], aree: Area[]): Array<{ area?: Area; voci: Voce[] }> {
  const ordine = new Map(aree.map((a, i) => [a.id, i]));
  const gruppi = new Map<string, Voce[]>();
  for (const v of voci) {
    const arr = gruppi.get(v.areaId) ?? [];
    arr.push(v);
    gruppi.set(v.areaId, arr);
  }
  return [...gruppi.entries()]
    .sort(([a], [b]) => (ordine.get(a) ?? 99) - (ordine.get(b) ?? 99))
    .map(([id, vs]) => ({ area: aree.find((a) => a.id === id), voci: vs }));
}

function GruppoArea({
  area,
  titolo,
  voci,
  chiuso,
  onToggle,
  render,
}: {
  area?: Area;
  titolo?: string;
  voci: Voce[];
  chiuso: boolean;
  onToggle: () => void;
  render: (v: Voce) => React.ReactNode;
}) {
  const contate = voci.filter((v) => v.conta || (v.modo === 'richiesto' && !v.saltato));
  const fatte = contate.filter((v) => v.completato).length;
  const tutto = contate.length > 0 && fatte === contate.length;
  const nome = titolo ?? area?.nome ?? 'Senza area';
  return (
    <section style={stileArea(area)} className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
      <h2>
        <button type="button" onClick={onToggle} aria-expanded={!chiuso} className="flex min-h-13 w-full items-center gap-2.5 px-4 pt-3 pb-2 text-left">
          {area && (
            <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--a-v)] text-[17px]" aria-hidden="true">
              {area.emoji}
            </span>
          )}
          <span className="flex-1 text-[16px] font-bold tracking-tight">{nome}</span>
          {contate.length > 0 && (
            <span className={`text-[14px] font-semibold ${tutto ? 'text-[var(--a-t)]' : 'text-tenue'}`}>
              {tutto ? 'Fatto' : `${fatte}/${contate.length}`}
            </span>
          )}
          <Icona nome="giu" dimensione={18} className={`text-tenue transition-transform duration-200 ${chiuso ? '-rotate-90' : ''}`} />
        </button>
      </h2>
      {!chiuso && <div className="divide-y divide-filo/70 pb-1">{voci.map(render)}</div>}
    </section>
  );
}

function QuestaSettimana({
  voci,
  aree,
  sola,
  onFatto,
  onAzioni,
}: {
  voci: Voce[];
  aree: Map<string, Area>;
  sola: boolean;
  onFatto: (v: Voce) => void;
  onAzioni: (v: Voce) => void;
}) {
  return (
    <section className="rounded-[var(--radius-gruppo)] bg-superficie px-4 pt-3 pb-2">
      <h2 className="text-[16px] font-bold tracking-tight">Questa settimana</h2>
      <p className="text-[13.5px] text-tenue">Scegli tu quando: entrano in lista quando i giorni stringono.</p>
      <ul className="mt-2 divide-y divide-filo/70">
        {voci.map((v) => {
          const a = aree.get(v.areaId);
          const s = v.settimana!;
          return (
            <li key={v.task.id} style={stileArea(a)} className="flex min-h-14 items-center gap-3 py-1.5">
              <span className="text-[18px]" aria-hidden="true">
                {a?.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] font-medium">{v.task.titolo}</span>
                <span className="flex items-center gap-1.5" aria-label={`${s.fatte} su ${s.quota} questa settimana`}>
                  {Array.from({ length: s.quota }, (_, i) => (
                    <span key={i} className={`h-1.5 w-5 rounded-full ${i < s.fatte ? 'bg-[var(--a)]' : 'bg-superficie-2'}`} />
                  ))}
                  <span className="ml-1 text-[13px] text-tenue">
                    {s.raggiunta ? 'fatto per questa settimana' : `${s.fatte}/${s.quota}`}
                  </span>
                </span>
              </span>
              {!sola && !s.raggiunta && (
                <button
                  type="button"
                  onClick={() => onFatto(v)}
                  aria-label={`Segna ${v.task.titolo} fatto oggi`}
                  className="grid size-11 place-items-center rounded-full bg-[var(--a-v)] text-[var(--a-t)] active:scale-90"
                >
                  <Icona nome={v.task.tipo === 'check' ? 'spunta' : 'piu'} dimensione={20} tratto={2.4} />
                </button>
              )}
              <button type="button" onClick={() => onAzioni(v)} aria-label={`Altre azioni per ${v.task.titolo}`} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
                <Icona nome="puntini" dimensione={20} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Messaggi({ lista, onChiudi, onBackup }: { lista: Messaggio[]; onChiudi: (m: Messaggio) => void; onBackup: () => void }) {
  return (
    <AnimatePresence initial={false}>
      {lista.map((msg) => (
        <m.div key={msg.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
          {msg.tipo === 'riepilogo-mese' || msg.tipo === 'riepilogo-anno' ? (
            <CardRiepilogo idMese={msg.id} onChiudi={() => onChiudi(msg)} />
          ) : (
            <Banner msg={msg} onChiudi={() => onChiudi(msg)} onAzione={msg.tipo === 'backup' ? onBackup : undefined} />
          )}
        </m.div>
      ))}
    </AnimatePresence>
  );
}

function Banner({ msg, onChiudi, onAzione }: { msg: Messaggio; onChiudi: () => void; onAzione?: () => void }) {
  const tono: Record<string, string> = {
    'mai-due-volte': 'var(--ambra)',
    'giornata-storta': 'var(--cielo)',
    rientro: 'var(--salvia)',
    backup: 'var(--ardesia)',
    mattina: 'var(--ambra)',
    sera: 'var(--viola)',
  };
  return (
    <div className="relative flex gap-3 rounded-[var(--radius-gruppo)] bg-superficie py-3.5 pr-2 pl-4" role="note">
      <span className="mt-1 w-1 shrink-0 self-stretch rounded-full" style={{ background: tono[msg.tipo] ?? 'var(--filo)' }} aria-hidden="true" />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-[15.5px] leading-snug font-semibold">{msg.titolo}</p>
        <p className="mt-1 text-[14.5px] leading-snug text-tenue">{msg.testo}</p>
        {onAzione && (
          <button type="button" onClick={onAzione} className="mt-2 min-h-11 rounded-xl bg-superficie-2 px-4 text-[14.5px] font-semibold active:bg-filo">
            Fai il backup
          </button>
        )}
      </div>
      {msg.chiudibile && (
        <button type="button" onClick={onChiudi} aria-label="Chiudi il messaggio" className="grid size-11 shrink-0 place-items-center rounded-full text-tenue active:bg-premuto">
          <Icona nome="chiudi" dimensione={18} />
        </button>
      )}
    </div>
  );
}
