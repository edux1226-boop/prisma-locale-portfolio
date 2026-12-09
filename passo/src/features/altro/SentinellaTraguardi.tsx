import { useEffect, useRef } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { creaIndice } from '../../domain/piano';
import { statoTraguardi } from '../../domain/traguardi';
import type { TraguardoSbloccato } from '../../domain/tipi';
import { lanciaCoriandoli } from '../../ui/Coriandoli';
import { vibra } from '../../ui/feedback';
import { mostraToast } from '../../ui/toast';

const vero = <T extends { demo?: boolean }>(x: T) => !x.demo;

/**
 * Non disegna niente: guarda i dati e registra i traguardi una volta sola.
 * - Quelli raggiunti con i soli dati veri si festeggiano (e prendono il posto di un eventuale sblocco demo).
 * - Quelli raggiunti solo grazie ai dati demo si registrano in silenzio, marcati demo: spariscono con loro.
 */
export function SentinellaTraguardi() {
  const repo = useRepo();
  const { indice, oggi, aree, diario, sessioni, argomenti, impostazioni, traguardi, task, log, eccezioni, pause, opzioni } = useDati();
  const inCorso = useRef(new Set<string>());

  useEffect(() => {
    // Dopo il tocco, non durante: il calcolo scorre tutti i giorni.
    const id = window.setTimeout(() => {
      const salvati = new Map(traguardi.map((t) => [t.id, t]));
      const conDemo = task.some((t) => t.demo);
      const ixVero = conDemo
        ? creaIndice({ task: task.filter(vero), aree, log: log.filter(vero), eccezioni: eccezioni.filter(vero), pause: pause.filter(vero), diario: diario.filter(vero), opzioni })
        : indice;
      const reali = statoTraguardi({ ix: ixVero, oggi, aree, diario: diario.filter(vero), sessioni: sessioni.filter(vero), argomenti: argomenti.filter(vero), imp: impostazioni });
      const realiPresi = new Set(reali.filter((t) => t.raggiunto).map((t) => t.id));
      const nuoviVeri = reali.filter((t) => t.raggiunto && (!salvati.has(t.id) || salvati.get(t.id)!.demo) && !inCorso.current.has(t.id));
      const nuoviDemo = conDemo
        ? statoTraguardi({ ix: indice, oggi, aree, diario, sessioni, argomenti, imp: impostazioni }).filter(
            (t) => t.raggiunto && !realiPresi.has(t.id) && !salvati.has(t.id) && !inCorso.current.has(t.id),
          )
        : [];
      if (nuoviVeri.length === 0 && nuoviDemo.length === 0) return;

      const adesso = new Date().toISOString();
      const righe: TraguardoSbloccato[] = [
        ...nuoviVeri.map((t) => ({ id: t.id, sbloccatoIl: adesso, giorno: oggi })),
        ...nuoviDemo.map((t) => ({ id: t.id, sbloccatoIl: adesso, giorno: oggi, demo: true })),
      ];
      righe.forEach((r) => inCorso.current.add(r.id));
      void repo.sbloccaTraguardi(righe).finally(() => righe.forEach((r) => inCorso.current.delete(r.id)));

      if (nuoviVeri.length === 0) return;
      if (nuoviVeri.length <= 2) {
        const t = nuoviVeri[nuoviVeri.length - 1]!;
        vibra('successo');
        lanciaCoriandoli();
        mostraToast({ testo: `🏅 ${t.festa}`, durata: 4200 });
      } else {
        // Dopo un import: un messaggio solo, niente pioggia di coriandoli.
        mostraToast({ testo: `🏅 ${nuoviVeri.length} traguardi: li trovi in Altro`, durata: 3600 });
      }
    }, 900);
    return () => window.clearTimeout(id);
  }, [repo, indice, oggi, aree, diario, sessioni, argomenti, impostazioni, traguardi, task, log, eccezioni, pause, opzioni]);

  return null;
}
