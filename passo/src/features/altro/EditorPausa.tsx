import { useState } from 'react';
import { useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni, differenzaGiorni, type GiornoKey } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { GIORNI_RECUPERO_SERIE } from '../../domain/piano';
import type { Pausa } from '../../domain/tipi';
import { CampoData, Chip, Pulsante, Segmentato } from '../../ui/base';
import { mostraToast } from '../../ui/toast';

export const MOTIVI_PAUSA = ['Malattia', 'Vacanza', 'Esami', 'Viaggio', 'Riposo'];

type Fine = 'oggi' | 'aperta' | 'data';

/** Nuova pausa o modifica. `rapida`: aperta da Oggi, parte da oggi e chiede solo il motivo e la fine. */
export function EditorPausa({ pausa, oggi, rapida, onChiudi }: { pausa?: Pausa; oggi: GiornoKey; rapida?: boolean; onChiudi: () => void }) {
  const repo = useRepo();
  const limite = aggiungiGiorni(oggi, -GIORNI_RECUPERO_SERIE);
  const [dal, setDal] = useState(pausa?.dal ?? oggi);
  const [fine, setFine] = useState<Fine>(pausa ? (pausa.al ? (pausa.al === pausa.dal && pausa.dal === oggi ? 'oggi' : 'data') : 'aperta') : 'aperta');
  const [al, setAl] = useState(pausa?.al ?? aggiungiGiorni(oggi, 6));
  const [motivo, setMotivo] = useState(pausa?.motivo ?? '');
  // Una pausa già cominciata prima del limite tiene il suo inizio: lo storico non si riscrive.
  const inizioBloccato = !!pausa && pausa.dal < limite;
  // Accorciare una pausa vecchia non deve toccare i giorni prima della finestra di recupero.
  const minAl = dal < limite ? limite : dal;
  const alEffettivo: GiornoKey | undefined = fine === 'aperta' ? undefined : fine === 'oggi' ? dal : al < minAl ? minAl : al;
  const valida = (inizioBloccato || dal >= limite) && (!alEffettivo || alEffettivo >= dal);

  const salva = async () => {
    const adesso = adessoIso();
    const p: Pausa = { id: pausa?.id ?? nuovoId(), dal, al: alEffettivo, motivo: motivo.trim() || undefined, creatoIl: pausa?.creatoIl ?? adesso, aggiornatoIl: adesso };
    await repo.salvaPausa(p);
    const giorni = alEffettivo ? differenzaGiorni(dal, alEffettivo) + 1 : 0;
    const testo = !alEffettivo ? 'Pausa attiva fino a quando riparti' : `Pausa di ${giorni} ${giorni === 1 ? 'giorno' : 'giorni'} salvata`;
    mostraToast({ testo, annulla: pausa ? () => repo.salvaPausa(pausa) : () => repo.eliminaPausa(p.id) });
    onChiudi();
  };

  const elimina = async () => {
    if (!pausa) return;
    await repo.eliminaPausa(pausa.id);
    mostraToast({ testo: 'Pausa eliminata', annulla: () => repo.salvaPausa(pausa) });
    onChiudi();
  };

  return (
    <div className="space-y-4 pb-2">
      {rapida ? (
        <p className="text-[15px] leading-relaxed text-tenue">
          Da oggi i task non contano nella percentuale e la serie resta com'è. Quello che fai lo stesso finisce nei totali.
        </p>
      ) : (
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Dal</span>
          <CampoData
            etichetta="Dal"
            valore={dal}
            min={inizioBloccato ? undefined : limite}
            disabled={inizioBloccato}
            onCambia={(v) => {
              setDal(v);
              if (al < v) setAl(v);
            }}
          />
          {!inizioBloccato && <span className="mt-1.5 block text-[13px] leading-snug text-tenue">Al massimo {GIORNI_RECUPERO_SERIE} giorni fa, come per le registrazioni che salvano la serie.</span>}
        </label>
      )}
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Fino a</span>
        <Segmentato
          etichetta="Fino a"
          valore={fine}
          onCambia={setFine}
          opzioni={[
            { valore: 'aperta', testo: 'Senza data' },
            ...(dal === oggi ? [{ valore: 'oggi' as const, testo: 'Solo oggi' }] : []),
            { valore: 'data', testo: 'Una data' },
          ]}
        />
        {fine === 'data' && (
          <div className="mt-2">
            <CampoData etichetta="Ultimo giorno di pausa" valore={al < minAl ? minAl : al} min={minAl} onCambia={setAl} />
          </div>
        )}
        {fine === 'aperta' && <p className="mt-1.5 text-[13px] leading-snug text-tenue">Dura finché non tocchi «Riparto oggi», da Oggi o da qui.</p>}
      </div>
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Motivo (facoltativo)</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Motivo">
          {MOTIVI_PAUSA.map((m) => (
            <Chip key={m} attivo={motivo === m} onClick={() => setMotivo(motivo === m ? '' : m)}>
              {m}
            </Chip>
          ))}
        </div>
        <input
          className="campo mt-2"
          placeholder="Oppure scrivilo tu"
          value={MOTIVI_PAUSA.includes(motivo) ? '' : motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={60}
          aria-label="Motivo scritto"
        />
      </div>
      <div className="flex gap-2">
        {pausa && (
          <Pulsante variante="fantasma" className="text-errore" icona="cestino" onClick={() => void elimina()}>
            Elimina
          </Pulsante>
        )}
        <Pulsante className="flex-1" disabled={!valida} onClick={() => void salva()}>
          {rapida ? 'Mi fermo' : 'Salva'}
        </Pulsante>
      </div>
    </div>
  );
}
