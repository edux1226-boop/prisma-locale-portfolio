import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { formatoOra } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Ricorrenza, Task } from '../../domain/tipi';
import { Chip, Pulsante } from '../../ui/base';
import { stileArea } from '../../ui/colori';
import { Icona } from '../../ui/Icona';
import { ChipArea } from '../task/EditorTask';

interface Proposta {
  titolo: string;
  areaId: string;
  ricorrenza: Ricorrenza;
  tipo?: 'contatore';
  obiettivo?: number;
  unita?: string;
  durata?: number;
}

const PROPOSTE: Proposta[] = [
  { titolo: 'Pomodori di studio', areaId: 'area-studio', ricorrenza: { tipo: 'giorni', giorni: [1, 2, 3, 4, 5] }, tipo: 'contatore', obiettivo: 4, unita: 'pomodori', durata: 25 },
  { titolo: 'Leggere qualcosa che mi incuriosisce', areaId: 'area-curiosita', ricorrenza: { tipo: 'volte-settimana', volte: 3 }, durata: 30 },
  { titolo: 'Allenamento', areaId: 'area-allenamento', ricorrenza: { tipo: 'volte-settimana', volte: 3 }, durata: 60 },
  { titolo: 'Tempo per me, senza sensi di colpa', areaId: 'area-divertimento', ricorrenza: { tipo: 'volte-settimana', volte: 2 }, durata: 60 },
  { titolo: 'Tempo con Giorgia', areaId: 'area-giorgia', ricorrenza: { tipo: 'volte-settimana', volte: 3 }, durata: 120 },
  { titolo: 'Lavoro per i clienti', areaId: 'area-prisma', ricorrenza: { tipo: 'giorni', giorni: [1, 2, 3, 4, 5] }, tipo: 'contatore', obiettivo: 90, unita: 'min' },
];

const ORE_FINE = [0, 120, 180, 240, 300];

