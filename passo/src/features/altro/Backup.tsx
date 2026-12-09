import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { validaBackup, type EsitoValidazione } from '../../domain/backup';
import { differenzaGiorni, giornoADate, giornoLogico } from '../../domain/giorno';
import { Interruttore, Intestazione, Pulsante } from '../../ui/base';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { esportaBackup } from './file';

const dataOra = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : format(d, "d MMMM yyyy 'alle' HH:mm", { locale: it });
};

export default function Backup() {
  const repo = useRepo();
  const { impostazioni, oggi, task, log, diario } = useDati();
  const [, naviga] = useLocation();
  const input = useRef<HTMLInputElement>(null);
  const [esito, setEsito] = useState<EsitoValidazione | null>(null);
  const [nomeFile, setNomeFile] = useState('');
  const [copiaPrima, setCopiaPrima] = useState(true);
  const [lavoro, setLavoro] = useState(false);

  const ultimo = impostazioni.ultimoBackup;
  const giorni = ultimo ? Math.max(0, differenzaGiorni(giornoLogico(new Date(ultimo), impostazioni), oggi)) : null;

  const esporta = async () => {
    setLavoro(true);
    try {
      if (await esportaBackup(repo)) mostraToast({ testo: 'Backup salvato. Tienilo in un posto che non sia solo questo telefono', durata: 4200 });
    } finally {
      setLavoro(false);
    }
  };

  const scegli = async (f: File | undefined) => {
    if (!f) return;
    setNomeFile(f.name);
    if (f.size > 50 * 1024 * 1024) {
      setEsito({ ok: false, errore: 'Il file è troppo grande per essere un backup di Passo.' });
      return;
    }
    setEsito(validaBackup(await f.text()));
  };

  const ripristina = async () => {
    if (!esito?.ok) return;
    setLavoro(true);
    try {
      // Una copia di sicurezza di quello che c'è adesso, prima di sostituirlo.
      if (copiaPrima && task.length + log.length + diario.length > 0) {
        const salvato = await esportaBackup(repo);
        if (!salvato) {
          mostraToast({ testo: 'Copia di sicurezza annullata: non ho sostituito niente' });
          return;
        }
      }
      await repo.importa(esito.dati);
      mostraToast({ testo: 'Backup ripristinato', durata: 3000 });
      naviga('/');
    } catch {
      mostraToast({ testo: 'Il ripristino non è riuscito: i tuoi dati di prima sono ancora qui' });
    } finally {
      setLavoro(false);
    }
  };

  const a = esito?.ok ? esito.anteprima : null;
  const righe = a
    ? [
        ['Task', a.conteggi.task],
        ['Completamenti', a.completamenti],
        ['Note del diario', a.conteggi.diario],
        ['Argomenti di Curiosità', a.conteggi.argomenti],
        ['Pause', a.conteggi.pause],
        ['Frasi tue', a.conteggi.frasi],
      ]
    : [];

  return (
    <div className="pb-8">
      <Intestazione titolo="Backup e ripristino" indietro={() => naviga('/altro')} />
      <div className="space-y-6 px-4">
        <p className="px-1 text-[15px] leading-relaxed text-tenue">
          Passo tiene tutto su questo telefono, senza account. Il backup è un file con tutti i tuoi dati: salvalo su iCloud Drive o Google Drive, o mandatelo per email. Se cambi telefono, lo apri da qui.
        </p>

        <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
          <div className="flex items-center gap-3">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${giorni !== null && giorni <= 7 ? 'bg-inchiostro text-fondo' : 'bg-superficie-2'}`}>
              <Icona nome="scudo" dimensione={20} />
            </span>
            <p className="min-w-0 flex-1 text-[15px] leading-snug">
              {ultimo ? (
                <>
                  <span className="block font-semibold">{giorni === 0 ? 'Ultimo backup oggi' : `Ultimo backup ${giorni} ${giorni === 1 ? 'giorno' : 'giorni'} fa`}</span>
                  <span className="text-[13.5px] text-tenue">{dataOra(ultimo)}</span>
                </>
              ) : (
                <>
                  <span className="block font-semibold">Nessun backup ancora</span>
                  <span className="text-[13.5px] text-tenue">Fallo adesso: ci vogliono due tocchi.</span>
                </>
              )}
            </p>
          </div>
          <Pulsante pieno className="mt-4" icona="scarica" disabled={lavoro} onClick={() => void esporta()}>
            Salva un backup
          </Pulsante>
          <p className="mt-2.5 text-[13px] leading-snug text-tenue">Un consiglio: uno a settimana. Se passano più di 7 giorni, Passo te lo ricorda in Oggi.</p>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Ripristina da un file</h2>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void scegli(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!esito ? (
            <>
              <Pulsante pieno variante="secondario" icona="carica" onClick={() => input.current?.click()}>
                Scegli il file di backup
              </Pulsante>
              <p className="mt-2 px-1 text-[13px] leading-snug text-tenue">Prima di sostituire qualcosa ti faccio vedere cosa c'è dentro.</p>
            </>
          ) : !esito.ok ? (
            <div className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
              <p className="flex items-start gap-2 text-[15px] leading-snug font-semibold text-errore">
                <Icona nome="info" dimensione={19} className="mt-px shrink-0" />
                {esito.errore}
              </p>
              <p className="mt-1 text-[13.5px] text-tenue">{nomeFile}</p>
              <Pulsante pieno variante="secondario" className="mt-3" onClick={() => input.current?.click()}>
                Scegli un altro file
              </Pulsante>
            </div>
          ) : (
            <div className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
              <p className="text-[16px] font-bold">Backup {esito.anteprima.esportatoIl && dataOra(esito.anteprima.esportatoIl) ? `del ${dataOra(esito.anteprima.esportatoIl)}` : 'senza data'}</p>
              <p className="text-[13.5px] break-all text-tenue">{nomeFile}</p>
              {a?.primoGiorno && a.ultimoGiorno && (
                <p className="mt-2 text-[14.5px]">
                  Storico dal {format(giornoADate(a.primoGiorno), 'd MMM yyyy', { locale: it })} al {format(giornoADate(a.ultimoGiorno), 'd MMM yyyy', { locale: it })}
                </p>
              )}
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[14.5px]">
                {righe.map(([n, v]) => (
                  <div key={n} className="flex justify-between gap-2">
                    <dt className="text-tenue">{n}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              {esito.avvisi.map((x) => (
                <p key={x} className="mt-3 text-[13.5px] leading-snug text-tenue">
                  {x}
                </p>
              ))}
              <div className="mt-4 rounded-2xl bg-superficie-2 p-3.5 text-[14.5px] leading-snug">
                <span className="font-semibold">Sostituisce tutti i dati di questo telefono.</span> Task, storico, diario e impostazioni diventano quelli del backup.
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex-1 text-[14.5px] leading-snug">Prima salva una copia di quello che c'è ora</span>
                <Interruttore attivo={copiaPrima} onCambia={setCopiaPrima} etichetta="Salva prima una copia dei dati attuali" />
              </div>
              <div className="mt-4 flex gap-2">
                <Pulsante variante="secondario" className="flex-1" onClick={() => setEsito(null)} disabled={lavoro}>
                  Annulla
                </Pulsante>
                <Pulsante variante="pericolo" className="flex-1" onClick={() => void ripristina()} disabled={lavoro}>
                  Ripristina
                </Pulsante>
              </div>
            </div>
          )}
        </section>

        <section className="px-1 text-[13.5px] leading-relaxed text-tenue">
          <h2 className="mb-1 text-[15px] font-semibold text-inchiostro">Dove finisce il file</h2>
          <p>Su iPhone si apre il foglio di condivisione: scegli «Salva su File» e poi iCloud Drive. Su Android e computer il file va nei Download.</p>
        </section>
      </div>
    </div>
  );
}
