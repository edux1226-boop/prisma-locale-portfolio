import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useMemo, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import { aggiungiGiorni, formatoOra, giornoADate, giornoSettimana, inizioMese, type GiornoKey } from '../../domain/giorno';
import { etichettaConfronto, etichettaPeriodo, inCorso, periodoDi, puoSpostare, sposta, type SceltaPeriodo, type TipoPeriodo } from '../../domain/periodi';
import { mesePrecedente, riepilogoAnno, riepilogoMese } from '../../domain/riepilogo';
import { serieArea, serieGlobale, serieTask, type Serie } from '../../domain/serie';
import {
  granularitaPer,
  heatmapAnno,
  MIN_GIORNI_CORRELAZIONE,
  mediaMobile,
  periodoPrecedenteComparabile,
  statistichePerTask,
  statistichePeriodo,
  trend,
  variazione,
  type Correlazione,
  type Filtro,
  type StatPeriodo,
} from '../../domain/statistiche';
import { durataStimata, sintesiPeriodo } from '../../domain/sintesi';
import { conArticolo, ilPerc } from '../../domain/testo';
import type { Area, Task } from '../../domain/tipi';
import { CampoData, Chip, Intestazione, Pulsante, PulsanteIcona, Segmentato, Vuoto } from '../../ui/base';
import { pieno, stileArea } from '../../ui/colori';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { Scheda } from './CardRiepilogo';
import { Barra, GraficoAndamento, GraficoColonne, MappaAnno, TabellaDati, type CellaMappa, type PuntoAndamento } from './grafici';

const CHIAVE = 'passo:statistiche';
const NOMI_GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
const numero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });

