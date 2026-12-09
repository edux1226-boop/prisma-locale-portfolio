import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { infoEsercizio } from '../../domain/fisico/esercizi';
import { recordDellaSeduta, suggerisci, volume } from '../../domain/fisico/progressione';
import { bloccoDi, faseDi, fineScheda, giornoDiAllenamento, prossimaSeduta, schemaPer, seduteNellaSettimana } from '../../domain/fisico/scheda';
import type { Allenamento as TAllenamento, Scheda, SedutaScheda } from '../../domain/fisico/tipi';
import { aggiungiGiorni, giornoADate, giornoSettimana, inizioSettimana, type GiornoKey } from '../../domain/giorno';
import { primaDelGiorno } from '../../domain/testo';
import { Gruppo, Pulsante, Riga, Segmentato } from '../../ui/base';
import { maiuscola } from '../oggi/Oggi';
import { Icona } from '../../ui/Icona';
import { creaLaScheda, nuovaSeduta } from './azioni';
import { formatoKg, useFisico, usePosizione } from './dati';
import { TestataFisico } from './Fisico';

const f = (g: GiornoKey, fmt: string) => format(giornoADate(g), fmt, { locale: it });
const prep = (p: 'dal' | 'al', g: GiornoKey) => primaDelGiorno(p, Number(g.slice(8)));
const GIORNI = [
  { n: 1, breve: 'L', nome: 'lunedì' },
  { n: 2, breve: 'M', nome: 'martedì' },
  { n: 3, breve: 'M', nome: 'mercoledì' },
  { n: 4, breve: 'G', nome: 'giovedì' },
  { n: 5, breve: 'V', nome: 'venerdì' },
  { n: 6, breve: 'S', nome: 'sabato' },
  { n: 7, breve: 'D', nome: 'domenica' },
];

export function Allenamento() {
  const fisico = useFisico();
  return (
    <div className="pb-6">
      <TestataFisico sezione="allenamento" />
      {!fisico ? <div className="min-h-[50dvh]" /> : fisico.scheda ? <ConScheda scheda={fisico.scheda} allenamenti={fisico.allenamenti} /> : <NuovaScheda />}
    </div>
  );
}

