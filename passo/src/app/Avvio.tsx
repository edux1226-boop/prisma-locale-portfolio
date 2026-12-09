import { LazyMotion, domMax, MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { DexieRepository } from '../data/dexie/DexieRepository';
import { DatiProvider } from '../data/RepoProvider';
import { App } from './App';
import { salvaFile } from '../features/altro/file';

type Stato = { tipo: 'apertura' } | { tipo: 'pronto'; repo: DexieRepository } | { tipo: 'errore'; messaggio: string };

function descriviErrore(e: unknown): string {
  const nome = (e as { name?: string })?.name ?? '';
  if (nome === 'MissingAPIError' || typeof indexedDB === 'undefined')
    return 'Questo browser non permette di salvare dati (succede in navigazione privata o con alcune impostazioni di privacy).';
  if (nome === 'QuotaExceededError') return 'Lo spazio di archiviazione del telefono è pieno.';
  if (nome === 'VersionError') return 'I dati sono stati salvati da una versione più nuova di Passo. Ricarica la pagina per aggiornare l\'app.';
  return `Il database del browser non risponde (${nome || 'errore sconosciuto'}).`;
}

export function Avvio() {
  const [stato, setStato] = useState<Stato>({ tipo: 'apertura' });
  const [tentativo, setTentativo] = useState(0);

  useEffect(() => {
    let vivo = true;
    const repo = new DexieRepository();
    repo
      .apri()
      .then(() => vivo && setStato({ tipo: 'pronto', repo }))
      .catch((e: unknown) => {
        console.error(e);
        if (vivo) setStato({ tipo: 'errore', messaggio: descriviErrore(e) });
      });
    return () => {
      vivo = false;
    };
  }, [tentativo]);

  if (stato.tipo === 'errore') return <ErroreDatabase messaggio={stato.messaggio} onRiprova={() => setTentativo((t) => t + 1)} />;
  if (stato.tipo === 'apertura') return <Caricamento />;
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domMax} strict>
        <DatiProvider repo={stato.repo} attesa={<Caricamento />}>
          <App />
        </DatiProvider>
      </LazyMotion>
    </MotionConfig>
  );
}

function Caricamento() {
  return <div className="min-h-dvh bg-fondo" aria-busy="true" aria-label="Caricamento" />;
}

/** Schermata d'emergenza: spiega cosa succede e prova comunque a salvare i dati. */
function ErroreDatabase({ messaggio, onRiprova }: { messaggio: string; onRiprova: () => void }) {
  const [esito, setEsito] = useState<string | null>(null);
  const esportaGrezzo = async () => {
    try {
      const repo = new DexieRepository();
      await repo.apri();
      const dati = await repo.esporta();
      await salvaFile(`passo-emergenza-${Date.now()}.json`, JSON.stringify(dati), 'application/json');
      setEsito('Backup salvato. Tienilo da parte: potrai importarlo da Altro → Backup.');
    } catch {
      setEsito('Non sono riuscito a leggere i dati. Non cancellare i dati del sito dal browser e riprova più tardi.');
    }
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-6 py-10" style={{ paddingTop: 'calc(40px + var(--sicura-alto))' }}>
      <div className="text-[44px]" aria-hidden="true">⚠️</div>
      <h1 className="titolo-display text-[30px]">Non riesco ad aprire i tuoi dati</h1>
      <p className="text-[16px] leading-relaxed text-tenue">{messaggio}</p>
      <p className="text-[16px] leading-relaxed text-tenue">Niente è stato cancellato. Prova a riaprire l'app; se non funziona, prova a salvare un backup.</p>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={onRiprova} className="min-h-12 rounded-2xl bg-inchiostro px-5 font-semibold text-fondo">
          Riprova
        </button>
        <button type="button" onClick={() => void esportaGrezzo()} className="min-h-12 rounded-2xl bg-superficie-2 px-5 font-semibold">
          Prova a salvare un backup
        </button>
      </div>
      {esito && <p className="rounded-2xl bg-superficie p-4 text-[15px]" role="status">{esito}</p>}
    </main>
  );
}
