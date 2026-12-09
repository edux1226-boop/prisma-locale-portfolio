import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { COLORI_AREA } from '../../domain/aree';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Area, ColoreArea } from '../../domain/tipi';
import { Intestazione, Pulsante } from '../../ui/base';
import { pieno, velo } from '../../ui/colori';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';

const EMOJI = ['📚', '🧠', '💪', '🎮', '❤️', '💼', '🎸', '🎨', '🏃', '🧘', '🍳', '🌱', '✍️', '📷', '🧪', '💻', '🗣️', '🏠', '💰', '🚴', '⚽', '🎬', '🙏', '😴'];

function Pallino({ area, dimensione = 40 }: { area: Pick<Area, 'emoji' | 'colore'>; dimensione?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: dimensione, height: dimensione, background: velo(area.colore), boxShadow: `inset 0 0 0 2px ${pieno(area.colore)}`, fontSize: dimensione * 0.48 }}
    >
      {area.emoji}
    </span>
  );
}

export default function GestioneAree() {
  const repo = useRepo();
  const { aree, task, oggi } = useDati();
  const [, naviga] = useLocation();
  const [editor, setEditor] = useState<Area | 'nuova' | null>(null);
  const attive = aree.filter((a) => !a.archiviata).sort((a, b) => a.ordine - b.ordine);
  const archiviate = aree.filter((a) => a.archiviata);
  const quanti = (id: string) => task.filter((t) => t.areaId === id && !t.archiviato).length;

  const sposta = async (i: number, verso: -1 | 1) => {
    const lista = [...attive];
    const j = i + verso;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
    await repo.salvaAree(lista.map((a, k) => ({ ...a, ordine: k, aggiornatoIl: adessoIso() })));
  };

  const ripristina = async (a: Area) => {
    await repo.salvaArea({ ...a, archiviata: false, archiviataIl: undefined, ordine: attive.length, aggiornatoIl: adessoIso() });
    mostraToast({ testo: `«${a.nome}» di nuovo attiva`, annulla: () => repo.salvaArea(a) });
  };

  return (
    <div className="pb-8">
      <Intestazione titolo="Aree" indietro={() => naviga('/altro')} />
      <div className="space-y-5 px-4">
        <p className="px-1 text-[15px] leading-relaxed text-tenue">Le aree raggruppano i task e danno il colore a grafici e calendario. Cambiare nome o colore non tocca lo storico.</p>
        <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
          {attive.map((a, i) => (
            <li key={a.id} className="flex items-center gap-1 pl-4">
              <button type="button" onClick={() => setEditor(a)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 text-left active:opacity-70">
                <Pallino area={a} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{a.nome}</span>
                  <span className="text-[13.5px] text-tenue">{quanti(a.id) === 1 ? '1 task attivo' : `${quanti(a.id)} task attivi`}</span>
                </span>
              </button>
              <span className="flex shrink-0 pr-1">
                <button type="button" disabled={i === 0} onClick={() => void sposta(i, -1)} aria-label={`Sposta ${a.nome} più su`} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto disabled:opacity-25">
                  <Icona nome="giu" dimensione={18} className="rotate-180" />
                </button>
                <button type="button" disabled={i === attive.length - 1} onClick={() => void sposta(i, 1)} aria-label={`Sposta ${a.nome} più giù`} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto disabled:opacity-25">
                  <Icona nome="giu" dimensione={18} />
                </button>
              </span>
            </li>
          ))}
        </ul>
        <Pulsante pieno variante="secondario" icona="piu" onClick={() => setEditor('nuova')}>
          Nuova area
        </Pulsante>
        {archiviate.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Archiviate</h2>
            <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
              {archiviate.map((a) => (
                <li key={a.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
                  <span className="opacity-60 grayscale">
                    <Pallino area={a} />
                  </span>
                  <span className="min-w-0 flex-1 text-[16px] font-semibold text-tenue">{a.nome}</span>
                  <button type="button" onClick={() => void ripristina(a)} className="min-h-11 rounded-xl bg-superficie-2 px-3 text-[14px] font-semibold active:bg-filo">
                    Ripristina
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <Foglio aperto={!!editor} onChiudi={() => setEditor(null)} titolo={editor === 'nuova' ? 'Nuova area' : 'Modifica l’area'}>
        {editor && <EditorArea area={editor === 'nuova' ? undefined : editor} ordine={attive.length} quantiTask={editor === 'nuova' ? 0 : quanti(editor.id)} oggi={oggi} onChiudi={() => setEditor(null)} />}
      </Foglio>
    </div>
  );
}

function EditorArea({ area, ordine, quantiTask, oggi, onChiudi }: { area?: Area; ordine: number; quantiTask: number; oggi: string; onChiudi: () => void }) {
  const repo = useRepo();
  const [nome, setNome] = useState(area?.nome ?? '');
  const [emoji, setEmoji] = useState(area?.emoji ?? '🌱');
  const [colore, setColore] = useState<ColoreArea>(area?.colore ?? 'salvia');
  const [conferma, setConferma] = useState(false);

  const salva = async () => {
    const n = nome.trim();
    if (!n) return;
    const adesso = adessoIso();
    const nuova: Area = area
      ? { ...area, nome: n, emoji: emoji.trim() || area.emoji, colore, aggiornatoIl: adesso }
      : { id: `area-${nuovoId()}`, nome: n, emoji: emoji.trim() || '🌱', colore, ordine, archiviata: false, creatoIl: adesso, aggiornatoIl: adesso };
    await repo.salvaArea(nuova);
    mostraToast({ testo: area ? `«${n}» aggiornata` : `Area «${n}» creata`, annulla: area ? () => repo.salvaArea(area) : () => repo.salvaArea({ ...nuova, archiviata: true, archiviataIl: oggi }) });
    onChiudi();
  };

  const archivia = async () => {
    if (!area) return;
    await repo.salvaArea({ ...area, archiviata: true, archiviataIl: oggi, aggiornatoIl: adessoIso() });
    mostraToast({ testo: `«${area.nome}» archiviata`, annulla: () => repo.salvaArea(area) });
    onChiudi();
  };

  return (
    <div className="space-y-4 pb-2">
      <div className="flex items-center gap-3">
        <Pallino area={{ emoji: emoji || '🌱', colore }} dimensione={52} />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Nome</span>
          <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome dell’area" maxLength={30} autoFocus={!area} />
        </label>
      </div>
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Emoji</span>
        <div className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Emoji">
          {EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={emoji === e}
              aria-label={e}
              onClick={() => setEmoji(e)}
              className={`grid aspect-square min-h-11 place-items-center rounded-xl text-[22px] ${emoji === e ? 'bg-inchiostro/10 ring-2 ring-inchiostro' : 'active:bg-premuto'}`}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          className="campo mt-2"
          value={EMOJI.includes(emoji) ? '' : emoji}
          onChange={(e) => setEmoji([...e.target.value].slice(0, 2).join(''))}
          placeholder="Oppure scrivine un’altra"
          aria-label="Emoji scritta a mano"
        />
      </div>
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Colore</span>
        <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Colore">
          {COLORI_AREA.map((c) => (
            <button
              key={c.chiave}
              type="button"
              role="radio"
              aria-checked={colore === c.chiave}
              aria-label={c.nome}
              onClick={() => setColore(c.chiave)}
              className={`grid aspect-square min-h-11 place-items-center rounded-full ${colore === c.chiave ? 'ring-2 ring-inchiostro ring-offset-2 ring-offset-superficie' : ''}`}
              style={{ background: pieno(c.chiave) }}
            >
              {colore === c.chiave && <Icona nome="spunta" dimensione={18} className="text-white" />}
            </button>
          ))}
        </div>
      </div>
      <Pulsante pieno disabled={!nome.trim()} onClick={() => void salva()}>
        {area ? 'Salva' : 'Crea l’area'}
      </Pulsante>
      {area &&
        (conferma ? (
          <div className="rounded-2xl bg-superficie-2 p-4">
            <p className="text-[15px] leading-snug">
              {quantiTask > 0
                ? `Archivio «${area.nome}»? Da oggi i suoi ${quantiTask} task non saranno più in programma. Lo storico resta, e puoi ripristinarla quando vuoi.`
                : `Archivio «${area.nome}»? Puoi ripristinarla quando vuoi.`}
            </p>
            <div className="mt-3 flex gap-2">
              <Pulsante variante="secondario" className="flex-1" onClick={() => setConferma(false)}>
                Annulla
              </Pulsante>
              <Pulsante variante="pericolo" className="flex-1" onClick={() => void archivia()}>
                Archivia
              </Pulsante>
            </div>
          </div>
        ) : (
          <Pulsante pieno variante="fantasma" icona="archivio" onClick={() => setConferma(true)}>
            Archivia l’area
          </Pulsante>
        ))}
    </div>
  );
}
