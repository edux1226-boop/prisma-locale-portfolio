import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { TEMI } from '../../domain/frasi';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Frase, FraseMia, TemaFrase } from '../../domain/tipi';
import { Chip, Intestazione, Pulsante, Segmentato, Vuoto } from '../../ui/base';
import { vibra } from '../../ui/feedback';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { useFrasi } from '../oggi/FraseGiorno';

type Vista = 'preferite' | 'tutte' | 'mie';

export default function Frasi() {
  const [, naviga] = useLocation();
  const { preferite, frasiMie } = useDati();
  const frasi = useFrasi();
  const [vista, setVista] = useState<Vista>(() => (preferite.length > 0 ? 'preferite' : 'tutte'));
  const [tema, setTema] = useState<TemaFrase | null>(null);
  const [nuova, setNuova] = useState<FraseMia | 'nuova' | null>(null);
  const idMie = new Set(frasiMie.map((f) => f.id));
  const idPreferite = new Set(preferite.map((p) => p.fraseId));

  const lista =
    vista === 'preferite'
      ? preferite
          .slice()
          .sort((a, b) => b.creatoIl.localeCompare(a.creatoIl))
          .map((p) => frasi.find((f) => f.id === p.fraseId))
          .filter((f): f is Frase => !!f)
      : vista === 'mie'
        ? frasi.filter((f) => idMie.has(f.id))
        : frasi.filter((f) => !idMie.has(f.id) && (!tema || f.tema === tema));

  return (
    <div className="pb-8">
      <Intestazione titolo="Frasi" indietro={() => naviga('/altro')} />
      <div className="space-y-3 px-4">
        <Segmentato
          etichetta="Quali frasi"
          valore={vista}
          onCambia={setVista}
          opzioni={[
            { valore: 'preferite', testo: `Preferite${preferite.length ? ` · ${preferite.length}` : ''}` },
            { valore: 'tutte', testo: 'Tutte' },
            { valore: 'mie', testo: 'Le tue' },
          ]}
        />
        {vista === 'tutte' && (
          <div className="scorri-nascosto -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Tema">
            <Chip attivo={!tema} onClick={() => setTema(null)}>
              Tutti i temi
            </Chip>
            {TEMI.map((t) => (
              <Chip key={t.tema} attivo={tema === t.tema} onClick={() => setTema(t.tema)}>
                {t.nome}
              </Chip>
            ))}
          </div>
        )}
        {vista === 'tutte' && (
          <p className="px-1 text-[13.5px] leading-snug text-tenue">
            Le frasi con un autore sono citazioni verificabili, con l'opera da cui vengono. Quelle senza firma non sono citazioni: sono frasi scritte per Passo, a volte vicine a modi di dire comuni.
          </p>
        )}
        {vista === 'mie' && (
          <Pulsante pieno variante="secondario" icona="piu" onClick={() => setNuova('nuova')}>
            Aggiungi una tua frase
          </Pulsante>
        )}

        {lista.length === 0 ? (
          <Vuoto
            icona={vista === 'preferite' ? '♡' : '✍️'}
            titolo={vista === 'preferite' ? 'Nessuna preferita' : 'Nessuna frase tua'}
            testo={
              vista === 'preferite'
                ? 'Tocca il cuore sotto la frase del giorno, o qui in «Tutte», per ritrovarla quando serve.'
                : 'Una cosa che ti ha detto qualcuno, una riga di un libro, un impegno preso con te: entrerà nella rotazione della frase del giorno.'
            }
          />
        ) : (
          <ul className="space-y-2">
            {lista.map((f) => (
              <RigaFrase
                key={f.id}
                frase={f}
                preferita={idPreferite.has(f.id)}
                onModifica={idMie.has(f.id) ? () => setNuova(frasiMie.find((x) => x.id === f.id) ?? null) : undefined}
              />
            ))}
          </ul>
        )}
      </div>
      <Foglio aperto={!!nuova} onChiudi={() => setNuova(null)} titolo={nuova === 'nuova' ? 'Una tua frase' : 'Modifica la frase'}>
        {nuova && <EditorFrase frase={nuova === 'nuova' ? undefined : nuova} onChiudi={() => setNuova(null)} />}
      </Foglio>
    </div>
  );
}