export function Onboarding() {
  const repo = useRepo();
  const { aree, oggi, impostazioni } = useDati();
  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState('');
  const [fine, setFine] = useState(impostazioni.fineGiornataMin);
  const [scelte, setScelte] = useState<string[]>([]);
  const [mio, setMio] = useState('');
  const [mioArea, setMioArea] = useState('area-studio');
  const [miei, setMiei] = useState<Array<{ titolo: string; areaId: string }>>([]);

  async function fine_() {
    const adesso = adessoIso();
    const nuovi: Task[] = [];
    let ordine = 0;
    for (const p of PROPOSTE.filter((x) => scelte.includes(x.titolo))) {
      nuovi.push({
        id: nuovoId(), titolo: p.titolo, areaId: p.areaId, tipo: p.tipo ?? 'check', unita: p.unita, passo: p.unita === 'min' ? 15 : 1,
        priorita: 2, essenziale: false, ordine: ordine++, archiviato: false, creatoIl: adesso, aggiornatoIl: adesso,
        revisioni: [{ dal: oggi, ricorrenza: p.ricorrenza, obiettivo: p.obiettivo ?? 1, durataStimataMin: p.durata }],
      });
    }
    for (const t of miei) {
      nuovi.push({
        id: nuovoId(), titolo: t.titolo, areaId: t.areaId, tipo: 'check', passo: 1, priorita: 2, essenziale: false, ordine: ordine++,
        archiviato: false, creatoIl: adesso, aggiornatoIl: adesso, revisioni: [{ dal: oggi, ricorrenza: { tipo: 'ogni-giorno' }, obiettivo: 1 }],
      });
    }
    if (nuovi.length) await repo.salvaTasks(nuovi);
    await repo.salvaImpostazioni({ nome: nome.trim() || undefined, fineGiornataMin: fine, onboardingFatto: true });
  }

  const schermate = [
    <div key="0">
      <Spettro />
      <h1 className="titolo-display mt-8 text-[44px]">Un passo alla volta.</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-tenue">
        Passo è il posto dove pianifichi la giornata, segni quello che fai e vedi come cresci nel tempo. Senza sensi di colpa nei giorni storti.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-tenue">I tuoi dati restano su questo telefono. Nessun account, nessun server.</p>
      <label className="mt-8 block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Come ti chiami? (facoltativo)</span>
        <input className="campo text-[17px]" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} autoComplete="given-name" placeholder="Per salutarti la mattina" />
      </label>
    </div>,
    <div key="1">
      <div className="text-[48px]" aria-hidden="true">🌙</div>
      <h1 className="titolo-display mt-6 text-[38px]">La tua giornata finisce quando dormi.</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-tenue">
        Se segni qualcosa all'una di notte, conta ancora per il giorno prima. Scegli a che ora finisce la tua giornata:
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {ORE_FINE.map((o) => (
          <Chip key={o} attivo={fine === o} onClick={() => setFine(o)}>
            {o === 0 ? 'Mezzanotte' : formatoOra(o)}
          </Chip>
        ))}
      </div>
      <ul className="mt-8 space-y-4 text-[15.5px] leading-snug">
        <li className="flex gap-3">
          <Icona nome="fiamma" className="mt-0.5 shrink-0 text-[var(--corallo)]" />
          <span>
            <b>Serie</b>: i giorni di fila in cui fai almeno il {impostazioni.sogliaSerie}% di quello che hai in programma.
          </span>
        </li>
        <li className="flex gap-3">
          <Icona nome="foglia" className="mt-0.5 shrink-0 text-[var(--salvia)]" />
          <span>
            <b>Giorno minimo</b>: quando sei a pezzi, bastano i tuoi task essenziali per non rompere la catena.
          </span>
        </li>
        <li className="flex gap-3">
          <Icona nome="salta" className="mt-0.5 shrink-0 text-[var(--cielo)]" />
          <span>
            <b>Saltare</b> un task o prendere un <b>giorno di pausa</b> è una scelta: non abbassa la percentuale.
          </span>
        </li>
      </ul>
    </div>,
    <div key="2">
      <h1 className="titolo-display text-[36px]">Da dove cominci?</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-tenue">Scegli qualcosa da qui o scrivi i tuoi. Meglio pochi e veri: potrai cambiare tutto quando vuoi.</p>
      <ul className="mt-5 space-y-2">
        {PROPOSTE.map((p) => {
          const a = aree.find((x) => x.id === p.areaId);
          const on = scelte.includes(p.titolo);
          return (
            <li key={p.titolo} style={stileArea(a)}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setScelte(on ? scelte.filter((x) => x !== p.titolo) : [...scelte, p.titolo])}
                className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 text-left transition-colors ${on ? 'border-[var(--a)] bg-[var(--a-v)]' : 'border-filo bg-superficie'}`}
              >
                <span className="text-[20px]" aria-hidden="true">{a?.emoji}</span>
                <span className="flex-1 text-[15.5px] font-medium">{p.titolo}</span>
                <span className={`grid size-6 place-items-center rounded-full border-2 ${on ? 'border-[var(--a)] bg-[var(--a)] text-[var(--su-pieno)]' : 'border-filo'}`} aria-hidden="true">
                  {on && <Icona nome="spunta" dimensione={14} tratto={3} />}
                </span>
              </button>
            </li>
          );
        })}
        {miei.map((t, i) => {
          const a = aree.find((x) => x.id === t.areaId);
          return (
            <li key={i} style={stileArea(a)} className="flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] border-[var(--a)] bg-[var(--a-v)] pr-1 pl-4">
              <span className="text-[20px]" aria-hidden="true">{a?.emoji}</span>
              <span className="flex-1 text-[15.5px] font-medium">{t.titolo}</span>
              <button type="button" aria-label={`Togli ${t.titolo}`} onClick={() => setMiei(miei.filter((_, j) => j !== i))} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
                <Icona nome="chiudi" dimensione={18} />
              </button>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-4 space-y-3 rounded-2xl bg-superficie p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!mio.trim()) return;
          setMiei([...miei, { titolo: mio.trim(), areaId: mioArea }]);
          setMio('');
        }}
      >
        <input className="campo" value={mio} onChange={(e) => setMio(e.target.value)} placeholder="Scrivi un tuo task (ogni giorno)" maxLength={80} aria-label="Un tuo task" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Area del task">
          {aree.map((a) => (
            <ChipArea key={a.id} area={a} attivo={a.id === mioArea} onClick={() => setMioArea(a.id)} />
          ))}
        </div>
        <Pulsante type="submit" variante="secondario" pieno icona="piu" disabled={!mio.trim()}>
          Aggiungi
        </Pulsante>
      </form>
    </div>,
  ];

  const ultimo = passo === schermate.length - 1;
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-6" style={{ paddingTop: 'calc(24px + var(--sicura-alto))', paddingBottom: 'calc(16px + var(--sicura-basso))' }}>
      <div className="flex items-center justify-between py-2" aria-label={`Passo ${passo + 1} di ${schermate.length}`}>
        <div className="flex gap-1.5" aria-hidden="true">
          {schermate.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === passo ? 'w-7 bg-inchiostro' : 'w-1.5 bg-filo'}`} />
          ))}
        </div>
        {passo > 0 && (
          <button type="button" onClick={() => setPasso(passo - 1)} className="min-h-11 rounded-xl px-3 text-[15px] font-medium text-tenue">
            Indietro
          </button>
        )}
      </div>
      <div className="flex-1 py-6">
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={passo} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
            {schermate[passo]}
          </m.div>
        </AnimatePresence>
      </div>
      <Pulsante pieno onClick={() => (ultimo ? void fine_() : setPasso(passo + 1))}>
        {ultimo ? (scelte.length + miei.length > 0 ? 'Comincia' : 'Comincia senza task') : 'Avanti'}
      </Pulsante>
    </main>
  );
}

/** Le sei aree come uno spettro: il colore nasce da quello che fai. */
function Spettro() {
  const colori = ['indaco', 'viola', 'corallo', 'ambra', 'rosa', 'ottanio'];
  return (
    <div className="flex h-24 items-end gap-2" aria-hidden="true">
      {colori.map((c, i) => (
        <m.span
          key={c}
          className="w-5 rounded-full"
          style={{ background: `var(--${c})` }}
          initial={{ height: 8 }}
          animate={{ height: [8, 40 + ((i * 37) % 50), 24 + ((i * 53) % 60)] }}
          transition={{ delay: 0.15 + i * 0.07, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}
