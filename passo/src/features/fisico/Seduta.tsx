import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useOsserva, useRepo } from '../../data/RepoProvider';
import { infoEsercizio } from '../../domain/fisico/esercizi';
import { recordDellaSeduta, serieFatte, suggerisci, ultimaVolta, volume } from '../../domain/fisico/progressione';
import { bloccoDi, schemaPer } from '../../domain/fisico/scheda';
import type { Allenamento, EsercizioFatto, EsercizioScheda, Scheda, SchemaSerie, SerieFatta } from '../../domain/fisico/tipi';
import { giornoADate } from '../../domain/giorno';
import { adessoIso } from '../../domain/id';
import { calcolaGiorno } from '../../domain/piano';
import { Intestazione, Pulsante, PulsanteIcona } from '../../ui/base';
import { lanciaCoriandoli } from '../../ui/Coriandoli';
import { vibra } from '../../ui/feedback';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { useSchermoAcceso } from '../../ui/schermo';
import { preparaSuono, rintocco } from '../../ui/suono';
import { mostraToast } from '../../ui/toast';
import { chiudiSeduta } from './azioni';
import { formatoKg } from './dati';

const ora_ = () => Date.now();
const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

interface Recupero {
  fine: number;
  totale: number;
  avvisato: boolean;
}

