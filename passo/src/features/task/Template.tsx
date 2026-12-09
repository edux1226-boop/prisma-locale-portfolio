import { useState } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { adessoIso, nuovoId } from '../../domain/id';
import { calcolaGiorno } from '../../domain/piano';
import type { Template } from '../../domain/tipi';
import { Chip, Etichetta, Pulsante, Vuoto } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { applicaTemplate } from '../azioni';

const EMOJI = ['🏫', '🏖️', '💼', '🏋️', '📖', '🌙', '☀️', '🎉', '🧘', '🚀'];

/** Elenco dei template di giornata: un tocco per applicarne uno al giorno scelto. */
export function FoglioTemplate({ aperto, onChiudi, giorno }: { aperto: boolean; onChiudi: () => void; giorno: string }) {
  const [modifica, setModifica] = useState<Template | 'nuovo' | null>(null);
  return (
    <>
      <Foglio aperto={aperto && !modifica} onChiudi={onChiudi} titolo="Template di giornata">
        {aperto && <Elenco giorno={giorno} onChiudi={onChiudi} onModifica={setModifica} />}
      </Foglio>
      <Foglio aperto={!!modifica} onChiudi={() => setModifica(null)} titolo={modifica === 'nuovo' ? 'Nuovo template' : 'Modifica template'} altezza="alta">
        {modifica && <Editor template={modifica === 'nuovo' ? undefined : modifica} onFatto={() => setModifica(null)} />}
      </Foglio>
    </>
  );
}

function Elenco({ giorno, onChiudi, onModifica }: { giorno: string; onChiudi: () => void; onModifica: (t: Template | 'nuovo') => void }) {
  const repo = useRepo();
  const { template, indice, oggi, task } = useDati();
  const previsti = new Set(calcolaGiorno(indice, giorno).voci.filter((v) => v.modo === 'richiesto' && !v.saltato).map((v) => v.task.id));
  const attivi = new Set(task.filter((t) => !t.archiviato).map((t) => t.id));
  const quando = giorno === oggi ? 'oggi' : 'domani';

  if (template.length === 0) {
    return (
      <Vuoto
        icona="🗂️"
        titolo="Nessun template"
        testo="Un template è un gruppo di task da aggiungere con un tocco: «Giorno di scuola», «Weekend», «Giorno di lavoro»."
        azione={
          <Pulsante icona="piu" onClick={() => onModifica('nuovo')}>
            Crea un template
          </Pulsante>
        }
      />
    );
  }
  return (
    <div className="space-y-3 pb-2">
      <p className="text-[14.5px] text-tenue">Tocca un template per aggiungere i suoi task a {quando}. Quelli già in programma non vengono duplicati.</p>
      <ul className="space-y-2">
        {template.map((t) => {
          const ids = t.taskIds.filter((id) => attivi.has(id));
          const mancanti = ids.filter((id) => !previsti.has(id)).length;
          return (
            <li key={t.id} className="flex items-center gap-2 rounded-2xl bg-superficie-2/70 pl-3">
              <button
                type="button"
                className="flex min-h-16 flex-1 items-center gap-3 text-left"
                onClick={async () => {
                  await applicaTemplate(repo, ids, giorno, previsti, t.nome);
                  onChiudi();
                }}
              >
                <span className="text-[26px]" aria-hidden="true">{t.emoji}</span>
                <span>
                  <span className="block text-[16.5px] font-semibold">{t.nome}</span>
                  <span className="text-[13.5px] text-tenue">
                    {ids.length} task · {mancanti === 0 ? `già tutti ${quando}` : `ne aggiunge ${mancanti}`}
                  </span>
                </span>
              </button>
              <button type="button" aria-label={`Modifica ${t.nome}`} onClick={() => onModifica(t)} className="grid size-12 place-items-center rounded-full text-tenue active:bg-premuto">
                <Icona nome="matita" dimensione={20} />
              </button>
            </li>
          );
        })}
      </ul>
      <Pulsante variante="secondario" pieno icona="piu" onClick={() => onModifica('nuovo')}>
        Nuovo template
      </Pulsante>
    </div>
  );
}

function Editor({ template, onFatto }: { template?: Template; onFatto: () => void }) {
  const repo = useRepo();
  const { task, aree, template: tutti } = useDati();
  const [nome, setNome] = useState(template?.nome ?? '');
  const [emoji, setEmoji] = useState(template?.emoji ?? '🏫');
  const [scelti, setScelti] = useState<string[]>(template?.taskIds ?? []);
  const attivi = task.filter((t) => !t.archiviato);

  const salva = async () => {
    const adesso = adessoIso();
    await repo.salvaTemplate({
      id: template?.id ?? nuovoId(),
      nome: nome.trim(),
      emoji,
      taskIds: scelti,
      ordine: template?.ordine ?? tutti.length,
      creatoIl: template?.creatoIl ?? adesso,
      aggiornatoIl: adesso,
    });
    mostraToast({ testo: template ? 'Template salvato' : `Template «${nome.trim()}» creato` });
    onFatto();
  };

  return (
    <div className="space-y-5 pb-4">
      <div>
        <Etichetta htmlFor="nome-template">Nome</Etichetta>
        <input id="nome-template" data-autofocus className="campo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Es. Giorno di scuola" maxLength={40} />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Simbolo">
        {EMOJI.map((e) => (
          <Chip key={e} attivo={emoji === e} onClick={() => setEmoji(e)} etichetta={`Simbolo ${e}`}>
            <span className="text-[20px]">{e}</span>
          </Chip>
        ))}
      </div>
      <div>
        <Etichetta aiuto={`${scelti.length} scelti`}>Task del template</Etichetta>
        {attivi.length === 0 && <p className="text-[14.5px] text-tenue">Crea prima qualche task: poi potrai raggrupparli qui.</p>}
        <ul className="divide-y divide-filo rounded-2xl bg-superficie-2/60">
          {attivi.map((t) => {
            const on = scelti.includes(t.id);
            const a = aree.find((x) => x.id === t.areaId);
            return (
              <li key={t.id}>
                <label className="flex min-h-13 cursor-pointer items-center gap-3 px-4 py-2">
                  <input type="checkbox" checked={on} onChange={() => setScelti(on ? scelti.filter((x) => x !== t.id) : [...scelti, t.id])} className="size-5 accent-[var(--inchiostro)]" />
                  <span aria-hidden="true">{a?.emoji}</span>
                  <span className="flex-1 text-[15.5px]">{t.titolo}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
      <Pulsante pieno disabled={!nome.trim() || scelti.length === 0} onClick={() => void salva()}>
        Salva template
      </Pulsante>
      {template && (
        <Pulsante
          variante="fantasma"
          pieno
          className="text-errore"
          icona="cestino"
          onClick={async () => {
            await repo.eliminaTemplate(template.id);
            mostraToast({ testo: `Template «${template.nome}» eliminato`, annulla: () => repo.salvaTemplate(template) });
            onFatto();
          }}
        >
          Elimina template
        </Pulsante>
      )}
    </div>
  );
}
