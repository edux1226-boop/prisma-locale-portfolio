import { lazy, Suspense } from 'react';
import { Route, Switch } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import { differenzaGiorni, giornoLogico } from '../../domain/giorno';
import { Gruppo, Intestazione, Riga } from '../../ui/base';
import { Icona } from '../../ui/Icona';
import { ElencoTask } from '../task/ElencoTask';

const Impostazioni = lazy(() => import('./Impostazioni'));
const GestioneAree = lazy(() => import('./GestioneAree'));
const Backup = lazy(() => import('./Backup'));
const Traguardi = lazy(() => import('./Traguardi'));
const Frasi = lazy(() => import('./Frasi'));
const Pause = lazy(() => import('./Pause'));

function Menu() {
  const { task, traguardi, impostazioni, oggi } = useDati();
  const attivi = task.filter((t) => !t.archiviato).length;
  const giorniBackup = impostazioni.ultimoBackup ? Math.max(0, differenzaGiorni(giornoLogico(new Date(impostazioni.ultimoBackup), impostazioni), oggi)) : null;
  return (
    <div>
      <Intestazione titolo="Altro" />
      <div className="px-4">
        <Gruppo>
          <Riga icona={<Icona nome="calendarioPiu" />} titolo="I tuoi task" sotto={`${attivi} attivi, template e archivio`} href="/altro/task" />
          <Riga icona={<Icona nome="coppa" />} titolo="Traguardi" sotto={traguardi.length === 1 ? "1 sbloccato" : `${traguardi.length} sbloccati`} href="/altro/traguardi" />
          <Riga icona={<Icona nome="virgolette" />} titolo="Frasi" sotto="Preferite e le tue" href="/altro/frasi" />
          <Riga icona={<Icona nome="pausa" />} titolo="Giorni di pausa" sotto="Vacanza, malattia: la serie non si rompe" href="/altro/pause" />
        </Gruppo>
        <Gruppo>
          <Riga icona={<Icona nome="ingranaggio" />} titolo="Impostazioni" sotto="Tema, giornata, promemoria, dati demo" href="/altro/impostazioni" />
          <Riga icona={<Icona nome="modello" />} titolo="Aree" sotto="Nomi, emoji, colori e ordine" href="/altro/aree" />
          <Riga
            icona={<Icona nome="scudo" />}
            titolo="Backup e ripristino"
            sotto={giorniBackup === null ? 'Nessun backup ancora' : giorniBackup === 0 ? 'Ultimo backup oggi' : `Ultimo backup ${giorniBackup} ${giorniBackup === 1 ? 'giorno' : 'giorni'} fa`}
            href="/altro/backup"
          />
        </Gruppo>
        <p className="px-2 pt-2 pb-6 text-center text-[13px] text-tenue">Passo · i tuoi dati restano su questo dispositivo</p>
      </div>
    </div>
  );
}

export default function Altro() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Switch>
        <Route path="/altro/task" component={ElencoTask} />
        <Route path="/altro/impostazioni" component={Impostazioni} />
        <Route path="/altro/aree" component={GestioneAree} />
        <Route path="/altro/backup" component={Backup} />
        <Route path="/altro/traguardi" component={Traguardi} />
        <Route path="/altro/frasi" component={Frasi} />
        <Route path="/altro/pause" component={Pause} />
        <Route component={Menu} />
      </Switch>
    </Suspense>
  );
}
