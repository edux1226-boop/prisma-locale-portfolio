import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useDati, useRepo } from '../data/RepoProvider';
import { suErroreDati } from '../data/repository';
import { Oggi } from '../features/oggi/Oggi';
import { Onboarding } from '../features/onboarding/Onboarding';
import { esportaBackup } from '../features/altro/file';
import { CoriandoliHost } from '../ui/Coriandoli';
import { impostaVibrazione } from '../ui/feedback';
import { Icona, type NomeIcona } from '../ui/Icona';
import { ToastHost } from '../ui/toast';
import { useTema } from './tema';
import { SentinellaTraguardi } from '../features/altro/SentinellaTraguardi';
import { SentinellaTimer } from '../features/curiosita/SentinellaTimer';
import { percorsoInterno, qui } from './percorso';

const Storico = lazy(() => import('../features/storico/Storico'));
const Statistiche = lazy(() => import('../features/statistiche/Statistiche'));
const Curiosita = lazy(() => import('../features/curiosita/Curiosita'));
const Altro = lazy(() => import('../features/altro/Altro'));
const Fisico = lazy(() => import('../features/fisico/Fisico'));

const TAB: Array<{ href: string; nome: string; icona: NomeIcona }> = [
  { href: '/', nome: 'Oggi', icona: 'oggi' },
  { href: '/storico', nome: 'Storico', icona: 'storico' },
  { href: '/statistiche', nome: 'Statistiche', icona: 'statistiche' },
  { href: '/curiosita', nome: 'Curiosità', icona: 'curiosita' },
  { href: '/fisico', nome: 'Fisico', icona: 'manubrio' },
  { href: '/altro', nome: 'Altro', icona: 'altro' },
];

function TabBar() {
  const [loc, naviga] = useLocation();
  const attiva = (href: string) => (href === '/' ? loc === '/' : loc.startsWith(href));
  return (
    <nav
      aria-label="Sezioni"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-filo/80 bg-[var(--vetro)] backdrop-blur-xl backdrop-saturate-150"
      style={{ paddingBottom: 'var(--sicura-basso)' }}
    >
      <ul className="mx-auto flex h-[var(--altezza-tab)] max-w-lg">
        {TAB.map((t) => {
          const on = attiva(t.href);
          return (
            <li key={t.href} className="min-w-0 flex-1">
              <a
                href={qui(t.href)}
                onClick={(e) => {
                  e.preventDefault();
                  if (loc === t.href) window.scrollTo({ top: 0, behavior: 'smooth' });
                  else naviga(t.href);
                }}
                aria-current={on ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold max-[359px]:text-[10px] max-[359px]:tracking-tight transition-colors ${on ? 'text-inchiostro' : 'text-tenue'}`}
              >
                <span className={`grid h-8 w-full max-w-14 place-items-center rounded-full transition-colors duration-200 ${on ? 'bg-superficie-2' : ''}`}>
                  <Icona nome={t.icona} dimensione={23} tratto={on ? 2.1 : 1.8} />
                </span>
                {t.nome}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function AvvisoErroreDati() {
  const repo = useRepo();
  const [errore, setErrore] = useState(false);
  useEffect(() => suErroreDati(() => setErrore(true)), []);
  if (!errore) return null;
  return (
    <div role="alert" className="fixed inset-x-3 z-50 rounded-2xl bg-errore p-4 text-white shadow-lg" style={{ top: 'calc(8px + var(--sicura-alto))' }}>
      <p className="font-semibold">Non sono riuscito a salvare l'ultima modifica.</p>
      <p className="mt-1 text-[14.5px] opacity-90">Lo spazio potrebbe essere pieno o il browser potrebbe aver bloccato il salvataggio. Salva subito un backup dei tuoi dati.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void esportaBackup(repo)} className="min-h-11 rounded-xl bg-white px-4 font-semibold text-errore">
          Salva un backup
        </button>
        <button type="button" onClick={() => setErrore(false)} className="min-h-11 rounded-xl px-4 font-semibold">
          Chiudi
        </button>
      </div>
    </div>
  );
}

function AvvisoAggiornamento() {
  const {
    needRefresh: [aggiornamento, setAggiornamento],
    updateServiceWorker,
  } = useRegisterSW();
  if (!aggiornamento) return null;
  return (
    <div className="fixed inset-x-3 z-50 flex items-center gap-3 rounded-2xl bg-inchiostro p-3 pl-4 text-fondo shadow-lg" style={{ top: 'calc(8px + var(--sicura-alto))' }} role="status">
      <span className="flex-1 text-[15px]">C'è una nuova versione di Passo.</span>
      <button type="button" onClick={() => setAggiornamento(false)} className="min-h-11 rounded-xl px-3 text-[15px] opacity-80">
        Dopo
      </button>
      <button type="button" onClick={() => void updateServiceWorker(true)} className="min-h-11 rounded-xl bg-fondo px-4 text-[15px] font-semibold text-inchiostro">
        Aggiorna
      </button>
    </div>
  );
}

function Pagina({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>;
}

/** I link interni (<a href="/...">) navigano senza ricaricare la pagina. */
function useLinkInterni(naviga: (to: string) => void) {
  useEffect(() => {
    const suClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      const percorso = url.origin === location.origin ? percorsoInterno(url.pathname) : null;
      if (percorso === null) return;
      e.preventDefault();
      naviga(percorso + url.search);
    };
    document.addEventListener('click', suClick);
    return () => document.removeEventListener('click', suClick);
  }, [naviga]);
}

export function App() {
  const { impostazioni } = useDati();
  const repo = useRepo();
  const [loc, naviga] = useLocation();
  useLinkInterni(naviga);
  useTema(impostazioni.tema);
  useEffect(() => {
    impostaVibrazione(impostazioni.vibrazione);
  }, [impostazioni.vibrazione]);
  useEffect(() => {
    if (impostazioni.persistenzaChiesta) return;
    void repo.chiediPersistenza().then(() => repo.salvaImpostazioni({ persistenzaChiesta: true }));
  }, [repo, impostazioni.persistenzaChiesta]);
  useEffect(() => {
    // Niente valore di ritorno: nei browser recenti scrollTo restituisce una Promise.
    window.scrollTo(0, 0);
  }, [loc]);

  if (!impostazioni.onboardingFatto) {
    return (
      <>
        <Onboarding />
        <ToastHost />
      </>
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-lg" style={{ paddingTop: 'var(--sicura-alto)', paddingBottom: 'calc(var(--altezza-tab) + var(--sicura-basso) + 24px)' }}>
      <main id="contenuto">
        <Switch>
          <Route path="/" component={Oggi} />
          <Route path="/storico/*?">
            <Pagina>
              <Storico />
            </Pagina>
          </Route>
          <Route path="/statistiche/*?">
            <Pagina>
              <Statistiche />
            </Pagina>
          </Route>
          <Route path="/curiosita/*?">
            <Pagina>
              <Curiosita />
            </Pagina>
          </Route>
          <Route path="/fisico/*?">
            <Pagina>
              <Fisico />
            </Pagina>
          </Route>
          <Route path="/altro/*?">
            <Pagina>
              <Altro />
            </Pagina>
          </Route>
          <Route>
            <Oggi />
          </Route>
        </Switch>
      </main>
      <TabBar />
      <ToastHost />
      <CoriandoliHost />
      <AvvisoErroreDati />
      <AvvisoAggiornamento />
      <SentinellaTraguardi />
      <SentinellaTimer />
    </div>
  );
}
