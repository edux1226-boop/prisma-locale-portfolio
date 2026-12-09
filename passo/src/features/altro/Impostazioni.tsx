import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { generaDemo } from '../../domain/demo';
import { generaDemoFisico } from '../../domain/fisico/demo';
import { csvLog, icsPromemoria } from '../../domain/esporta';
import { formatoOra } from '../../domain/giorno';
import type { Impostazioni as Imp, Promemoria, Tema } from '../../domain/tipi';
import { CampoOra, Gruppo, Interruttore, Intestazione, Pulsante, Riga, Segmentato, Stepper } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { impostaVibrazione } from '../../ui/feedback';
import { mostraToast } from '../../ui/toast';
import { salvaFile } from './file';
import { qui } from '../../app/percorso';

const ORE_FINE = Array.from({ length: 13 }, (_, i) => i * 30); // 00:00 → 06:00

function fusi(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['Europe/Rome', 'Europe/London', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Paris', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'UTC'];
  }
}

export default function Impostazioni() {
  const repo = useRepo();
  const dati = useDati();
  const { impostazioni: imp, oggi, opzioni } = dati;
  const [, naviga] = useLocation();
  const [reset, setReset] = useState(false);
  const [demoInCorso, setDemoInCorso] = useState(false);
  const salva = (p: Partial<Imp>) => void repo.salvaImpostazioni(p);
  const haDemo = dati.task.some((t) => t.demo);
  const fineDopo = imp.fineGiornataMin > 0;

  const cambiaPromemoria = (chiave: 'mattina' | 'sera', p: Partial<Promemoria>) =>
    salva({ promemoria: { ...imp.promemoria, [chiave]: { ...imp.promemoria[chiave], ...p } } });

  const esportaCalendario = async () => {
    const ics = icsPromemoria(imp, { adesso: new Date(), url: location.origin + qui('/') });
    if (!ics) return;
    await salvaFile('passo-promemoria.ics', ics, 'text/calendar');
  };

  const esportaCsv = async () => {
    const tutto = await repo.esporta();
    const csv = csvLog(tutto.tabelle.log, tutto.tabelle.task, tutto.tabelle.aree, imp.fuso);
    const d = new Date();
    const nome = `passo-registro-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.csv`;
    const esito = await salvaFile(nome, csv, 'text/csv;charset=utf-8');
    if (esito !== 'annullato') mostraToast({ testo: `Esportati ${tutto.tabelle.log.length} eventi` });
  };

  const creaDemo = async () => {
    setDemoInCorso(true);
    try {
      const demo = generaDemo(oggi, opzioni);
      // Il diario vero non si tocca: la demo riempie solo i giorni senza nota.
      const giorniVeri = new Set(dati.diario.map((d) => d.giorno));
      demo.diario = demo.diario?.filter((d) => !giorniVeri.has(d.giorno));
      // Allenamento e alimentazione demo solo se non hai già una scheda vera, e mai sopra i tuoi giorni.
      const [schede, cibo, pesate] = await Promise.all([repo.schede(), repo.alimentazione(), repo.corpo()]);
      if (!schede.some((s) => s.attiva && !s.demo)) {
        const f = generaDemoFisico(oggi);
        const giorniCibo = new Set(cibo.filter((g) => !g.demo).map((g) => g.giorno));
        const giorniPeso = new Set(pesate.filter((g) => !g.demo).map((g) => g.giorno));
        demo.schede = f.schede;
        demo.allenamenti = f.allenamenti;
        demo.alimentazione = f.alimentazione.filter((g) => !giorniCibo.has(g.giorno));
        demo.corpo = f.corpo.filter((g) => !giorniPeso.has(g.giorno));
      }
      await repo.inserisciDemo(demo);
      mostraToast({ testo: '90 giorni di dati demo pronti. I traguardi che sblocchi così sono di prova.', durata: 4200 });
    } finally {
      setDemoInCorso(false);
    }
  };

  return (
    <div className="pb-8">
      <Intestazione titolo="Impostazioni" indietro={() => naviga('/altro')} />
      <div className="px-4">
        <Gruppo titolo="Tu">
          <label className="block px-4 py-3">
            <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Come ti chiamo?</span>
            <input className="campo" defaultValue={imp.nome ?? ''} maxLength={30} placeholder="Il tuo nome" onBlur={(e) => salva({ nome: e.target.value.trim() || undefined })} autoComplete="given-name" />
          </label>
        </Gruppo>

        <Gruppo titolo="Aspetto">
          <div className="px-4 py-3">
            <Segmentato<Tema>
              etichetta="Tema"
              valore={imp.tema}
              onCambia={(tema) => salva({ tema })}
              opzioni={[
                { valore: 'chiaro', testo: 'Chiaro' },
                { valore: 'scuro', testo: 'Scuro' },
                { valore: 'auto', testo: 'Automatico' },
              ]}
            />
          </div>
          <div className="px-4">
            <Interruttore etichetta="Frase del giorno" descrizione="In cima alla schermata Oggi" attivo={imp.mostraFrase} onCambia={(mostraFrase) => salva({ mostraFrase })} />
          </div>
          <div className="px-4">
            <Interruttore
              etichetta="Vibrazione"
              descrizione="Un piccolo tocco quando segni qualcosa"
              attivo={imp.vibrazione}
              onCambia={(vibrazione) => {
                impostaVibrazione(vibrazione);
                salva({ vibrazione });
              }}
            />
          </div>
        </Gruppo>

        <Gruppo
          titolo="La tua giornata"
          piede={
            fineDopo
              ? `Fino alle ${formatoOra(imp.fineGiornataMin)} quello che fai conta ancora per il giorno prima: se studi fino all'una, resta nella giornata giusta.`
              : 'La giornata finisce a mezzanotte.'
          }
        >
          <label className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="flex-1 text-[16px] font-medium">Finisce alle</span>
            <select className="campo w-auto py-2" value={imp.fineGiornataMin} onChange={(e) => salva({ fineGiornataMin: Number(e.target.value) })}>
              {ORE_FINE.map((m) => (
                <option key={m} value={m}>
                  {formatoOra(m)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="flex-1 text-[16px] font-medium">La settimana inizia</span>
            <div className="w-48">
              <Segmentato
                etichetta="Primo giorno della settimana"
                piccolo
                valore={String(imp.primoGiornoSettimana)}
                onCambia={(v) => salva({ primoGiornoSettimana: Number(v) as 1 | 7 })}
                opzioni={[
                  { valore: '1', testo: 'Lunedì' },
                  { valore: '7', testo: 'Domenica' },
                ]}
              />
            </div>
          </div>
          <label className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="flex-1 text-[16px] font-medium">Fuso orario</span>
            <select className="campo w-44 py-2" value={imp.fuso} onChange={(e) => salva({ fuso: e.target.value })}>
              {fusi().map((f) => (
                <option key={f} value={f}>
                  {f.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
        </Gruppo>

        <Gruppo titolo="Serie" piede="Un giorno tiene viva la serie se arrivi almeno a questa percentuale. Saltati e pause non contano: non la rompono.">
          <div className="flex min-h-16 items-center gap-3 px-4 py-2">
            <Voce nome="Soglia" unita="percentuale minima" />
            <Stepper compatto etichetta="soglia della serie in percentuale" valore={imp.sogliaSerie} min={30} max={100} passo={10} onCambia={(sogliaSerie) => salva({ sogliaSerie })} />
          </div>
        </Gruppo>

        <Gruppo titolo="Timer di studio">
          {(
            [
              ['lavoro', 'Concentrazione', 5, 90, 5],
              ['pausa', 'Pausa breve', 1, 30, 1],
              ['pausaLunga', 'Pausa lunga', 5, 60, 5],
            ] as const
          ).map(([k, nome, min, max, passo]) => (
            <div key={k} className="flex min-h-16 items-center gap-3 px-4 py-2">
              <Voce nome={nome} unita="minuti" />
              <Stepper compatto etichetta={`${nome} in minuti`} valore={imp.pomodoro[k]} min={min} max={max} passo={passo} onCambia={(v) => salva({ pomodoro: { ...imp.pomodoro, [k]: v } })} />
            </div>
          ))}
          <div className="flex min-h-16 items-center gap-3 px-4 py-2">
            <Voce nome="Pausa lunga ogni" unita="cicli di concentrazione" />
            <Stepper compatto etichetta="cicli prima della pausa lunga" valore={imp.pomodoro.cicli} min={2} max={8} onCambia={(cicli) => salva({ pomodoro: { ...imp.pomodoro, cicli } })} />
          </div>
        </Gruppo>

        <Gruppo
          titolo="Promemoria"
          piede={
            <>
              Dentro l'app trovi un invito all'ora giusta. Perché suoni anche ad app chiusa, aggiungili al calendario.{' '}
              <details className="mt-1 inline">
                <summary className="inline cursor-pointer font-semibold text-inchiostro underline underline-offset-2">Perché?</summary>
                <span className="mt-1 block">
                  Passo vive solo sul tuo telefono, senza server: su iPhone un'app web non può mandare notifiche quando è chiusa. Un evento ricorrente nel calendario invece suona da solo. Scarica il file, aprilo e tocca «Aggiungi tutti».
                </span>
              </details>
            </>
          }
        >
          {(
            [
              ['mattina', 'Mattina', 'Cosa fare oggi'],
              ['sera', 'Sera', 'Segnare e scrivere una riga'],
            ] as const
          ).map(([k, nome, descr]) => (
            <div key={k} className="flex min-h-16 items-center gap-3 px-4 py-2">
              <div className="flex-1">
                <Interruttore etichetta={nome} descrizione={descr} attivo={imp.promemoria[k].attivo} onCambia={(attivo) => cambiaPromemoria(k, { attivo })} />
              </div>
              <CampoOra
                etichetta={`Ora del promemoria di ${nome.toLowerCase()}`}
                disabled={!imp.promemoria[k].attivo}
                valore={imp.promemoria[k].ora}
                onCambia={(ora) => cambiaPromemoria(k, { ora })}
              />
            </div>
          ))}
          <Riga
            icona={<Icona nome="calendarioPiu" />}
            titolo="Aggiungi al calendario"
            sotto={imp.promemoria.mattina.attivo || imp.promemoria.sera.attivo ? 'Un file .ics con gli orari scelti' : 'Attiva almeno un promemoria'}
            onClick={imp.promemoria.mattina.attivo || imp.promemoria.sera.attivo ? () => void esportaCalendario() : undefined}
          />
        </Gruppo>

        <Gruppo titolo="I tuoi dati" piede="Tutto resta su questo dispositivo. Il backup è l'unico modo per portarlo su un altro telefono.">
          <Riga icona={<Icona nome="scudo" />} titolo="Backup e ripristino" sotto="Esporta o importa tutto in un file" href="/altro/backup" />
          <Riga icona={<Icona nome="scarica" />} titolo="Esporta il registro in CSV" sotto="Ogni evento, da aprire con Excel o Numbers" onClick={() => void esportaCsv()} />
        </Gruppo>

        <Gruppo
          titolo="Dati demo"
          piede="Per provare statistiche, storico e traguardi senza aspettare: 90 giorni inventati, marcati come demo. Si cancellano in blocco senza toccare i tuoi dati."
        >
          {haDemo ? (
            <Riga icona={<Icona nome="cestino" />} titolo="Elimina i dati demo" onClick={() => void repo.eliminaDemo().then(() => mostraToast({ testo: 'Dati demo eliminati' }))} pericolo />
          ) : (
            <Riga icona={<Icona nome="stella" />} titolo={demoInCorso ? 'Preparo i dati…' : 'Genera dati demo'} sotto="10 task, 90 giorni, note e sessioni di studio" onClick={demoInCorso ? undefined : () => void creaDemo()} />
          )}
        </Gruppo>

        <Gruppo titolo="Zona pericolosa">
          <Riga icona={<Icona nome="cestino" />} titolo="Cancella tutto" sotto="Task, storico, diario, impostazioni" onClick={() => setReset(true)} pericolo />
        </Gruppo>

        <p className="px-2 text-center text-[13px] text-tenue">Passo {__VERSIONE__}</p>
      </div>

      <Foglio aperto={reset} onChiudi={() => setReset(false)} titolo="Cancellare tutto?">
        {reset && (
          <Reset
            onEsporta={() => naviga('/altro/backup')}
            onConferma={async () => {
              await repo.resetTotale();
              setReset(false);
              naviga('/');
            }}
          />
        )}
      </Foglio>
    </div>
  );
}

function Voce({ nome, unita }: { nome: string; unita: string }) {
  return (
    <span className="min-w-0 flex-1 leading-tight">
      <span className="block text-[16px] font-medium">{nome}</span>
      <span className="text-[13.5px] text-tenue">{unita}</span>
    </span>
  );
}

function Reset({ onConferma, onEsporta }: { onConferma: () => Promise<void>; onEsporta: () => void }) {
  const [testo, setTesto] = useState('');
  const ok = testo.trim() === 'ELIMINA';
  return (
    <div className="space-y-4 pb-2">
      <p className="text-[15.5px] leading-relaxed">
        Spariscono tutti i task, lo storico, il diario, gli argomenti e le impostazioni. <b>Non si può annullare.</b> Se c'è anche solo una possibilità che ti servano, fai prima un backup.
      </p>
      <Pulsante variante="secondario" pieno icona="scarica" onClick={onEsporta}>
        Prima fai un backup
      </Pulsante>
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Per confermare scrivi ELIMINA</span>
        <input className="campo" value={testo} onChange={(e) => setTesto(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
      </label>
      <Pulsante variante="pericolo" pieno disabled={!ok} onClick={() => void onConferma()}>
        Cancella tutto
      </Pulsante>
    </div>
  );
}
