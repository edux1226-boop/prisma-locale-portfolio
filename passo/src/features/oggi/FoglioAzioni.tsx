import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni } from '../../domain/giorno';
import type { Voce } from '../../domain/piano';
import { Chip, Pulsante, Riga } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { archivia, registra, salta, spostaADomani, togliEccezioni } from '../azioni';

const MOTIVI = ['Malato', 'Stanco', 'Verifica o compito', 'Imprevisto', 'Giorno di riposo'];

export function FoglioAzioni({
  voce,
  giorno,
  onChiudi,
  onModifica,
}: {
  voce: Voce | null;
  giorno: string;
  onChiudi: () => void;
  onModifica: (taskId: string) => void;
}) {
  return (
    <Foglio aperto={!!voce} onChiudi={onChiudi} titolo={voce?.task.titolo ?? ''}>
      {voce && <Contenuto voce={voce} giorno={giorno} onChiudi={onChiudi} onModifica={onModifica} />}
    </Foglio>
  );
}

function Contenuto({ voce, giorno, onChiudi, onModifica }: { voce: Voce; giorno: string; onChiudi: () => void; onModifica: (id: string) => void }) {
  const repo = useRepo();
  const { oggi, impostazioni, eccezioni } = useDati();
  const [, naviga] = useLocation();
  const [modo, setModo] = useState<'menu' | 'salta' | 'quantita'>('menu');
  const [motivo, setMotivo] = useState('');
  const [quantita, setQuantita] = useState('');
  const t = voce.task;
  const futuro = giorno > oggi;
  const passato = giorno < oggi;
  const quando = futuro ? 'domani' : passato ? 'quel giorno' : 'oggi';
  const unitaTimer = t.tipo === 'contatore' && /^(min|minuti|pomodori|pomodoro)$/i.test(t.unita ?? '');
  const eccDelGiorno = eccezioni.filter((e) => e.taskId === t.id && e.giorno === giorno);

  const fatto = (fn: () => Promise<unknown>) => async () => {
    await fn();
    onChiudi();
  };

  if (modo === 'salta') {
    return (
      <div className="space-y-4 pb-2">
        <p className="text-[15.5px] leading-relaxed text-tenue">
          Saltare {quando} è una scelta, non un fallimento: non conta nella percentuale e non rompe la serie.
        </p>
        <div className="flex flex-wrap gap-2">
          {MOTIVI.map((m) => (
            <Chip key={m} attivo={motivo === m} onClick={() => setMotivo(motivo === m ? '' : m)}>
              {m}
            </Chip>
          ))}
        </div>
        <input className="campo" placeholder="Oppure scrivi il motivo (facoltativo)" value={MOTIVI.includes(motivo) ? '' : motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={80} aria-label="Motivo" />
        <Pulsante pieno onClick={fatto(() => salta(repo, t, giorno, motivo, quando))}>
          Salta {quando}
        </Pulsante>
      </div>
    );
  }

  if (modo === 'quantita') {
    const n = Number(quantita.replace(',', '.'));
    const valida = Number.isFinite(n) && n > 0 && n <= 100000;
    return (
      <form
        className="space-y-4 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valida) void fatto(() => registra(repo, impostazioni, t, giorno, Math.round(n * 100) / 100, { origine: 'quantita' }))();
        }}
      >
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Quanto aggiungere{t.unita ? ` (${t.unita})` : ''}</span>
          <input data-autofocus className="campo text-[20px] font-semibold" inputMode="decimal" value={quantita} onChange={(e) => setQuantita(e.target.value)} placeholder="Es. 45" />
        </label>
        <Pulsante type="submit" pieno disabled={!valida}>
          Aggiungi
        </Pulsante>
      </form>
    );
  }

  return (
    <div className="-mx-5 pb-2">
      <div className="divide-y divide-filo">
        <Riga icona={<Icona nome="matita" />} titolo="Modifica" onClick={() => { onChiudi(); onModifica(t.id); }} />
        {!futuro && t.tipo === 'contatore' && !voce.saltato && <Riga icona={<Icona nome="piu" />} titolo="Inserisci una quantità" sotto="Per aggiungere 45 minuti in un colpo solo" onClick={() => setModo('quantita')} />}
        {giorno === oggi && unitaTimer && <Riga icona={<Icona nome="timer" />} titolo="Avvia il timer" sotto="Alla fine aggiunge da solo minuti o pomodori" onClick={() => { onChiudi(); naviga(`/curiosita/timer?task=${t.id}`); }} />}
        {voce.saltato || eccDelGiorno.some((e) => e.tipo === 'salto') ? (
          <Riga
            icona={<Icona nome="annulla" />}
            titolo={`Non saltarlo ${quando}`}
            onClick={fatto(() => {
              const s = eccDelGiorno.filter((e) => e.tipo === 'salto');
              return togliEccezioni(repo, s.map((e) => e.id), `«${t.titolo}» di nuovo in programma`, s);
            })}
          />
        ) : (
          voce.quantita === 0 && <Riga icona={<Icona nome="salta" />} titolo={`Salta ${quando}`} sotto="Con un motivo, se vuoi" onClick={() => setModo('salta')} />
        )}
        {giorno === oggi && voce.quantita === 0 && !voce.saltato && <Riga icona={<Icona nome="domani" />} titolo="Sposta a domani" onClick={fatto(() => spostaADomani(repo, t, oggi))} />}
        {voce.aggiunta && (
          <Riga
            icona={<Icona nome="chiudi" />}
            titolo={`Togli da ${quando}`}
            sotto="Era stato aggiunto da un template o spostato"
            onClick={fatto(() => {
              const a = eccDelGiorno.filter((e) => e.tipo === 'aggiunta');
              return togliEccezioni(repo, a.map((e) => e.id), `«${t.titolo}» tolto da ${quando}`, a);
            })}
          />
        )}
        <Riga icona={<Icona nome="archivio" />} titolo="Archivia" sotto="Sparisce dai prossimi giorni, lo storico resta" onClick={fatto(() => archivia(repo, t, futuro ? aggiungiGiorni(oggi, 1) : oggi))} />
      </div>
    </div>
  );
}
