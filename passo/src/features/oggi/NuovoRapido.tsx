import { useState } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Task } from '../../domain/tipi';
import { Pulsante, Segmentato } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { ChipArea, type BozzaTask } from '../task/EditorTask';

const CHIAVE_AREA = 'passo:ultima-area';

/** Aggiunta al volo: scrivi, (area già scelta), Aggiungi. */
export function NuovoRapido({
  aperto,
  onChiudi,
  giorno,
  onAltreOpzioni,
  onTemplate,
}: {
  aperto: boolean;
  onChiudi: () => void;
  giorno: string;
  onAltreOpzioni: (b: BozzaTask) => void;
  /** Se ci sono template salvati: apre la scelta del template di giornata. */
  onTemplate?: () => void;
}) {
  return (
    <Foglio aperto={aperto} onChiudi={onChiudi} titolo="Nuovo task">
      {aperto && <Modulo giorno={giorno} onChiudi={onChiudi} onAltreOpzioni={onAltreOpzioni} />}
      {aperto && onTemplate && (
        <button type="button" onClick={onTemplate} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl bg-superficie-2 px-4 text-left text-[15px] font-semibold active:bg-filo">
          <Icona nome="modello" dimensione={19} />
          <span className="flex-1">Applica un template di giornata</span>
          <Icona nome="destra" dimensione={17} className="text-tenue" />
        </button>
      )}
    </Foglio>
  );
}

function Modulo({ giorno, onChiudi, onAltreOpzioni }: { giorno: string; onChiudi: () => void; onAltreOpzioni: (b: BozzaTask) => void }) {
  const repo = useRepo();
  const { aree, task, oggi } = useDati();
  const attive = aree.filter((a) => !a.archiviata);
  const [titolo, setTitolo] = useState('');
  const [areaId, setAreaId] = useState(() => {
    const ultima = localStorage.getItem(CHIAVE_AREA);
    return attive.find((a) => a.id === ultima)?.id ?? attive[0]?.id ?? '';
  });
  const [quando, setQuando] = useState<'giorno' | 'sempre'>('giorno');
  const etichettaGiorno = giorno === oggi ? 'Solo oggi' : 'Solo domani';

  async function aggiungi() {
    const t = titolo.trim();
    if (!t || !areaId) return;
    const adesso = adessoIso();
    const nuovo: Task = {
      id: nuovoId(),
      titolo: t,
      areaId,
      tipo: 'check',
      passo: 1,
      priorita: 2,
      essenziale: false,
      ordine: Math.max(0, ...task.map((x) => x.ordine)) + 1,
      archiviato: false,
      creatoIl: adesso,
      aggiornatoIl: adesso,
      revisioni: [{ dal: giorno, ricorrenza: quando === 'giorno' ? { tipo: 'una-volta', data: giorno } : { tipo: 'ogni-giorno' }, obiettivo: 1 }],
    };
    await repo.salvaTask(nuovo);
    localStorage.setItem(CHIAVE_AREA, areaId);
    mostraToast({
      testo: `«${t}» aggiunto`,
      annulla: () => repo.salvaTask({ ...nuovo, archiviato: true, archiviatoIl: nuovo.revisioni[0]!.dal }),
    });
    onChiudi();
  }

  return (
    <form
      className="space-y-5 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        void aggiungi();
      }}
    >
      <input
        data-autofocus
        className="campo text-[18px]"
        placeholder="Cosa vuoi fare?"
        value={titolo}
        maxLength={80}
        onChange={(e) => setTitolo(e.target.value)}
        enterKeyHint="done"
        autoComplete="off"
        aria-label="Cosa vuoi fare"
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Area">
        {attive.map((a) => (
          <ChipArea key={a.id} area={a} attivo={a.id === areaId} onClick={() => setAreaId(a.id)} />
        ))}
      </div>
      <Segmentato
        etichetta="Quando"
        valore={quando}
        onCambia={setQuando}
        opzioni={[
          { valore: 'giorno', testo: etichettaGiorno },
          { valore: 'sempre', testo: 'Ogni giorno' },
        ]}
      />
      <div className="flex gap-2">
        <Pulsante variante="secondario" className="flex-1" onClick={() => onAltreOpzioni({ titolo, areaId, dal: giorno, ricorrenza: quando === 'giorno' ? { tipo: 'una-volta', data: giorno } : { tipo: 'ogni-giorno' } })}>
          Più opzioni
        </Pulsante>
        <Pulsante type="submit" className="flex-[1.4]" disabled={!titolo.trim()}>
          Aggiungi
        </Pulsante>
      </div>
    </form>
  );
}
