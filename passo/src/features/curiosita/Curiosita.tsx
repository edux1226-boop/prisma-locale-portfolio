import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { lazy, Suspense, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { giornoADate, inizioMese } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { oreMinuti } from '../../domain/testo';
import type { Argomento, StatoArgomento } from '../../domain/tipi';
import { Intestazione, Pulsante, Vuoto } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { ChiediAClaude } from './ChiediAClaude';
import { qui } from '../../app/percorso';

const Timer = lazy(() => import('./Timer'));
const DettaglioArgomento = lazy(() => import('./DettaglioArgomento'));

export default function Curiosita() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Switch>
        <Route path="/curiosita/timer" component={Timer} />
        <Route path="/curiosita/imparato" component={Imparato} />
        <Route path="/curiosita/:id">{(p) => <DettaglioArgomento id={p.id} />}</Route>
        <Route component={Elenco} />
      </Switch>
    </Suspense>
  );
}

const SEZIONI: Array<{ stato: StatoArgomento; titolo: string }> = [
  { stato: 'in-corso', titolo: 'In corso' },
  { stato: 'da-iniziare', titolo: 'Da iniziare' },
  { stato: 'in-pausa', titolo: 'In pausa' },
];

function Elenco() {
  const { argomenti, sessioni, oggi, impostazioni } = useDati();
  const [, naviga] = useLocation();
  const [claude, setClaude] = useState(false);
  const [nuovo, setNuovo] = useState(false);
  const minutiDi = new Map<string, number>();
  for (const s of sessioni) if (s.argomentoId) minutiDi.set(s.argomentoId, (minutiDi.get(s.argomentoId) ?? 0) + s.minuti);
  const meseInizio = inizioMese(oggi);
  const minutiMese = sessioni.filter((s) => s.giorno >= meseInizio && s.giorno <= oggi).reduce((n, s) => n + s.minuti, 0);
  const ordinati = [...argomenti].sort((a, b) => a.ordine - b.ordine);
  const finiti = argomenti.filter((a) => a.stato === 'completato');

  return (
    <div className="pb-8">
      <Intestazione titolo="Curiosità" sotto={minutiMese > 0 ? `${oreMinuti(minutiMese)} questo mese` : 'Le cose che vuoi capire, per il gusto di capirle'} />
      <div className="space-y-5 px-4">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setClaude(true)} className="flex min-h-[88px] flex-col justify-between rounded-[var(--radius-gruppo)] bg-inchiostro p-3.5 text-left text-fondo active:opacity-90">
            <Icona nome="curiosita" dimensione={22} />
            <span>
              <span className="block text-[16px] leading-tight font-bold">Chiedi a Claude</span>
              <span className="block text-[13px] leading-snug opacity-75">Un messaggio pronto da incollare</span>
            </span>
          </button>
          <button type="button" onClick={() => naviga('/curiosita/timer')} className="flex min-h-[88px] flex-col justify-between rounded-[var(--radius-gruppo)] bg-superficie p-3.5 text-left active:bg-premuto">
            <Icona nome="timer" dimensione={22} />
            <span>
              <span className="block text-[16px] leading-tight font-bold">Timer</span>
              <span className="block text-[13px] leading-snug text-tenue">{impostazioni.pomodoro.lavoro} minuti di concentrazione</span>
            </span>
          </button>
        </div>

        {argomenti.length === 0 ? (
          <Vuoto
            icona="🧠"
            titolo="Cosa ti incuriosisce?"
            testo="Una domanda che ti gira in testa, una cosa vista in un video, un argomento di cui vorresti sapere di più. Scrivila qui e dalle un po' di tempo."
            azione={
              <Pulsante icona="piu" onClick={() => setNuovo(true)}>
                Il primo argomento
              </Pulsante>
            }
          />
        ) : (
          <>
            {SEZIONI.map(({ stato, titolo }) => {
              const lista = ordinati.filter((a) => a.stato === stato);
              if (lista.length === 0) return null;
              return (
                <section key={stato}>
                  <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">{titolo}</h2>
                  <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
                    {lista.map((a) => (
                      <li key={a.id}>
                        <a href={qui(`/curiosita/${a.id}`)} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-premuto">
                          <span className="min-w-0 flex-1">
                            <span className="block text-[16px] leading-tight font-semibold">{a.titolo}</span>
                            {a.perche.trim() && <span className="mt-0.5 line-clamp-1 block text-[13.5px] text-tenue">{a.perche}</span>}
                          </span>
                          {(minutiDi.get(a.id) ?? 0) > 0 && <span className="shrink-0 text-[14px] text-tenue tabular-nums">{oreMinuti(minutiDi.get(a.id)!)}</span>}
                          <Icona nome="destra" dimensione={18} className="shrink-0 text-tenue" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            <Pulsante pieno variante="secondario" icona="piu" onClick={() => setNuovo(true)}>
              Nuovo argomento
            </Pulsante>
            <a href={qui('/curiosita/imparato')} className="flex min-h-16 items-center gap-3 rounded-[var(--radius-gruppo)] bg-superficie px-4 py-3 active:bg-premuto">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-superficie-2">
                <Icona nome="spunta" dimensione={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">Cosa ho imparato</span>
                <span className="text-[13.5px] text-tenue">
                  {finiti.length === 0 ? 'Gli argomenti finiti, con le tue parole' : `${finiti.length} ${finiti.length === 1 ? 'argomento finito' : 'argomenti finiti'}`}
                </span>
              </span>
              <Icona nome="destra" dimensione={18} className="shrink-0 text-tenue" />
            </a>
          </>
        )}
      </div>
      <ChiediAClaude aperto={claude} onChiudi={() => setClaude(false)} />
      <Foglio aperto={nuovo} onChiudi={() => setNuovo(false)} titolo="Nuovo argomento">
        {nuovo && <NuovoArgomento onChiudi={() => setNuovo(false)} />}
      </Foglio>
    </div>
  );
}

function NuovoArgomento({ onChiudi }: { onChiudi: () => void }) {
  const repo = useRepo();
  const { argomenti } = useDati();
  const [, naviga] = useLocation();
  const [titolo, setTitolo] = useState('');
  const [perche, setPerche] = useState('');
  const salva = async () => {
    const t = titolo.trim();
    if (!t) return;
    const adesso = adessoIso();
    const a: Argomento = {
      id: nuovoId(),
      titolo: t,
      perche: perche.trim(),
      stato: 'da-iniziare',
      note: '',
      risorse: [],
      cosaHoImparato: '',
      ordine: Math.min(0, ...argomenti.map((x) => x.ordine)) - 1,
      creatoIl: adesso,
      aggiornatoIl: adesso,
    };
    await repo.salvaArgomento(a);
    mostraToast({ testo: `«${t}» aggiunto`, annulla: () => repo.eliminaArgomento(a.id) });
    onChiudi();
    naviga(`/curiosita/${a.id}`);
  };
  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        void salva();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Cosa vuoi capire</span>
        <input className="campo" autoFocus value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="Come funziona la memoria" maxLength={80} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Perché ti interessa (facoltativo)</span>
        <textarea className="campo h-auto resize-none py-3" rows={2} value={perche} onChange={(e) => setPerche(e.target.value)} placeholder="Una riga: ti aiuta a ricordare perché ci tieni" />
      </label>
      <Pulsante type="submit" pieno disabled={!titolo.trim()}>
        Aggiungi
      </Pulsante>
    </form>
  );
}

function Imparato() {
  const { argomenti, sessioni } = useDati();
  const [, naviga] = useLocation();
  const minutiDi = (id: string) => sessioni.filter((s) => s.argomentoId === id).reduce((n, s) => n + s.minuti, 0);
  // Prima i finiti (dal più recente), poi quelli ancora aperti in cui hai già scritto qualcosa.
  const finiti = argomenti.filter((a) => a.stato === 'completato').sort((a, b) => (b.dataFine ?? '').localeCompare(a.dataFine ?? ''));
  const aperti = argomenti.filter((a) => a.stato !== 'completato' && a.cosaHoImparato.trim());

  const scheda = (a: Argomento) => (
    <li key={a.id}>
      <a href={qui(`/curiosita/${a.id}`)} className="block rounded-[var(--radius-gruppo)] bg-superficie p-4 active:bg-premuto">
        <span className="block text-[17px] leading-tight font-bold">{a.titolo}</span>
        <span className="mt-0.5 block text-[13.5px] text-tenue">
          {a.stato === 'completato' && a.dataFine ? `Finito il ${format(giornoADate(a.dataFine), 'd MMMM yyyy', { locale: it })}` : 'Ancora in corso'}
          {minutiDi(a.id) > 0 ? ` · ${oreMinuti(minutiDi(a.id))}` : ''}
          {a.demo ? ' · demo' : ''}
        </span>
        {a.cosaHoImparato.trim() ? (
          <span className="mt-2.5 block text-[15.5px] leading-relaxed whitespace-pre-line">{a.cosaHoImparato.trim()}</span>
        ) : (
          <span className="mt-2.5 block text-[14.5px] text-tenue italic">Non hai ancora scritto cosa hai imparato. Tocca per farlo.</span>
        )}
      </a>
    </li>
  );

  return (
    <div className="pb-8">
      <Intestazione titolo="Cosa ho imparato" indietro={() => naviga('/curiosita')} />
      <div className="space-y-5 px-4">
        {finiti.length + aperti.length === 0 ? (
          <Vuoto icona="📚" titolo="Ancora niente qui" testo="Quando porti a termine un argomento, scrivi due righe su cosa hai capito: si raccolgono qui, come un quaderno." />
        ) : (
          <>
            {finiti.length > 0 && <ul className="space-y-2.5">{finiti.map(scheda)}</ul>}
            {aperti.length > 0 && (
              <section>
                <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Mentre ci lavori</h2>
                <ul className="space-y-2.5">{aperti.map(scheda)}</ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