function NuovaScheda() {
  const repo = useRepo();
  const { oggi, task } = useDati();
  const [, naviga] = useLocation();
  const [giorni, setGiorni] = useState<number[]>([1, 3, 5]);
  const [quando, setQuando] = useState<'ora' | 'lunedi'>('ora');
  const [lavoro, setLavoro] = useState(false);
  const inizio = quando === 'ora' ? inizioSettimana(oggi, 1) : aggiungiGiorni(inizioSettimana(oggi, 1), 7);
  const fine = fineScheda({ inizio, settimane: 26 });
  const definizione = aggiungiGiorni(inizio, 12 * 7);

  const crea = async () => {
    setLavoro(true);
    try {
      await creaLaScheda(repo, { inizio, giorni: [...giorni].sort(), oggi, task });
      window.scrollTo(0, 0);
    } finally {
      setLavoro(false);
    }
  };

  const punti: Array<[string, string]> = [
    ['Tre sedute full body', 'A, B e C a rotazione: ogni muscolo lavora tre volte a settimana, in circa 60–70 minuti.'],
    ['26 settimane', `${maiuscola(prep('dal', inizio))}${f(inizio, 'd MMMM')} ${prep('al', fine)}${f(fine, 'd MMMM yyyy')}. Base, ipertrofia, forza, definizione; una settimana di scarico ogni sei.`],
    ['Massa, poi definizione', `Un piccolo surplus fino ${prep('al', aggiungiGiorni(definizione, -1))}${f(aggiungiGiorni(definizione, -1), 'd MMMM')}, poi un deficit moderato: perdi grasso e tieni il muscolo.`],
    ['Il peso te lo dice Passo', 'A ogni seduta trovi il carico da usare, calcolato da quello che hai fatto la volta prima.'],
  ];

  return (
    <div className="space-y-5 px-4">
      <section className="rounded-[var(--radius-gruppo)] bg-superficie p-5">
        <h2 className="titolo-display text-[26px]">La tua scheda per l'estate</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-tenue">Pensata per chi si allena già da un po', tre giorni a settimana, in una palestra attrezzata.</p>
        <ul className="mt-4 space-y-3.5">
          {punti.map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <Icona nome="spunta" dimensione={18} tratto={2.4} className="mt-0.5 shrink-0" />
              <span className="text-[15px] leading-snug">
                <b>{t}</b>
                <span className="block text-tenue">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">In quali giorni?</h2>
        <div className="flex gap-1.5" role="group" aria-label="Giorni di allenamento">
          {GIORNI.map((g) => {
            const on = giorni.includes(g.n);
            return (
              <button
                key={g.n}
                type="button"
                aria-pressed={on}
                aria-label={g.nome}
                onClick={() => setGiorni(on ? giorni.filter((x) => x !== g.n) : [...giorni, g.n])}
                className={`grid h-12 flex-1 place-items-center rounded-xl text-[16px] font-semibold transition-colors ${on ? 'bg-inchiostro text-fondo' : 'bg-superficie text-inchiostro active:bg-premuto'}`}
              >
                {g.breve}
              </button>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-[13.5px] leading-snug text-tenue">
          {giorni.length === 3 ? 'Tre giorni con almeno un giorno di riposo in mezzo è l\'ideale.' : giorni.length < 2 ? 'Scegline almeno due.' : 'La scheda è pensata per tre giorni: con più o meno giorni le sedute scorrono comunque a rotazione.'}
        </p>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Quando cominci?</h2>
        <Segmentato
          etichetta="Inizio"
          valore={quando}
          onCambia={setQuando}
          opzioni={[
            { valore: 'ora', testo: 'Questa settimana' },
            { valore: 'lunedi', testo: `Lunedì ${f(aggiungiGiorni(inizioSettimana(oggi, 1), 7), 'd MMM')}` },
          ]}
        />
      </section>

      <Pulsante pieno disabled={giorni.length < 2 || lavoro} onClick={() => void crea()}>
        Crea la scheda
      </Pulsante>
      <p className="px-1 text-[13.5px] leading-snug text-tenue">
        Ogni seduta chiusa spunta da sola il task «Allenamento» in Oggi. Per calorie e proteine, completa il profilo in{' '}
        <button type="button" className="font-semibold text-inchiostro underline" onClick={() => naviga('/fisico/alimentazione')}>
          Alimentazione
        </button>
        .
      </p>
    </div>
  );
}

function ConScheda({ scheda, allenamenti }: { scheda: Scheda; allenamenti: TAllenamento[] }) {
  const repo = useRepo();
  const { oggi } = useDati();
  const [, naviga] = useLocation();
  const pos = usePosizione(scheda, oggi)!;
  const mie = allenamenti.filter((a) => a.schedaId === scheda.id);
  const inCorso = mie.find((a) => !a.finitoIl);
  const oggiFatta = mie.find((a) => a.finitoIl && a.giorno === oggi);
  const prossima = prossimaSeduta(scheda, mie);
  const allenamentoOggi = giornoDiAllenamento(scheda, oggi);
  const fatteSettimana = seduteNellaSettimana(scheda, mie, pos.settimana);
  const chiuse = mie.filter((a) => a.finitoIl).sort((a, b) => b.giorno.localeCompare(a.giorno) || b.iniziatoIl.localeCompare(a.iniziatoIl));

  const inizia = async (seduta: SedutaScheda) => {
    const a = nuovaSeduta(scheda, seduta, oggi, allenamenti);
    await repo.salvaAllenamento(a);
    naviga(`/fisico/seduta/${a.id}`);
  };

  return (
    <div className="space-y-4 px-4">
      <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Il piano">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-bold">
            {pos.nonIniziata ? `Si comincia ${f(scheda.inizio, 'EEEE d MMMM')}` : pos.finita ? 'Piano completato' : `Settimana ${pos.settimana} di ${scheda.settimane}`}
          </h2>
          <span className="shrink-0 text-[14px] font-semibold text-tenue">{pos.blocco.nome}</span>
        </div>
        <LineaPiano scheda={scheda} settimana={pos.nonIniziata ? 0 : pos.settimana} />
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-tenue" aria-hidden="true">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[color-mix(in_oklab,var(--indaco)_30%,var(--superficie-2))]" />
            massa
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[color-mix(in_oklab,var(--corallo)_35%,var(--superficie-2))]" />
            definizione
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-filo" />
            scarico
          </span>
        </p>
        <p className="mt-3 text-[14.5px] leading-snug text-tenue">{pos.blocco.descrizione}</p>
        <p className="mt-2 text-[14.5px] leading-snug">
          <span className="font-semibold">Alimentazione: {pos.fase.nome.toLowerCase()}</span>
          <span className="text-tenue"> · {pos.fase.deltaKcal > 0 ? `+${pos.fase.deltaKcal}` : pos.fase.deltaKcal} kcal</span>
        </p>
      </section>

      {inCorso ? (
        <section className="rounded-[var(--radius-gruppo)] bg-inchiostro p-4 text-fondo">
          <p className="text-[14px] font-semibold opacity-80">Seduta in corso</p>
          <h2 className="mt-0.5 text-[20px] font-bold">{titoloSeduta(scheda, inCorso.sedutaId)}</h2>
          <button type="button" onClick={() => naviga(`/fisico/seduta/${inCorso.id}`)} className="mt-3 min-h-12 w-full rounded-2xl bg-fondo text-[16px] font-semibold text-inchiostro active:opacity-85">
            Riprendi
          </button>
        </section>
      ) : oggiFatta ? (
        <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-tenue">
            <Icona nome="spunta" dimensione={16} tratto={2.6} /> Fatto oggi
          </p>
          <h2 className="mt-0.5 text-[19px] font-bold">{titoloSeduta(scheda, oggiFatta.sedutaId)}</h2>
          <p className="mt-1 text-[14.5px] text-tenue">{riepilogo(oggiFatta, allenamenti)}</p>
          <p className="mt-2 text-[14.5px]">
            Prossima: <b>{titoloSeduta(scheda, prossima.id)}</b>
          </p>
        </section>
      ) : (
        <ProssimaSeduta scheda={scheda} seduta={prossima} oggiAllenamento={allenamentoOggi} storico={allenamenti} settimana={pos.settimana} onInizia={() => void inizia(prossima)} />
      )}

      <section className="flex items-center gap-3 rounded-[var(--radius-gruppo)] bg-superficie px-4 py-3.5" aria-label="Questa settimana">
        <span className="flex-1 text-[15px] font-semibold">Questa settimana</span>
        <span className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: Math.max(scheda.giorni.length, fatteSettimana) }, (_, i) => (
            <span key={i} className={`h-2 w-6 rounded-full ${i < fatteSettimana ? 'bg-inchiostro' : 'bg-superficie-2'}`} />
          ))}
        </span>
        <span className="text-[15px] font-semibold tabular-nums">
          {fatteSettimana} di {scheda.giorni.length}
        </span>
      </section>

      {chiuse.length > 0 && (
        <Gruppo titolo="Ultime sedute">
          {chiuse.slice(0, 5).map((a) => (
            <Riga key={a.id} titolo={titoloSeduta(scheda, a.sedutaId)} sotto={`${f(a.giorno, 'EEE d MMM')} · ${riepilogo(a, allenamenti)}`} href={`/fisico/seduta/${a.id}`} />
          ))}
        </Gruppo>
      )}

      <Gruppo>
        <Riga icona={<Icona nome="modello" />} titolo="La scheda completa" sotto="Blocchi, esercizi, giorni" href="/fisico/scheda" />
        <Riga icona={<Icona nome="statistiche" />} titolo="Progressi" sotto="Massimali stimati esercizio per esercizio" href="/fisico/progressi" />
      </Gruppo>
    </div>
  );
}

export function titoloSeduta(scheda: Scheda, sedutaId: string): string {
  const s = scheda.sedute.find((x) => x.id === sedutaId);
  return s ? `Seduta ${s.sigla} · ${s.titolo}` : 'Seduta';
}

export function riepilogo(a: TAllenamento, storico: TAllenamento[]): string {
  const parti: string[] = [];
  if (a.finitoIl) {
    const min = Math.max(1, Math.round((new Date(a.finitoIl).getTime() - new Date(a.iniziatoIl).getTime()) / 60000));
    if (min < 300) parti.push(`${min} min`);
  }
  parti.push(`${formatoKg(Math.round(volume(a)))} kg sollevati`);
  const r = recordDellaSeduta(a, storico).length;
  if (r) parti.push(r === 1 ? '1 record' : `${r} record`);
  return parti.join(' · ');
}

function LineaPiano({ scheda, settimana }: { scheda: Scheda; settimana: number }) {
  return (
    <div className="mt-3 flex gap-[3px]" role="img" aria-label={`Settimana ${settimana} di ${scheda.settimane}`}>
      {Array.from({ length: scheda.settimane }, (_, i) => {
        const w = i + 1;
        const b = bloccoDi(scheda, w);
        const def = faseDi(scheda, w).tipo !== 'massa';
        const passata = w < settimana;
        const ora = w === settimana;
        return (
          <span
            key={w}
            className={`h-2.5 flex-1 rounded-full ${ora ? 'bg-inchiostro ring-2 ring-inchiostro ring-offset-2 ring-offset-superficie' : passata ? 'bg-inchiostro/70' : b.tipo === 'scarico' ? 'bg-filo' : def ? 'bg-[color-mix(in_oklab,var(--corallo)_35%,var(--superficie-2))]' : 'bg-[color-mix(in_oklab,var(--indaco)_30%,var(--superficie-2))]'}`}
          />
        );
      })}
    </div>
  );
}

function ProssimaSeduta({
  scheda,
  seduta,
  oggiAllenamento,
  storico,
  settimana,
  onInizia,
}: {
  scheda: Scheda;
  seduta: SedutaScheda;
  oggiAllenamento: boolean;
  storico: TAllenamento[];
  settimana: number;
  onInizia: () => void;
}) {
  const { oggi } = useDati();
  const blocco = bloccoDi(scheda, settimana);
  const prossimoGiorno = (() => {
    for (let i = 1; i <= 7; i++) {
      const g = aggiungiGiorni(oggi, i);
      if (scheda.giorni.includes(giornoSettimana(g))) return g;
    }
    return null;
  })();
  return (
    <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
      <p className="text-[14px] font-semibold text-tenue">{oggiAllenamento ? 'Oggi si va' : `Oggi riposo${prossimoGiorno ? ` · prossima ${f(prossimoGiorno, 'EEEE')}` : ''}`}</p>
      <h2 className="mt-0.5 text-[20px] font-bold">
        Seduta {seduta.sigla} · {seduta.titolo}
      </h2>
      <ul className="mt-3 divide-y divide-filo/70">
        {seduta.esercizi.map((e) => {
          const schema = schemaPer(e, blocco);
          const s = suggerisci({ chiave: e.chiave, schema, scarico: blocco.tipo === 'scarico', storico });
          const info = infoEsercizio(e.chiave);
          return (
            <li key={e.id} className="flex items-baseline gap-3 py-2">
              <span className="min-w-0 flex-1 text-[15px] leading-snug">{info.nome}</span>
              <span className="shrink-0 text-right text-[14px] text-tenue tabular-nums">
                {schema.serie} × {schema.ripMin}–{schema.ripMax}
                {s.kg !== null && s.kg > 0 && <span className="font-semibold text-inchiostro"> · {formatoKg(s.kg)} kg</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <Pulsante pieno variante={oggiAllenamento ? 'primario' : 'secondario'} icona="play" className="mt-3" onClick={onInizia}>
        {oggiAllenamento ? `Inizia la seduta ${seduta.sigla}` : 'Allenati lo stesso'}
      </Pulsante>
    </section>
  );
}