export function durata(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${r}`;
}

const d = (g: GiornoKey, f: string) => format(giornoADate(g), f, { locale: it });

/** "dal 3 dic", ma "dall'8 dic". */
function dalGiorno(g: GiornoKey): string {
  const giorno = Number(g.slice(8));
  return `${giorno === 8 || giorno === 11 ? "dall'" : 'dal '}${d(g, 'd MMM')}`;
}

/** "al 3 dic", ma "all'8 dic" e "all'11 dic". */
function alGiorno(g: GiornoKey): string {
  const giorno = Number(g.slice(8));
  return `${giorno === 8 || giorno === 11 ? "all'" : 'al '}${d(g, 'd MMM yyyy')}`;
}

const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const MINUTI = /^(min|minuti|minuto)$/i;

interface Stato {
  scelta: SceltaPeriodo;
  filtro: Filtro;
}

function statoIniziale(oggi: GiornoKey, search: string, task: Task[]): Stato {
  const q = new URLSearchParams(search);
  const taskId = q.get('task');
  const t = taskId ? task.find((x) => x.id === taskId) : undefined;
  let salvato: Partial<Stato> = {};
  try {
    salvato = JSON.parse(sessionStorage.getItem(CHIAVE) ?? '{}') as Partial<Stato>;
  } catch {
    /* niente */
  }
  const scelta = salvato.scelta ?? { tipo: 'mese', riferimento: oggi };
  if (t) return { scelta: { tipo: 'sempre', riferimento: oggi }, filtro: { areaId: t.areaId, taskId: t.id } };
  return { scelta, filtro: salvato.filtro ?? {} };
}

export default function Statistiche() {
  const search = useSearch();
  // Un link "?task=…" (dalla ricerca) riparte con quel filtro.
  return <Pagina key={search} search={search} />;
}

function Pagina({ search }: { search: string }) {
  const dati = useDati();
  const { indice, oggi, aree, task, impostazioni } = dati;
  const [, naviga] = useLocation();
  const [stato, setStatoGrezzo] = useState<Stato>(() => statoIniziale(oggi, search, task));
  const [personalizzato, setPersonalizzato] = useState(false);
  const [riepilogo, setRiepilogo] = useState<'mese' | 'anno' | null>(null);
  const setStato = (s: Stato) => {
    setStatoGrezzo(s);
    sessionStorage.setItem(CHIAVE, JSON.stringify(s));
  };
  const { scelta, filtro } = stato;
  const primo = impostazioni.primoGiornoSettimana;
  const periodo = periodoDi(scelta, oggi, indice.primoGiorno, primo);
  const confronto = scelta.tipo === 'sempre' ? null : periodoPrecedenteComparabile(periodo, oggi);

  const stat = useMemo(() => statistichePeriodo(indice, periodo, filtro, oggi), [indice, periodo.da, periodo.a, filtro, oggi]); // eslint-disable-line react-hooks/exhaustive-deps
  const prec = useMemo(() => (confronto ? statistichePeriodo(indice, confronto, filtro, oggi) : null), [indice, confronto?.da, confronto?.a, filtro, oggi]); // eslint-disable-line react-hooks/exhaustive-deps
  const perTask = useMemo(() => (filtro.areaId && !filtro.taskId ? statistichePerTask(indice, periodo, filtro, oggi) : []), [indice, periodo.da, periodo.a, filtro, oggi]); // eslint-disable-line react-hooks/exhaustive-deps
  const serie = useMemo<Serie>(
    () => (filtro.taskId ? serieTask(indice, filtro.taskId, oggi) : filtro.areaId ? serieArea(indice, filtro.areaId, oggi) : serieGlobale(indice, oggi)),
    [indice, filtro, oggi],
  );

  const areaSel = aree.find((a) => a.id === filtro.areaId);
  const taskSel = task.find((t) => t.id === filtro.taskId);
  const mappaAree = useMemo(() => new Map(aree.map((a) => [a.id, a])), [aree]);

  if (!indice.primoGiorno) {
    return (
      <div>
        <Intestazione titolo="Statistiche" />
        <Vuoto
          icona="📈"
          titolo="Qui vedrai i tuoi progressi"
          testo="Le statistiche si riempiono man mano che segni quello che fai. Dopo una settimana cominciano a raccontare qualcosa."
          azione={
            <Pulsante variante="secondario" onClick={() => naviga('/altro/impostazioni')}>
              Prova con i dati demo
            </Pulsante>
          }
        />
      </div>
    );
  }

  // Senza dati nel periodo prima non c'è niente da confrontare: meglio tacere che dire "0".
  const nomeConfronto = confronto && prec && prec.giorniConDati > 0 ? etichettaConfronto(scelta, confronto, oggi) : null;
  const sintesi = filtro.taskId ? null : sintesiPeriodo(etichettaPeriodo(scelta, periodo, oggi), stat, prec, nomeConfronto, mappaAree);
  // Nei primi giorni del mese il riepilogo del mese appena chiuso sta in cima.
  const riepilogoInCima = Number(oggi.slice(8)) <= 7;
  const tipoBreve: Array<{ valore: TipoPeriodo; testo: string }> = [
    { valore: 'settimana', testo: 'Sett.' },
    { valore: 'mese', testo: 'Mese' },
    { valore: 'anno', testo: 'Anno' },
    { valore: 'sempre', testo: 'Sempre' },
  ];

  return (
    <div className="pb-6">
      <Intestazione titolo="Statistiche" />

      {/* Filtri: una riga sola sopra tutto quello che filtrano. */}
      <div className="space-y-3 px-4">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Segmentato
              etichetta="Periodo"
              piccolo
              valore={scelta.tipo === 'personalizzato' ? ('' as TipoPeriodo) : scelta.tipo}
              onCambia={(tipo) => setStato({ ...stato, scelta: { tipo, riferimento: oggi } })}
              opzioni={tipoBreve}
            />
          </div>
          <PulsanteIcona
            icona="calendarioPiu"
            etichetta="Scegli date precise"
            onClick={() => setPersonalizzato(true)}
            className={scelta.tipo === 'personalizzato' ? 'bg-inchiostro text-fondo' : 'bg-superficie'}
          />
        </div>
        <div className="flex items-center">
          <PulsanteIcona
            icona="sinistra"
            etichetta="Periodo precedente"
            onClick={() => setStato({ ...stato, scelta: sposta(scelta, -1) })}
            disabled={!puoSpostare(scelta, -1, oggi, indice.primoGiorno, primo)}
            className="disabled:invisible"
          />
          <p className="flex-1 text-center text-[17px] font-bold tracking-tight" aria-live="polite">
            {etichettaPeriodo(scelta, periodo, oggi)}
          </p>
          <PulsanteIcona
            icona="destra"
            etichetta="Periodo successivo"
            onClick={() => setStato({ ...stato, scelta: sposta(scelta, 1) })}
            disabled={!puoSpostare(scelta, 1, oggi, indice.primoGiorno, primo)}
            className="disabled:invisible"
          />
        </div>
        <div className="scorri-nascosto -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5" role="group" aria-label="Area">
          <Chip attivo={!filtro.areaId} onClick={() => setStato({ ...stato, filtro: {} })}>
            Tutte le aree
          </Chip>
          {aree
            .filter((a) => !a.archiviata || stat.perArea.some((x) => x.areaId === a.id))
            .map((a) => (
              <Chip key={a.id} attivo={filtro.areaId === a.id} stile={stileArea(a)} onClick={() => setStato({ ...stato, filtro: { areaId: a.id } })}>
                <span aria-hidden="true">{a.emoji}</span> {a.nome}
              </Chip>
            ))}
        </div>
        {areaSel && (
          <select
            className="campo py-2.5"
            aria-label="Task"
            value={filtro.taskId ?? ''}
            onChange={(e) => setStato({ ...stato, filtro: { areaId: areaSel.id, taskId: e.target.value || undefined } })}
          >
            <option value="">Tutti i task di {areaSel.nome}</option>
            {task
              .filter((t) => t.areaId === areaSel.id)
              .sort((a, b) => Number(a.archiviato) - Number(b.archiviato) || a.ordine - b.ordine)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titolo}
                  {t.archiviato ? ' (archiviato)' : ''}
                  {t.demo ? ' · demo' : ''}
                </option>
              ))}
          </select>
        )}
      </div>

      <div className="mt-4 space-y-3 px-4">
        {riepilogoInCima && <Riepiloghi onApri={setRiepilogo} />}
        {sintesi && <p className="px-1 text-[17px] leading-snug font-semibold text-pretty">{sintesi}</p>}
        <Numeri stat={stat} prec={prec} nomeConfronto={nomeConfronto} serie={serie} periodo={periodo} oggi={oggi} taskSel={taskSel} />

        {stat.giorniConDati === 0 ? (
          <p className="rounded-[var(--radius-gruppo)] bg-superficie px-5 py-6 text-center text-[15px] text-tenue">Niente in programma in questo periodo{taskSel ? ' per questo task' : ''}.</p>
        ) : (
          <>
            {!filtro.areaId && stat.perArea.length > 0 && <Aree stat={stat} aree={mappaAree} />}
            {perTask.length > 0 && (
              <Sezione titolo={`I task di ${areaSel?.nome ?? ''}`}>
                <ul className="space-y-3">
                  {perTask.map((s) => {
                    const t = task.find((x) => x.id === s.taskId);
                    if (!t) return null;
                    return (
                      <li key={s.taskId}>
                        <button
                          type="button"
                          onClick={() => setStato({ ...stato, filtro: { areaId: t.areaId, taskId: t.id } })}
                          className="w-full text-left"
                        >
                          <span className="mb-1 flex items-baseline gap-2">
                            <span className="min-w-0 flex-1 truncate text-[15.5px] font-medium">{t.titolo}</span>
                            <span className="text-[14px] font-semibold tabular-nums">{s.percentuale === null ? '–' : `${Math.round(s.percentuale)}%`}</span>
                          </span>
                          <Barra frazione={(s.percentuale ?? 0) / 100} colore={pieno(areaSel?.colore ?? 'ardesia')} etichetta={`${t.titolo}: ${Math.round(s.percentuale ?? 0)}%`} />
                          <span className="mt-1 block text-[13px] text-tenue">
                            fatto {s.completati} {s.completati === 1 ? 'giorno' : 'giorni'}
                            {s.saltati > 0 ? ` · saltato ${s.saltati}` : ''}
                            {t.tipo === 'contatore' && s.quantita > 0 ? ` · ${numero.format(s.quantita)} ${t.unita ?? ''}` : ''}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Sezione>
            )}
            <Andamento stat={stat} />
            {stat.contatori.length > 0 && <Contatori stat={stat} aree={mappaAree} />}
            <Ritmo stat={stat} />
            <UmoreEnergia umore={stat.umore} energia={stat.energia} giorni={stat.giorniConDati} />
          </>
        )}

        {/* In settimana e mese la mappa ripeterebbe il calendario dello Storico. */}
        {(scelta.tipo === 'anno' || scelta.tipo === 'sempre') && <Anno filtro={filtro} />}

        {!riepilogoInCima && <Riepiloghi onApri={setRiepilogo} />}
      </div>

      <Foglio aperto={personalizzato} onChiudi={() => setPersonalizzato(false)} titolo="Scegli il periodo">
        {personalizzato && (
          <ScegliDate
            iniziale={periodo}
            minimo={indice.primoGiorno}
            oggi={oggi}
            onScegli={(da, a) => {
              setStato({ ...stato, scelta: { tipo: 'personalizzato', riferimento: oggi, da, a } });
              setPersonalizzato(false);
            }}
          />
        )}
      </Foglio>
      <FoglioRiepilogo quale={riepilogo} onChiudi={() => setRiepilogo(null)} />
    </div>
  );
}

function Sezione({ titolo, sotto, children, destra }: { titolo: string; sotto?: React.ReactNode; children: React.ReactNode; destra?: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
      <div className="mb-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold tracking-tight">{titolo}</h2>
          {sotto && <p className="mt-0.5 text-[14px] leading-snug text-tenue">{sotto}</p>}
        </div>
        {destra}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Delta({ attuale, precedente, nome, punti }: { attuale: number | null; precedente: number | null; nome: string | null; punti?: boolean }) {
  if (!nome) return null;
  const v = variazione(attuale, precedente);
  if (v.delta === null) return <span className="text-[12.5px] text-tenue">nessun confronto con {nome}</span>;
  const valore = punti ? Math.round(v.delta) : v.relativa === null ? null : Math.round(v.relativa);
  if (valore === null) return <span className="text-[12.5px] text-tenue">{nome}: 0</span>;
  if (valore === 0) return <span className="text-[12.5px] text-tenue">come {nome}</span>;
  const su = valore > 0;
  return (
    <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold">
      <span aria-hidden="true">{su ? '↑' : '↓'}</span>
      <span>
        {Math.abs(valore)}
        {punti ? (Math.abs(valore) === 1 ? ' punto' : ' punti') : '%'}
      </span>
      <span className="font-normal text-tenue">vs {nome}</span>
      <span className="sr-only">{su ? 'in aumento' : 'in calo'}</span>
    </span>
  );
}

function Tessera({ valore, etichetta, sotto }: { valore: React.ReactNode; etichetta: string; sotto?: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-gruppo)] bg-superficie px-4 py-3.5">
      <dt className="text-[13.5px] text-tenue">{etichetta}</dt>
      <dd className="mt-0.5 text-[28px] leading-tight font-bold tracking-tight">{valore}</dd>
      {sotto && <dd className="mt-0.5 leading-tight">{sotto}</dd>}
    </div>
  );
}

function Numeri({
  stat,
  prec,
  nomeConfronto,
  serie,
  periodo,
  oggi,
  taskSel,
}: {
  stat: StatPeriodo;
  prec: StatPeriodo | null;
  nomeConfronto: string | null;
  serie: Serie;
  periodo: { da: GiornoKey; a: GiornoKey };
  oggi: GiornoKey;
  taskSel?: Task;
}) {
  // Su quanti giorni c'era davvero qualcosa da fare: un task dal lunedì al venerdì non ha weekend da recuperare.
  const giorniInProgramma = stat.giorni.filter((g) => !g.pausa && (g.contati > 0 || g.saltati > 0)).length;
  const contatore = taskSel?.tipo === 'contatore' ? stat.contatori.find((c) => c.taskId === taskSel.id) : undefined;
  const contatorePrec = taskSel && prec ? prec.contatori.find((c) => c.taskId === taskSel.id) : undefined;
  const unitaSerie = serie.unita === 'settimane' ? (serie.attuale === 1 ? 'settimana' : 'settimane') : serie.attuale === 1 ? 'giorno' : 'giorni';
  return (
    <>
      <dl className="grid grid-cols-2 gap-2">
        <Tessera
          etichetta="Media del periodo"
          valore={stat.percentualeMedia === null ? '–' : `${Math.round(stat.percentualeMedia)}%`}
          sotto={<Delta attuale={stat.percentualeMedia} precedente={prec?.percentualeMedia ?? null} nome={nomeConfronto} punti />}
        />
        {contatore ? (
          <Tessera
            etichetta={MINUTI.test(contatore.unita) ? 'Tempo totale' : `Totale ${contatore.unita}`.trim()}
            valore={MINUTI.test(contatore.unita) ? durata(contatore.totale) : numero.format(contatore.totale)}
            sotto={<Delta attuale={contatore.totale} precedente={contatorePrec?.totale ?? (prec ? 0 : null)} nome={nomeConfronto} />}
          />
        ) : (
          <Tessera etichetta="Task fatti" valore={stat.completati} sotto={<Delta attuale={stat.completati} precedente={prec?.completati ?? null} nome={nomeConfronto} />} />
        )}
        <Tessera
          etichetta="Giorni attivi"
          valore={
            <>
              {stat.giorniAttivi}
              <span className="text-[16px] font-semibold text-tenue"> su {giorniInProgramma}</span>
            </>
          }
          sotto={<span className="text-[12.5px] text-tenue">in programma{stat.giorniPausa > 0 ? ` · ${stat.giorniPausa} di pausa` : ''}</span>}
        />
        <Tessera
          etichetta={taskSel ? 'Serie del task' : 'Serie attuale'}
          valore={
            <span className="inline-flex items-center gap-1.5">
              <Icona nome="fiamma" dimensione={22} className={serie.attuale > 0 ? 'text-[var(--corallo)]' : 'text-tenue'} />
              {serie.attuale}
              <span className="text-[16px] font-semibold text-tenue">{unitaSerie}</span>
            </span>
          }
          sotto={
            <span className="text-[12.5px] text-tenue">
              {serie.attuale > 0 && serie.attuale >= serie.record ? 'è il tuo record' : `record ${serie.record}${serie.recordFine && serie.record > 0 ? `, arrivato ${alGiorno(serie.recordFine)}` : ''}`}
            </span>
          }
        />
      </dl>
      <p className="px-1 text-[13px] leading-snug text-tenue">
        {inCorso(periodo, oggi) && nomeConfronto ? `Il confronto con ${nomeConfronto} usa solo lo stesso numero di giorni. ` : ''}
        {stat.saltati > 0 ? `${stat.saltati} ${stat.saltati === 1 ? 'task saltato' : 'task saltati'}, che non pesano sulla media. ` : ''}
        {stat.giorniMinimi > 0 ? `${stat.giorniMinimi} ${stat.giorniMinimi === 1 ? 'giorno minimo' : 'giorni minimi'}.` : ''}
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Andamento({ stat }: { stat: StatPeriodo }) {
  const { impostazioni } = useDati();
  const p = stat.periodo!;
  const gran = granularitaPer(p);
  const punti = useMemo<PuntoAndamento[]>(() => {
    const t = trend(stat.giorni, gran, impostazioni.primoGiornoSettimana);
    const medie = gran === 'giorno' ? mediaMobile(t.map((x) => x.valore), 7) : [];
    return t.map((x, i) => ({
      etichetta: gran === 'giorno' ? d(x.da, 'EEEE d MMMM') : gran === 'settimana' ? `settimana ${dalGiorno(x.da)}` : d(x.da, 'MMMM yyyy'),
      breve: gran === 'mese' ? d(x.da, 'MMM') : d(x.da, 'd MMM'),
      valore: x.valore,
      media: gran === 'giorno' ? medie[i] : undefined,
      dettaglio: `${x.completati} ${x.completati === 1 ? 'task fatto' : 'task fatti'}`,
    }));
  }, [stat.giorni, gran, impostazioni.primoGiornoSettimana]);

  const validi = punti.filter((x) => x.valore !== null);
  const sotto =
    gran === 'giorno'
      ? 'Ogni colonna è un giorno; la linea è la media degli ultimi 7.'
      : gran === 'settimana'
        ? 'La media di ogni settimana.'
        : 'La media di ogni mese.';
  if (validi.length < 2) return null;
  return (
    <Sezione titolo="Andamento" sotto={sotto}>
      <GraficoAndamento punti={punti} colonne={gran === 'giorno'} descrizione={`Andamento della percentuale, ${sotto.toLowerCase()} Valori nella tabella sotto.`} />
      <TabellaDati
        titolo="Andamento"
        colonne={gran === 'giorno' ? ['Giorno', '%', 'Media 7 g'] : ['Periodo', '%', 'Fatti']}
        righe={punti.map((x) =>
          gran === 'giorno'
            ? [x.etichetta, x.valore === null ? '–' : `${Math.round(x.valore)}%`, x.media == null ? '–' : `${Math.round(x.media)}%`]
            : [x.etichetta, x.valore === null ? '–' : `${Math.round(x.valore)}%`, x.dettaglio?.split(' ')[0] ?? ''],
        )}
      />
    </Sezione>
  );
}

function Aree({ stat, aree }: { stat: StatPeriodo; aree: Map<string, Area> }) {
  const { indice, oggi } = useDati();
  const righe = [...stat.perArea].filter((a) => aree.has(a.areaId) && (a.contati > 0 || a.minuti > 0)).sort((a, b) => (aree.get(a.areaId)!.ordine ?? 0) - (aree.get(b.areaId)!.ordine ?? 0));
  const totale = righe.reduce((s, a) => s + a.minuti, 0);
  // I giorni sono già calcolati e in cache nell'indice: qui si scorrono soltanto.
  const serie = new Map(righe.map((a) => [a.areaId, serieArea(indice, a.areaId, oggi)]));
  if (righe.length === 0) return null;
  return (
    <Sezione titolo="Le tue aree" sotto="La barra di ogni area è quanto hai fatto di quello che avevi in programma.">
      <ul className="space-y-4">
        {righe.map((a) => {
          const area = aree.get(a.areaId)!;
          const s = serie.get(a.areaId);
          return (
            <li key={a.areaId} style={stileArea(area)}>
              <div className="mb-1.5 flex items-baseline gap-2">
                <span aria-hidden="true">{area.emoji}</span>
                <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">{area.nome}</span>
                <span className="text-[15px] font-bold tabular-nums">{a.percentuale === null ? '–' : `${Math.round(a.percentuale)}%`}</span>
              </div>
              <Barra frazione={(a.percentuale ?? 0) / 100} colore="var(--a)" etichetta={`${area.nome}: ${a.percentuale === null ? 'niente in programma' : `${Math.round(a.percentuale)}% fatto`}`} />
              <p className="mt-1.5 text-[13px] text-tenue">
                {a.completati} {a.completati === 1 ? 'volta' : 'volte'}
                {a.minuti > 0 ? ` · ${durataStimata(a.minuti)}` : ''}
                {s && s.record > 0 ? (s.attuale > 0 ? ` · serie ${s.attuale} ${s.attuale === 1 ? 'giorno' : 'giorni'}${s.record > s.attuale ? ` (record ${s.record})` : ''}` : ` · record ${s.record} di fila`) : ''}
              </p>
            </li>
          );
        })}
      </ul>
      {totale > 0 && (
        <div className="mt-5 border-t border-filo pt-4">
          <p className="mb-2 text-[14px] leading-snug text-tenue">
            Dove è andato il tempo: {durataStimata(totale)} in tutto, stimate dalle durate dei task.
          </p>
          <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label="Divisione del tempo tra le aree, dettagli nella tabella">
            {righe
              .filter((a) => a.minuti > 0)
              .map((a, i) => (
                <span key={a.areaId} style={{ width: `${(a.minuti / totale) * 100}%`, background: pieno(aree.get(a.areaId)!.colore), marginLeft: i ? 2 : 0 }} />
              ))}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tenue">
            {righe
              .filter((a) => a.minuti > 0)
              .map((a) => (
                <li key={a.areaId} className="flex items-center gap-1.5" style={stileArea(aree.get(a.areaId))}>
                  <span className="size-2.5 rounded-[3px] bg-[var(--a)]" aria-hidden="true" />
                  {aree.get(a.areaId)!.nome} {Math.round((a.minuti / totale) * 100)}%
                </li>
              ))}
          </ul>
        </div>
      )}
      <TabellaDati
        titolo="Aree"
        colonne={['Area', '% fatto', 'Volte', 'Tempo']}
        righe={righe.map((a) => [aree.get(a.areaId)!.nome, a.percentuale === null ? '–' : `${Math.round(a.percentuale)}%`, a.completati, a.minuti > 0 ? durataStimata(a.minuti) : '–'])}
      />
    </Sezione>
  );
}

function Contatori({ stat, aree }: { stat: StatPeriodo; aree: Map<string, Area> }) {
  return (
    <Sezione titolo="Totali">
      <ul className="grid grid-cols-2 gap-2">
        {stat.contatori.map((c) => {
          const a = aree.get(c.areaId);
          return (
            <li key={c.taskId} style={stileArea(a)} className="rounded-2xl bg-superficie-2/70 px-3 py-2.5">
              <p className="text-[24px] leading-tight font-bold tracking-tight">
                {MINUTI.test(c.unita) ? (
                  durata(c.totale)
                ) : (
                  <>
                    {numero.format(c.totale)} <span className="text-[14px] font-semibold text-tenue">{c.unita}</span>
                  </>
                )}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-tight text-tenue">
                <span className="size-2 shrink-0 rounded-full bg-[var(--a)]" aria-hidden="true" />
                <span className="truncate">{c.titolo}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </Sezione>
  );
}

function Ritmo({ stat }: { stat: StatPeriodo }) {
  const { impostazioni } = useDati();
  const primo = impostazioni.primoGiornoSettimana;
  // Giorni nell'ordine della settimana scelto.
  const ordine = Array.from({ length: 7 }, (_, i) => (((primo - 1 + i) % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7);
  const perGiorno = ordine.map((g) => stat.perGiornoSettimana.find((x) => x.giorno === g));
  const valori = perGiorno.map((x) => x?.media ?? null);
  const evid = new Set<number>();
  if (stat.migliore) evid.add(ordine.indexOf(stat.migliore.giorno));
  if (stat.peggiore && stat.peggiore.giorno !== stat.migliore?.giorno) evid.add(ordine.indexOf(stat.peggiore.giorno));
  const totOre = stat.perOra.reduce((s, x) => s + x, 0);
  // L'asse delle ore parte da quando finisce la tua giornata: l'una di notte sta alla fine, non all'inizio.
  const inizioOre = Math.floor(impostazioni.fineGiornataMin / 60) % 24;
  const ore = Array.from({ length: 24 }, (_, i) => (inizioOre + i) % 24);

  return (
    <Sezione
      titolo="Il tuo ritmo"
      sotto={
        stat.migliore && stat.peggiore && stat.migliore.giorno !== stat.peggiore.giorno
          ? `${maiuscola(conArticolo(NOMI_GIORNI[stat.migliore.giorno - 1]!))} è il tuo giorno migliore (${Math.round(stat.migliore.media ?? 0)}%), ${conArticolo(NOMI_GIORNI[stat.peggiore.giorno - 1]!)} il più difficile (${Math.round(stat.peggiore.media ?? 0)}%).`
          : 'Servono più giorni per dire qual è il tuo giorno migliore.'
      }
    >
      {stat.migliore && (
      <GraficoColonne
        valori={valori}
        etichette={ordine.map((g) => NOMI_GIORNI[g - 1]!.slice(0, 3))}
        evidenzia={evid}
        formato={(v) => `${Math.round(v)}%`}
        dettaglio={(i) => {
          const x = perGiorno[i];
          return x && x.media !== null ? `${NOMI_GIORNI[ordine[i]! - 1]}: ${Math.round(x.media)}% in media su ${x.giorni} ${x.giorni === 1 ? 'giorno' : 'giorni'}` : `${NOMI_GIORNI[ordine[i]! - 1]}: nessun dato`;
        }}
        descrizione="Percentuale media per giorno della settimana"
      />
      )}
      {stat.migliore && (
      <TabellaDati
        titolo="Media per giorno della settimana"
        colonne={['Giorno', 'Media', 'Giorni']}
        righe={perGiorno.map((x, i) => [NOMI_GIORNI[ordine[i]! - 1]!, x?.media == null ? '–' : `${Math.round(x.media)}%`, x?.giorni ?? 0])}
      />
      )}
      {totOre >= 10 && (
        <div className="mt-4 border-t border-filo pt-4">
          <p className="mb-2 text-[14px] leading-snug text-tenue">
            {stat.oraMigliore !== null
              ? `Fai di più tra le ${formatoOra(stat.oraMigliore * 60)} e le ${formatoOra(((stat.oraMigliore + 1) % 24) * 60)}.`
              : ''}{' '}
            Conta solo quello che segni sul momento.
          </p>
          <GraficoColonne
            valori={ore.map((h) => stat.perOra[h]!)}
            etichette={ore.map((h) => String(h).padStart(2, '0'))}
            mostraEtichetta={(i) => i % 6 === 0}
            evidenzia={new Set(stat.oraMigliore === null ? [] : [ore.indexOf(stat.oraMigliore)])}
            formato={(v) => `${v} volte`}
            dettaglio={(i) => {
              const h = ore[i]!;
              return `${formatoOra(h * 60)}–${formatoOra(((h + 1) % 24) * 60)}: ${stat.perOra[h]} ${stat.perOra[h] === 1 ? 'volta' : 'volte'}`;
            }}
            descrizione="Registrazioni per ora del giorno"
            altezza={100}
          />
          <TabellaDati titolo="Registrazioni per ora" colonne={['Ora', 'Volte']} righe={ore.map((h) => [`${formatoOra(h * 60)}`, stat.perOra[h]!])} />
        </div>
      )}
    </Sezione>
  );
}

function frase(c: Correlazione, nome: 'umore' | 'energia'): string {
  const alto = nome === 'umore' ? 'sei di buon umore' : "hai energia";
  const basso = nome === 'umore' ? 'sei giù' : 'sei a terra';
  if (c.mediaAlta !== null && c.mediaBassa !== null) {
    const diff = Math.round(c.mediaAlta - c.mediaBassa);
    if (Math.abs(diff) < 5) return `Che tu ${nome === 'umore' ? 'sia su o giù' : 'abbia energia o no'}, fai più o meno lo stesso: ${Math.round(c.mediaAlta)}% contro ${Math.round(c.mediaBassa)}%.`;
    return `Nei giorni in cui ${alto} completi in media ${ilPerc(c.mediaAlta)}, in quelli in cui ${basso} ${ilPerc(c.mediaBassa)}.`;
  }
  if (Math.abs(c.r) < 0.2) return `Per ora ${nome === 'umore' ? "l'umore" : "l'energia"} non sembra legato a quanto fai.`;
  return c.r > 0 ? `Quando ${nome === 'umore' ? "l'umore" : "l'energia"} sale, sale anche quello che fai.` : `Curioso: quando ${nome === 'umore' ? "l'umore" : "l'energia"} è più basso fai di più.`;
}

function UmoreEnergia({ umore, energia, giorni }: { umore: Correlazione | null; energia: Correlazione | null; giorni: number }) {
  if (!umore && !energia) {
    return (
      <Sezione titolo="Umore ed energia">
        <p className="text-[14.5px] leading-snug text-tenue">
          Con almeno {MIN_GIORNI_CORRELAZIONE} giorni di umore ed energia segnati la sera, qui trovi se e come cambiano quello che riesci a fare.
          {giorni > 0 ? ' In questo periodo sono ancora pochi: prova un periodo più lungo, o aspetta qualche sera.' : ''}
        </p>
      </Sezione>
    );
  }
  return (
    <Sezione titolo="Umore ed energia" sotto="Una tendenza, non una regola.">
      <div className="space-y-3 text-[15px] leading-snug">
        {umore && <p>{frase(umore, 'umore')}</p>}
        {energia && <p>{frase(energia, 'energia')}</p>}
      </div>
    </Sezione>
  );
}

/* ------------------------------------------------------------------ */

function Anno({ filtro }: { filtro: Filtro }) {
  const { indice, oggi, impostazioni } = useDati();
  const [, naviga] = useLocation();
  const annoOggi = Number(oggi.slice(0, 4));
  const annoPrimo = indice.primoGiorno ? Number(indice.primoGiorno.slice(0, 4)) : annoOggi;
  const [anno, setAnno] = useState(annoOggi);
  const [sel, setSel] = useState<string | null>(null);
  const primo = impostazioni.primoGiornoSettimana;

  const { colonne, mesi, celle } = useMemo(() => {
    const celle = heatmapAnno(indice, anno, filtro, oggi);
    const vuote = (giornoSettimana(`${anno}-01-01`) - primo + 7) % 7;
    const sequenza: Array<CellaMappa | null> = [...Array.from({ length: vuote }, () => null)];
    for (const c of celle) {
      const fuori = c.futuro || !indice.primoGiorno || c.giorno < indice.primoGiorno;
      const testo = `${d(c.giorno, 'EEEE d MMMM')}: ${fuori ? 'nessun dato' : c.percentuale === null ? (c.valore > 0 ? `${c.valore} fatti` : 'niente in programma') : `${c.valore} ${filtro.taskId ? '' : c.valore === 1 ? 'task fatto, ' : 'task fatti, '}${Math.round(c.percentuale)}%`}`;
      sequenza.push({ giorno: c.giorno, livello: fuori ? 0 : c.livello, fuori, testo });
    }
    const colonne: Array<Array<CellaMappa | null>> = [];
    for (let i = 0; i < sequenza.length; i += 7) colonne.push([...sequenza.slice(i, i + 7), ...Array.from({ length: Math.max(0, i + 7 - sequenza.length) }, () => null)]);
    const mesi: Array<{ colonna: number; nome: string }> = [];
    colonne.forEach((col, ci) => {
      const primoDelMese = col.find((c) => c && c.giorno.endsWith('-01'));
      if (primoDelMese) mesi.push({ colonna: ci, nome: d(primoDelMese.giorno, 'MMM') });
    });
    return { colonne, mesi, celle };
  }, [indice, anno, filtro, oggi, primo]);

  const attivi = celle.filter((c) => c.valore > 0 && !c.futuro).length;
  const cellaSel = sel ? colonne.flat().find((c) => c?.giorno === sel) : null;
  const giorniRiga = Array.from({ length: 7 }, (_, i) => NOMI_GIORNI[(primo - 1 + i) % 7]!.slice(0, 3));

  return (
    <Sezione
      titolo={`Il tuo ${anno}`}
      sotto={`${attivi} ${attivi === 1 ? 'giorno' : 'giorni'} con qualcosa di fatto. Più scuro, più cose fatte.`}
      destra={
        annoPrimo < annoOggi ? (
          <div className="-mt-1 -mr-2 flex">
            <PulsanteIcona icona="sinistra" etichetta="Anno precedente" onClick={() => setAnno(anno - 1)} disabled={anno <= annoPrimo} className="disabled:opacity-30" />
            <PulsanteIcona icona="destra" etichetta="Anno successivo" onClick={() => setAnno(anno + 1)} disabled={anno >= annoOggi} className="disabled:opacity-30" />
          </div>
        ) : undefined
      }
    >
      <MappaAnno colonne={colonne} mesi={mesi} giorniRiga={giorniRiga} selezionato={sel} onSeleziona={setSel} descrizione={`Mappa del ${anno}, un quadrato per giorno`} />
      <div className="mt-3 flex min-h-11 items-center gap-2 text-[13.5px]">
        {cellaSel ? (
          <>
            <span className="min-w-0 flex-1 leading-snug">{cellaSel.testo}</span>
            <button type="button" onClick={() => naviga(`/storico/${cellaSel.giorno}`)} className="min-h-11 shrink-0 rounded-xl bg-superficie-2 px-3 font-semibold active:bg-filo">
              Apri il giorno
            </button>
          </>
        ) : (
          <span className="flex flex-1 items-center gap-1.5 text-tenue" aria-hidden="true">
            Meno
            {[0, 1, 2, 3, 4].map((l) => (
              <span key={l} className="cella-giorno size-3.5 rounded-[4px]" data-livello={l} />
            ))}
            Più
            <span className="ml-auto">Tocca un giorno</span>
          </span>
        )}
      </div>
    </Sezione>
  );
}

function Riepiloghi({ onApri }: { onApri: (q: 'mese' | 'anno') => void }) {
  const { oggi, indice } = useDati();
  const mese = mesePrecedente(oggi);
  const haMese = !!indice.primoGiorno && indice.primoGiorno <= aggiungiGiorni(inizioMese(oggi), -1);
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => onApri('mese')}
        disabled={!haMese}
        className="flex min-h-14 items-center gap-2 rounded-[var(--radius-gruppo)] bg-superficie px-4 text-left text-[15px] font-semibold active:bg-premuto disabled:opacity-40"
      >
        <Icona nome="calendarioPiu" dimensione={19} className="shrink-0 text-tenue" />
        Riepilogo di {d(mese, 'MMMM')}
      </button>
      <button type="button" onClick={() => onApri('anno')} className="flex min-h-14 items-center gap-2 rounded-[var(--radius-gruppo)] bg-superficie px-4 text-left text-[15px] font-semibold active:bg-premuto">
        <Icona nome="stella" dimensione={19} className="shrink-0 text-tenue" />
        Il tuo {oggi.slice(0, 4)}
      </button>
    </div>
  );
}

function FoglioRiepilogo({ quale, onChiudi }: { quale: 'mese' | 'anno' | null; onChiudi: () => void }) {
  const { indice, oggi, aree } = useDati();
  const r = useMemo(() => {
    if (quale === 'mese') return riepilogoMese(indice, mesePrecedente(oggi), oggi, aree);
    if (quale === 'anno') return riepilogoAnno(indice, Number(oggi.slice(0, 4)), oggi, aree);
    return null;
  }, [quale, indice, oggi, aree]);
  return (
    <Foglio aperto={!!quale} onChiudi={onChiudi} titolo={quale === 'anno' ? "L'anno finora" : 'Il mese scorso'}>
      {r && (
        <div className="pb-2">
          <Scheda r={r} anno={quale === 'anno'} />
        </div>
      )}
    </Foglio>
  );
}

function ScegliDate({ iniziale, minimo, oggi, onScegli }: { iniziale: { da: GiornoKey; a: GiornoKey }; minimo: GiornoKey | null; oggi: GiornoKey; onScegli: (da: GiornoKey, a: GiornoKey) => void }) {
  const [da, setDa] = useState(iniziale.da);
  const [a, setA] = useState(iniziale.a > oggi ? oggi : iniziale.a);
  const rapidi: Array<[string, number]> = [
    ['Ultimi 7 giorni', 7],
    ['Ultimi 30 giorni', 30],
    ['Ultimi 90 giorni', 90],
  ];
  return (
    <div className="space-y-4 pb-2">
      <div className="-mx-5 divide-y divide-filo">
        {rapidi.map(([nome, n]) => (
          <button key={n} type="button" onClick={() => onScegli(aggiungiGiorni(oggi, -(n - 1)), oggi)} className="flex min-h-13 w-full items-center px-5 text-left text-[16px] font-medium active:bg-premuto">
            {nome}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Dal</span>
          <CampoData etichetta="Dal" valore={da} min={minimo ?? undefined} max={oggi} onCambia={setDa} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Al</span>
          <CampoData etichetta="Al" valore={a} min={da} max={oggi} onCambia={setA} />
        </label>
      </div>
      <Pulsante pieno onClick={() => onScegli(da, a)}>
        Mostra
      </Pulsante>
    </div>
  );
}