export default function Seduta({ id }: { id: string }) {
  const repo = useRepo();
  const dati = useDati();
  const [, naviga] = useLocation();
  const letto = useOsserva(async (r) => ({ schede: await r.schede(), allenamenti: await r.allenamenti() }), []);
  const [bozza, setBozza] = useState<Allenamento | null>(null);
  const [recupero, setRecupero] = useState<Recupero | null>(null);
  const [adesso, setAdesso] = useState(() => ora_());
  const [conferma, setConferma] = useState(false);
  const [fine, setFine] = useState<Allenamento | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const rifBozza = useRef<Allenamento | null>(null);

  const dalDb = letto?.allenamenti.find((a) => a.id === id);
  if (dalDb && (!bozza || bozza.id !== dalDb.id)) setBozza(dalDb);
  const a = bozza?.id === id ? bozza : null;
  const scheda = a ? letto?.schede.find((s) => s.id === a.schedaId) : undefined;
  const inCorso = !!a && !a.finitoIl;
  useSchermoAcceso(inCorso);

  const rifRecupero = useRef(recupero);
  useEffect(() => {
    rifRecupero.current = recupero;
  });
  useEffect(() => {
    if (!inCorso) return;
    const t = window.setInterval(() => {
      const n = ora_();
      setAdesso(n);
      // Fine del recupero: un rintocco e una vibrazione, una volta sola.
      const r = rifRecupero.current;
      if (r && !r.avvisato && n >= r.fine) {
        rintocco([880, 1175]);
        vibra('avviso');
        setRecupero({ ...r, avvisato: true });
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [inCorso]);

  if (!letto) return <div className="min-h-dvh" />;
  if (!a || !scheda) {
    return (
      <div>
        <Intestazione titolo="Seduta" indietro={() => naviga('/fisico')} />
        <p className="px-5 text-[15px] text-tenue">Questa seduta non c'è più.</p>
      </div>
    );
  }

  const seduta = scheda.sedute.find((s) => s.id === a.sedutaId);
  const blocco = bloccoDi(scheda, a.settimana);
  const storico = letto.allenamenti;

  const salva = (nuovo: Allenamento) => {
    const n = { ...nuovo, aggiornatoIl: adessoIso() };
    rifBozza.current = n;
    setBozza(n);
    void repo.salvaAllenamento(n);
  };
  // Ogni modifica parte dall'ultimo stato salvato, anche con tocchi rapidissimi.
  const ultima = () => (rifBozza.current?.id === a.id ? rifBozza.current : a);
  const cambiaEsercizio = (idEs: string, fn: (e: EsercizioFatto) => EsercizioFatto) => {
    const base = ultima();
    salva({ ...base, esercizi: base.esercizi.map((e) => (e.id === idEs ? fn(e) : e)) });
  };

  const spunta = (es: EsercizioScheda | undefined, idEs: string, i: number) => {
    preparaSuono();
    const e = ultima().esercizi.find((x) => x.id === idEs)!;
    const fatta = !e.serie[i]!.fatta;
    cambiaEsercizio(idEs, (x) => ({ ...x, serie: x.serie.map((y, j) => (j === i ? { ...y, fatta } : y)) }));
    vibra('tocco');
    if (fatta && inCorso) {
      const totale = (es?.recuperoSec ?? 90) * 1000;
      setRecupero({ fine: ora_() + totale, totale, avvisato: false });
      setAdesso(ora_());
    }
  };

  const fatte = serieFatte(a);
  const totali = a.esercizi.reduce((t, e) => t + e.serie.length, 0);

  const chiudi = async () => {
    setConferma(false);
    const gc = calcolaGiorno(dati.indice, a.giorno);
    const giaFatto = !!gc.voci.find((v) => v.task.id === scheda.taskId)?.completato;
    const chiuso = await chiudiSeduta(repo, { allenamento: a, scheda, imp: dati.impostazioni, task: dati.task, giaFatto });
    setBozza(chiuso);
    setRecupero(null);
    vibra('successo');
    if (recordDellaSeduta(chiuso, storico).length) lanciaCoriandoli();
    setFine(chiuso);
  };

  const elimina = async () => {
    const copia = a;
    await repo.eliminaAllenamento(a.id);
    naviga('/fisico');
    mostraToast({ testo: 'Seduta eliminata', annulla: () => repo.salvaAllenamento(copia) });
  };

  const esMenu = a.esercizi.find((e) => e.id === menu);

  return (
    <div className="pb-6">
      <Intestazione
        titolo={seduta ? `Seduta ${seduta.sigla}` : 'Seduta'}
        sotto={`${seduta?.titolo ?? ''} · settimana ${a.settimana} · ${blocco.nome.toLowerCase()}`}
        indietro={() => naviga('/fisico')}
        destra={
          inCorso ? (
            <span className="mb-1 rounded-full bg-superficie px-3 py-1.5 text-[15px] font-semibold tabular-nums" aria-label="Tempo trascorso">
              {mmss(adesso - new Date(a.iniziatoIl).getTime())}
            </span>
          ) : (
            <span className="mb-1 text-[14px] text-tenue">{format(giornoADate(a.giorno), 'EEE d MMM', { locale: it })}</span>
          )
        }
      />

      {blocco.tipo === 'scarico' && inCorso && (
        <p className="mx-4 mb-3 rounded-2xl bg-superficie p-3.5 text-[14.5px] leading-snug">
          <b>Settimana di scarico.</b> Meno serie e pesi un po' più bassi: non è tempo perso, è quando il corpo cresce.
        </p>
      )}

      <div className="space-y-3 px-4">
        {a.esercizi.map((e) => {
          const es = seduta?.esercizi.find((x) => x.id === e.id);
          const schema = es ? schemaPer(es, blocco) : { serie: e.serie.length, ripMin: 8, ripMax: 12, rir: 2 };
          return (
            <CardEsercizio
              key={e.id}
              es={e}
              schema={schema}
              recuperoSec={es?.recuperoSec ?? 90}
              scarico={blocco.tipo === 'scarico'}
              storico={storico}
              idSeduta={a.id}
              onSerie={(i, s) =>
                cambiaEsercizio(e.id, (x) => {
                  const prima = x.serie[i]!;
                  return {
                    ...x,
                    serie: x.serie.map((y, j) => {
                      if (j === i) return s;
                      // Il peso scritto in una serie passa alle successive non ancora fatte (se erano vuote o uguali).
                      if (j > i && !y.fatta && s.kg !== prima.kg && (y.kg === null || y.kg === prima.kg)) return { ...y, kg: s.kg };
                      return y;
                    }),
                  };
                })
              }
              onSpunta={(i) => spunta(es, e.id, i)}
              onMenu={() => setMenu(e.id)}
            />
          );
        })}
      </div>

      <div className="mt-5 space-y-2 px-4">
        {inCorso ? (
          <Pulsante pieno icona="spunta" onClick={() => (fatte < totali ? setConferma(true) : void chiudi())}>
            Finisci la seduta
          </Pulsante>
        ) : (
          <p className="px-1 text-[14px] leading-snug text-tenue">
            Seduta chiusa: {fatte} serie · {formatoKg(Math.round(volume(a)))} kg. Puoi ancora correggere pesi e ripetizioni.
          </p>
        )}
        <Pulsante pieno variante="fantasma" icona="cestino" onClick={() => void elimina()}>
          {inCorso ? 'Annulla la seduta' : 'Elimina la seduta'}
        </Pulsante>
      </div>

      {recupero && inCorso && <div className="h-20" aria-hidden="true" />}
      {recupero && inCorso && <BarraRecupero recupero={recupero} adesso={adesso} onAggiungi={() => setRecupero({ ...recupero, fine: recupero.fine + 15000, totale: recupero.totale + 15000, avvisato: false })} onSalta={() => setRecupero(null)} />}

      <Foglio aperto={conferma} onChiudi={() => setConferma(false)} titolo="Finire qui?">
        <p className="text-[15.5px] leading-snug">
          Hai spuntato {fatte} serie su {totali}. Quelle non spuntate non contano e non cambiano i pesi della prossima volta.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Pulsante variante="secondario" onClick={() => setConferma(false)}>
            Continua
          </Pulsante>
          <Pulsante onClick={() => void chiudi()}>Finisci</Pulsante>
        </div>
      </Foglio>

      <Foglio aperto={!!fine} onChiudi={() => naviga('/fisico')} titolo="Seduta chiusa">
        {fine && <Riepilogo a={fine} storico={storico} onFatto={() => naviga('/fisico')} />}
      </Foglio>

      <Foglio aperto={!!esMenu} onChiudi={() => setMenu(null)} titolo={esMenu ? infoEsercizio(esMenu.chiave).nome : ''}>
        {esMenu && (
          <MenuEsercizio
            es={esMenu}
            scheda={scheda}
            onSostituisci={(chiave, sempre) => {
              const schemaEs = seduta?.esercizi.find((x) => x.id === esMenu.id);
              const schema = schemaEs ? schemaPer(schemaEs, blocco) : null;
              const sug = schema ? suggerisci({ chiave, schema, scarico: blocco.tipo === 'scarico', storico }) : null;
              cambiaEsercizio(esMenu.id, (x) => ({ ...x, chiave, serie: x.serie.map((s) => (s.fatta ? s : { ...s, kg: sug?.kg ?? null, rip: sug?.rip ?? s.rip })) }));
              if (sempre) {
                void repo.salvaScheda({
                  ...scheda,
                  aggiornatoIl: adessoIso(),
                  sedute: scheda.sedute.map((sd) => ({ ...sd, esercizi: sd.esercizi.map((x) => (x.id === esMenu.id ? { ...x, chiave } : x)) })),
                });
              }
              setMenu(null);
              mostraToast({ testo: sempre ? 'Sostituito anche nelle prossime sedute' : 'Sostituito solo oggi' });
            }}
            onAggiungiSerie={() => {
              cambiaEsercizio(esMenu.id, (x) => {
                const ultima = x.serie[x.serie.length - 1];
                return { ...x, serie: [...x.serie, { kg: ultima?.kg ?? null, rip: ultima?.rip ?? null, fatta: false }] };
              });
              setMenu(null);
            }}
            onTogliSerie={() => {
              cambiaEsercizio(esMenu.id, (x) => ({ ...x, serie: x.serie.slice(0, -1) }));
              setMenu(null);
            }}
            onProgressi={() => naviga(`/fisico/progressi/${encodeURIComponent(esMenu.chiave)}`)}
          />
        )}
      </Foglio>
    </div>
  );
}

function CardEsercizio({
  es,
  schema,
  recuperoSec,
  scarico,
  storico,
  idSeduta,
  onSerie,
  onSpunta,
  onMenu,
}: {
  es: EsercizioFatto;
  schema: SchemaSerie;
  recuperoSec: number;
  scarico: boolean;
  storico: Allenamento[];
  idSeduta: string;
  onSerie: (i: number, s: SerieFatta) => void;
  onSpunta: (i: number) => void;
  onMenu: () => void;
}) {
  const info = infoEsercizio(es.chiave);
  const [tecnica, setTecnica] = useState(false);
  const sug = suggerisci({ chiave: es.chiave, schema, scarico, storico, escludiId: idSeduta });
  const prec = ultimaVolta(es.chiave, storico, idSeduta);
  const tutte = es.serie.length > 0 && es.serie.every((s) => s.fatta);
  return (
    <section className={`rounded-[var(--radius-gruppo)] bg-superficie p-4 transition-opacity ${tutte ? 'opacity-75' : ''}`} aria-label={info.nome}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-[17px] leading-snug font-bold">
            {tutte && <Icona nome="spunta" dimensione={17} tratto={2.6} className="shrink-0" />}
            {info.nome}
          </h2>
          <p className="mt-0.5 text-[14px] text-tenue">
            {schema.serie} × {schema.ripMin}–{schema.ripMax} · {schema.rir === 0 ? 'fino al cedimento' : `${schema.rir} in tasca`} · recupero {mmss(recuperoSec * 1000)}
          </p>
        </div>
        <PulsanteIcona icona="info" etichetta={tecnica ? 'Nascondi la tecnica' : 'Mostra la tecnica'} aria-expanded={tecnica} onClick={() => setTecnica(!tecnica)} className="-mt-1.5" />
        <PulsanteIcona icona="puntini" etichetta={`Altre azioni per ${info.nome}`} onClick={onMenu} className="-mt-1.5 -mr-2" />
      </div>
      {tecnica && <p className="mt-2 rounded-xl bg-superficie-2 p-3 text-[14.5px] leading-snug">{info.tecnica}</p>}
      <p className="mt-2 text-[14px] leading-snug">{sug.motivo}</p>
      {prec && (
        <p className="mt-0.5 text-[13.5px] text-tenue">
          L'ultima volta: {(prec.serie[0]?.kg ?? 0) > 0 ? `${formatoKg(Math.max(...prec.serie.map((x) => x.kg ?? 0)))} kg × ` : ''}
          {prec.serie.map((x) => x.rip).join(', ')} · {format(giornoADate(prec.allenamento.giorno), 'd MMM', { locale: it })}
        </p>
      )}
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-[28px_1fr_1fr_48px] items-center gap-2 px-0.5 text-[12.5px] font-semibold text-tenue" aria-hidden="true">
          <span>#</span>
          <span>{info.corpoLibero ? 'Zavorra kg' : info.perManubrio ? 'kg per manubrio' : 'kg'}</span>
          <span>Ripetizioni</span>
          <span />
        </div>
        {es.serie.map((s, i) => (
          <div key={i} className={`grid grid-cols-[28px_1fr_1fr_48px] items-center gap-2 rounded-xl ${s.fatta ? 'bg-superficie-2' : ''}`}>
            <span className="text-center text-[15px] font-semibold text-tenue tabular-nums">{i + 1}</span>
            <CampoNumero valore={s.kg} decimali etichetta={`Serie ${i + 1}, chili`} onCambia={(kg) => onSerie(i, { ...s, kg })} />
            <CampoNumero valore={s.rip} etichetta={`Serie ${i + 1}, ripetizioni`} onCambia={(rip) => onSerie(i, { ...s, rip: rip === null ? null : Math.round(rip) })} />
            <button
              type="button"
              aria-pressed={s.fatta}
              aria-label={`Serie ${i + 1} fatta`}
              onClick={() => onSpunta(i)}
              disabled={!s.fatta && (s.rip === null || (s.kg === null && !info.corpoLibero))}
              className={`grid size-12 place-items-center rounded-xl transition-colors active:scale-95 disabled:opacity-35 ${s.fatta ? 'bg-inchiostro text-fondo' : 'bg-superficie-2 text-tenue'}`}
            >
              <Icona nome="spunta" dimensione={22} tratto={2.6} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Campo numerico che accetta la virgola e non perde quello che stai scrivendo. */
function CampoNumero({ valore, onCambia, etichetta, decimali }: { valore: number | null; onCambia: (v: number | null) => void; etichetta: string; decimali?: boolean }) {
  const formatta = (v: number | null) => (v === null ? '' : String(v).replace('.', ','));
  const [testo, setTesto] = useState(formatta(valore));
  const [visto, setVisto] = useState(valore);
  if (visto !== valore) {
    setVisto(valore);
    const attuale = Number(testo.replace(',', '.'));
    if (!(testo !== '' && attuale === valore)) setTesto(formatta(valore));
  }
  const rif = useRef<HTMLInputElement>(null);
  return (
    <input
      ref={rif}
      type="text"
      inputMode={decimali ? 'decimal' : 'numeric'}
      aria-label={etichetta}
      value={testo}
      onFocus={() => rif.current?.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '');
        setTesto(t);
        if (t === '') return onCambia(null);
        const n = Number(t.replace(',', '.'));
        if (Number.isFinite(n) && n >= 0 && n < 1000) {
          setVisto(n);
          onCambia(n);
        }
      }}
      className="campo h-12 w-full min-w-0 text-center text-[17px] font-semibold tabular-nums"
    />
  );
}

function BarraRecupero({ recupero, adesso, onAggiungi, onSalta }: { recupero: Recupero; adesso: number; onAggiungi: () => void; onSalta: () => void }) {
  const resta = recupero.fine - adesso;
  const finito = resta <= 0;
  const frazione = Math.min(1, Math.max(0, 1 - resta / recupero.totale));
  return (
    <div className="fixed inset-x-3 z-20 mx-auto max-w-lg" style={{ bottom: 'calc(var(--altezza-tab) + var(--sicura-basso) + 10px)' }} role="timer" aria-live="off">
      <div className="relative overflow-hidden rounded-2xl bg-inchiostro text-fondo shadow-lg">
        <div className="absolute inset-y-0 left-0 bg-fondo/15" style={{ width: `${frazione * 100}%` }} aria-hidden="true" />
        <div className="relative flex items-center gap-2 py-2 pr-2 pl-4">
          <span className="flex-1 text-[16px] font-semibold tabular-nums">{finito ? 'Recupero finito: vai' : `Recupero ${mmss(resta)}`}</span>
          {!finito && (
            <button type="button" onClick={onAggiungi} className="min-h-11 rounded-xl px-3 text-[15px] font-semibold active:bg-fondo/15">
              +15 s
            </button>
          )}
          <button type="button" onClick={onSalta} className="min-h-11 rounded-xl bg-fondo px-4 text-[15px] font-semibold text-inchiostro">
            {finito ? 'Ok' : 'Salta'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Riepilogo({ a, storico, onFatto }: { a: Allenamento; storico: Allenamento[]; onFatto: () => void }) {
  const record = recordDellaSeduta(a, storico);
  const min = a.finitoIl ? Math.max(1, Math.round((new Date(a.finitoIl).getTime() - new Date(a.iniziatoIl).getTime()) / 60000)) : 0;
  const voci: Array<[string, string]> = [
    ['Durata', `${min} min`],
    ['Serie', String(serieFatte(a))],
    ['Sollevati', `${formatoKg(Math.round(volume(a)))} kg`],
  ];
  return (
    <div>
      <dl className="grid grid-cols-3 gap-2">
        {voci.map(([n, v]) => (
          <div key={n} className="rounded-2xl bg-superficie-2 p-3">
            <dt className="text-[13px] text-tenue">{n}</dt>
            <dd className="text-[19px] font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {record.length > 0 ? (
        <div className="mt-4">
          <p className="text-[15.5px] font-semibold">🏅 {record.length === 1 ? 'Un record' : `${record.length} record`}: massimale stimato più alto di sempre</p>
          <ul className="mt-1 text-[15px] text-tenue">
            {record.map((k) => (
              <li key={k}>{infoEsercizio(k).nome}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-[15px] leading-snug text-tenue">Il task «Allenamento» di oggi è spuntato. I pesi della prossima seduta sono già pronti.</p>
      )}
      <Pulsante pieno className="mt-5" onClick={onFatto}>
        Fatto
      </Pulsante>
    </div>
  );
}

function MenuEsercizio({
  es,
  scheda,
  onSostituisci,
  onAggiungiSerie,
  onTogliSerie,
  onProgressi,
}: {
  es: EsercizioFatto;
  scheda: Scheda;
  onSostituisci: (chiave: string, sempre: boolean) => void;
  onAggiungiSerie: () => void;
  onTogliSerie: () => void;
  onProgressi: () => void;
}) {
  const info = infoEsercizio(es.chiave);
  const originale = scheda.sedute.flatMap((s) => s.esercizi).find((x) => x.id === es.id)?.chiave;
  const alternative = [...new Set([...(originale && originale !== es.chiave ? [originale] : []), ...info.alternative])].filter((k) => k !== es.chiave);
  const [scelta, setScelta] = useState<string | null>(null);
  if (scelta) {
    return (
      <div>
        <p className="text-[15.5px] leading-snug">
          Sostituisci con <b>{infoEsercizio(scelta).nome}</b>:
        </p>
        <div className="mt-4 grid gap-2">
          <Pulsante variante="secondario" onClick={() => onSostituisci(scelta, false)}>
            Solo oggi
          </Pulsante>
          <Pulsante onClick={() => onSostituisci(scelta, true)}>Anche nelle prossime sedute</Pulsante>
        </div>
      </div>
    );
  }
  return (
    <div>
      {alternative.length > 0 && (
        <>
          <h3 className="text-[15px] font-semibold text-tenue">Macchina occupata? Sostituisci con</h3>
          <ul className="mt-2 divide-y divide-filo overflow-hidden rounded-2xl bg-fondo">
            {alternative.map((k) => (
              <li key={k}>
                <button type="button" onClick={() => setScelta(k)} className="flex min-h-13 w-full items-center gap-3 px-4 text-left text-[15.5px] font-medium active:bg-premuto">
                  <span className="flex-1">{infoEsercizio(k).nome}</span>
                  <Icona nome="destra" dimensione={18} className="text-tenue" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-4 grid gap-2">
        <Pulsante variante="secondario" icona="piu" onClick={onAggiungiSerie}>
          Aggiungi una serie
        </Pulsante>
        {es.serie.length > 1 && !es.serie[es.serie.length - 1]!.fatta && (
          <Pulsante variante="secondario" icona="meno" onClick={onTogliSerie}>
            Togli l'ultima serie
          </Pulsante>
        )}
        <Pulsante variante="fantasma" icona="statistiche" onClick={onProgressi}>
          I tuoi progressi
        </Pulsante>
      </div>
    </div>
  );
}
