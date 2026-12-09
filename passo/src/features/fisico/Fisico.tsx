import { lazy, Suspense } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { Intestazione, Segmentato } from '../../ui/base';
import { Allenamento } from './Allenamento';

const Alimentazione = lazy(() => import('./Alimentazione'));
const Seduta = lazy(() => import('./Seduta'));
const SchedaCompleta = lazy(() => import('./SchedaCompleta'));
const Progressi = lazy(() => import('./Progressi'));
const Profilo = lazy(() => import('./Profilo'));

export function TestataFisico({ sezione }: { sezione: 'allenamento' | 'alimentazione' }) {
  const [, naviga] = useLocation();
  return (
    <>
      <Intestazione titolo="Fisico" sotto="Sei mesi per arrivare all'estate in forma" />
      <div className="px-4 pb-4">
        <Segmentato
          etichetta="Sezione"
          valore={sezione}
          onCambia={(v) => naviga(v === 'allenamento' ? '/fisico' : '/fisico/alimentazione')}
          opzioni={[
            { valore: 'allenamento', testo: 'Allenamento' },
            { valore: 'alimentazione', testo: 'Alimentazione' },
          ]}
        />
      </div>
    </>
  );
}

export default function Fisico() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Switch>
        <Route path="/fisico/alimentazione" component={Alimentazione} />
        <Route path="/fisico/seduta/:id">{(p) => <Seduta id={p.id} />}</Route>
        <Route path="/fisico/scheda" component={SchedaCompleta} />
        <Route path="/fisico/progressi/:chiave">{(p) => <Progressi chiave={decodeURIComponent(p.chiave)} />}</Route>
        <Route path="/fisico/progressi">{() => <Progressi />}</Route>
        <Route path="/fisico/profilo" component={Profilo} />
        <Route component={Allenamento} />
      </Switch>
    </Suspense>
  );
}
