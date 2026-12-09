import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { infoEsercizio } from '../../domain/fisico/esercizi';
import { schemaPer } from '../../domain/fisico/scheda';
import type { Scheda } from '../../domain/fisico/tipi';
import { aggiungiGiorni, giornoADate, type GiornoKey, type GiornoSettimana } from '../../domain/giorno';
import { adessoIso } from '../../domain/id';
import { primaDelGiorno } from '../../domain/testo';
import { Intestazione, Pulsante, Segmentato, Vuoto } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { mostraToast } from '../../ui/toast';
import { useFisico, usePosizione } from './dati';

const f = (g: GiornoKey, fmt: string) => format(giornoADate(g), fmt, { locale: it });
const dal = (g: GiornoKey) => `${primaDelGiorno('dal', Number(g.slice(8)))}${f(g, 'd MMM')}`;
const al = (g: GiornoKey) => `${primaDelGiorno('al', Number(g.slice(8)))}${f(g, 'd MMM')}`;
const NOMI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

export default function SchedaCompleta() {
  const fisico = useFisico();
  const { oggi } = useDati();
  const [, naviga] = useLocation();
  const pos = usePosizione(fisico?.scheda, oggi);
  const scheda = fisico?.scheda;
  const [vista, setVista] = useState<string>('A');
  if (!fisico) return <div className="min-h-dvh" />;
  if (!scheda || !pos) {
    return (
      <div>
        <Intestazione titolo="La scheda" indietro={() => naviga('/fisico')} />
        <Vuoto icona="🏋️" titolo="Nessuna scheda attiva" testo="Creala da Allenamento: ci vuole un minuto." azione={<Pulsante onClick={() => naviga('/fisico')}>Vai ad Allenamento</Pulsante>} />
      </div>
    );
  }
  const inizioSett = (w: number) => aggiungiGiorni(scheda.inizio, (w - 1) * 7);
  const fineSett = (w: number) => aggiungiGiorni(scheda.inizio, w * 7 - 1);
  const blocco = pos.blocco;
  const seduta = scheda.sedute.find((s) => s.sigla === vista) ?? scheda.sedute[0]!;

  return (
    <div className="pb-8">
      <Intestazione titolo="La scheda" sotto={scheda.nome} indietro={() => naviga('/fisico')} />
      <div className="space-y-6 px-4">
        <section>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Le sedute, in questo blocco</h2>
          <Segmentato etichetta="Seduta" valore={seduta.sigla} onCambia={setVista} opzioni={scheda.sedute.map((s) => ({ valore: s.sigla, testo: `Seduta ${s.sigla}` }))} />
          <div className="mt-2 rounded-[var(--radius-gruppo)] bg-superficie p-4">
            <h3 className="text-[17px] font-bold">{seduta.titolo}</h3>
            <ol className="mt-2 divide-y divide-filo/70">
              {seduta.esercizi.map((e) => {
                const s = schemaPer(e, blocco);
                const info = infoEsercizio(e.chiave);
                return (
                  <li key={e.id} className="py-2.5">
                    <div className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 text-[15.5px] font-medium">{info.nome}</span>
                      <span className="shrink-0 text-[14px] text-tenue tabular-nums">
                        {s.serie} × {s.ripMin}–{s.ripMax}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13.5px] leading-snug text-tenue">
                      {e.ruolo === 'principale' ? 'Principale' : 'Complementare'} · recupero {Math.round(e.recuperoSec / 60 * 10) / 10} min · {info.tecnica}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Sei mesi, blocco per blocco</h2>
          <ol className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
            {scheda.blocchi.map((b, i) => {
              const ora = pos.settimana >= b.da && pos.settimana <= b.a && !pos.nonIniziata;
              const passato = pos.settimana > b.a || pos.finita;
              return (
                <li key={i} className={`flex gap-3 border-filo/70 px-4 py-3 ${i ? 'border-t' : ''} ${ora ? 'bg-superficie-2' : ''}`} aria-current={ora ? 'step' : undefined}>
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${ora ? 'bg-inchiostro ring-4 ring-inchiostro/20' : passato ? 'bg-inchiostro/60' : 'bg-filo'}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="text-[15.5px] font-semibold">{b.nome}</span>
                      <span className="shrink-0 text-[13px] text-tenue">{b.da === b.a ? `settimana ${b.da}` : `settimane ${b.da}–${b.a}`}</span>
                    </p>
                    <p className="text-[13.5px] text-tenue">
                      {dal(inizioSett(b.da))} {al(fineSett(b.a))} · principali {b.principale.serie} × {b.principale.ripMin}–{b.principale.ripMax}
                    </p>
                    {ora && <p className="mt-1 text-[14px] leading-snug">{b.descrizione}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Alimentazione</h2>
          <ol className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
            {scheda.fasi.map((fz, i) => (
              <li key={fz.tipo} className={`px-4 py-3 ${i ? 'border-t border-filo/70' : ''} ${pos.fase === fz ? 'bg-superficie-2' : ''}`}>
                <p className="flex items-baseline justify-between gap-2">
                  <span className="text-[15.5px] font-semibold">{fz.nome}</span>
                  <span className="shrink-0 text-[13px] text-tenue">
                    {fz.deltaKcal > 0 ? `+${fz.deltaKcal}` : fz.deltaKcal} kcal · {fz.proteineGKg.toLocaleString('it-IT')} g/kg
                  </span>
                </p>
                <p className="text-[13.5px] text-tenue">
                  {dal(inizioSett(fz.da))} {al(fineSett(fz.a))}
                </p>
                <p className="mt-0.5 text-[14px] leading-snug">{fz.descrizione}</p>
              </li>
            ))}
          </ol>
        </section>

        <Giorni scheda={scheda} />
        <Termina scheda={scheda} />
      </div>
    </div>
  );
}

function Giorni({ scheda }: { scheda: Scheda }) {
  const repo = useRepo();
  const { task, oggi } = useDati();
  const [giorni, setGiorni] = useState(scheda.giorni);
  const cambiati = [...giorni].sort().join() !== [...scheda.giorni].sort().join();
  const salva = async () => {
    const nuovi = [...giorni].sort();
    await repo.salvaScheda({ ...scheda, giorni: nuovi, aggiornatoIl: adessoIso() });
    const t = task.find((x) => x.id === scheda.taskId);
    const ult = t?.revisioni[t.revisioni.length - 1];
    if (t && ult && ult.ricorrenza.tipo === 'giorni') {
      const rev = { ...ult, dal: oggi, ricorrenza: { tipo: 'giorni' as const, giorni: nuovi as GiornoSettimana[] } };
      const revisioni = ult.dal === oggi ? [...t.revisioni.slice(0, -1), rev] : [...t.revisioni, rev];
      await repo.salvaTask({ ...t, revisioni, aggiornatoIl: adessoIso() });
    }
    mostraToast({ testo: 'Giorni aggiornati' });
  };
  return (
    <section>
      <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Giorni di allenamento</h2>
      <div className="flex gap-1.5" role="group" aria-label="Giorni di allenamento">
        {NOMI.map((n, i) => {
          const g = i + 1;
          const on = giorni.includes(g);
          return (
            <button
              key={n}
              type="button"
              aria-pressed={on}
              aria-label={n}
              onClick={() => setGiorni(on ? giorni.filter((x) => x !== g) : [...giorni, g])}
              className={`grid h-12 flex-1 place-items-center rounded-xl text-[16px] font-semibold ${on ? 'bg-inchiostro text-fondo' : 'bg-superficie active:bg-premuto'}`}
            >
              {n.charAt(0).toUpperCase()}
            </button>
          );
        })}
      </div>
      {cambiati && (
        <Pulsante pieno className="mt-2" disabled={giorni.length < 2} onClick={() => void salva()}>
          Salva i giorni
        </Pulsante>
      )}
      <p className="mt-2 px-1 text-[13.5px] leading-snug text-tenue">Anche il task «Allenamento» in Oggi segue questi giorni.</p>
    </section>
  );
}

function Termina({ scheda }: { scheda: Scheda }) {
  const repo = useRepo();
  const [, naviga] = useLocation();
  const [chiedi, setChiedi] = useState(false);
  return (
    <section>
      <Pulsante pieno variante="fantasma" onClick={() => setChiedi(true)}>
        Termina la scheda
      </Pulsante>
      <Foglio aperto={chiedi} onChiudi={() => setChiedi(false)} titolo="Terminare la scheda?">
        <p className="text-[15.5px] leading-snug">
          Le sedute fatte e i tuoi pesi restano nei progressi. Potrai crearne una nuova da Allenamento, e i pesi suggeriti ripartiranno dai tuoi ultimi.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Pulsante variante="secondario" onClick={() => setChiedi(false)}>
            Annulla
          </Pulsante>
          <Pulsante
            variante="pericolo"
            onClick={() => {
              void repo.salvaScheda({ ...scheda, attiva: false, aggiornatoIl: adessoIso() });
              setChiedi(false);
              naviga('/fisico');
              mostraToast({ testo: 'Scheda terminata', annulla: () => repo.salvaScheda(scheda) });
            }}
          >
            Termina
          </Pulsante>
        </div>
      </Foglio>
    </section>
  );
}
