import { useState } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Task } from '../../domain/tipi';
import { Pulsante, Segmentato } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { mostraToast } from '../../ui/toast';
import { ChipArea, type BozzaTask } from '../task/EditorTask';

const CHIAVE_AREA = 'passo:ultima-area';

/** Aggiunta al volo: scrivi, (area già scelta), Aggiungi. */
export function NuovoRapido({
  aperto,
  onChiudi,
  giorno,
  onAltreOpzioni,
}: {
  aperto: boolean;
  onChiudi: () => void;
  giorno: string;
  onAltreOpzioni: (b: BozzaTask) => void;
}) {
  return (
    <Foglio aperto={aperto} onChiudi={onChiudi} titolo="Nuovo task">
      {aperto && <Modulo giorno={giorno} onChiudi={onChiudi} onAltreOpzioni={onAltreOpzioni} />}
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
      <div className="scorri-nascosto -mx-5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Area">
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