function RigaFrase({ frase, preferita, onModifica }: { frase: Frase; preferita: boolean; onModifica?: () => void }) {
  const repo = useRepo();
  return (
    <li className="rounded-[var(--radius-gruppo)] bg-superficie py-3.5 pr-2 pl-4">
      <figure className="flex gap-2">
        <div className="min-w-0 flex-1">
          <blockquote className="text-[16px] leading-snug font-medium text-pretty">{frase.testo}</blockquote>
          {(frase.autore || frase.fonte) && (
            <figcaption className="mt-1.5 text-[13px] leading-snug text-tenue">
              {frase.autore && <span className="font-semibold">{frase.autore}</span>}
              {frase.fonte && <span>{frase.autore ? ' · ' : ''}{frase.fonte}</span>}
            </figcaption>
          )}
        </div>
        <div className="flex shrink-0 flex-col">
          <button
            type="button"
            aria-label={preferita ? 'Togli dalle preferite' : 'Salva tra le preferite'}
            aria-pressed={preferita}
            onClick={() => {
              vibra();
              void repo.impostaPreferita(frase.id, !preferita);
            }}
            className={`grid size-11 place-items-center rounded-full active:bg-premuto ${preferita ? 'text-[var(--rosa)]' : 'text-tenue'}`}
          >
            <Icona nome="cuore" dimensione={20} fill={preferita ? 'currentColor' : 'none'} />
          </button>
          {onModifica && (
            <button type="button" aria-label="Modifica la frase" onClick={onModifica} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
              <Icona nome="matita" dimensione={19} />
            </button>
          )}
        </div>
      </figure>
    </li>
  );
}

function EditorFrase({ frase, onChiudi }: { frase?: FraseMia; onChiudi: () => void }) {
  const repo = useRepo();
  const [testo, setTesto] = useState(frase?.testo ?? '');
  const [autore, setAutore] = useState(frase?.autore ?? '');
  const [tema, setTema] = useState<TemaFrase>(frase?.tema ?? 'disciplina');
  const ok = testo.trim().length >= 3;

  const salva = async () => {
    const adesso = adessoIso();
    await repo.salvaFraseMia({
      id: frase?.id ?? `mia:${nuovoId()}`,
      testo: testo.trim(),
      autore: autore.trim() || undefined,
      tema,
      creatoIl: frase?.creatoIl ?? adesso,
      aggiornatoIl: adesso,
    });
    mostraToast({ testo: frase ? 'Frase aggiornata' : 'Frase aggiunta: entra nella rotazione' });
    onChiudi();
  };

  const elimina = async () => {
    if (!frase) return;
    const prima = frase;
    await repo.eliminaFraseMia(frase.id);
    mostraToast({ testo: 'Frase eliminata', annulla: () => repo.salvaFraseMia(prima) });
    onChiudi();
  };

  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) void salva();
      }}
    >
      <textarea data-autofocus className="campo min-h-28 resize-none leading-relaxed" value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={400} placeholder="La frase" aria-label="La frase" />
      <input className="campo" value={autore} onChange={(e) => setAutore(e.target.value)} maxLength={80} placeholder="Chi l'ha detta (facoltativo)" aria-label="Autore" />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tema">
        {TEMI.map((t) => (
          <Chip key={t.tema} attivo={tema === t.tema} onClick={() => setTema(t.tema)}>
            {t.nome}
          </Chip>
        ))}
      </div>
      <div className="flex gap-2">
        {frase && (
          <Pulsante variante="fantasma" className="text-errore" icona="cestino" onClick={() => void elimina()}>
            Elimina
          </Pulsante>
        )}
        <Pulsante type="submit" className="flex-1" disabled={!ok}>
          Salva
        </Pulsante>
      </div>
    </form>
  );
}
