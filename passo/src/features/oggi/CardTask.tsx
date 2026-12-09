import { m } from 'motion/react';
import { useRef, useState } from 'react';
import type { Voce } from '../../domain/piano';
import { descriviRicorrenza } from '../../domain/ricorrenza';
import type { Area } from '../../domain/tipi';
import { Icona } from '../../ui/Icona';
import { stileArea } from '../../ui/colori';

/** Long-press che non scatta durante lo scorrimento e non lascia passare il click dopo. */
function usePressione(onLunga: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const scattata = useRef(false);
  const annulla = () => {
    window.clearTimeout(timer.current);
    inizio.current = null;
  };
  return {
    scattata,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        scattata.current = false;
        inizio.current = { x: e.clientX, y: e.clientY };
        timer.current = window.setTimeout(() => {
          scattata.current = true;
          onLunga();
        }, 480);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!inizio.current) return;
        if (Math.hypot(e.clientX - inizio.current.x, e.clientY - inizio.current.y) > 8) annulla();
      },
      onPointerUp: annulla,
      onPointerCancel: annulla,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

function sottotitolo(v: Voce, passato: boolean): string | null {
  if (v.saltato) return v.motivoSalto ? `Saltato: ${v.motivoSalto}` : 'Saltato';
  if (v.settimana) {
    const s = v.settimana;
    const quale = passato ? 'quella settimana' : 'questa settimana';
    if (s.raggiunta) return `${s.fatte}/${s.quota} · settimana completa`;
    if (s.impossibile && v.quantita === 0) return passato ? `${s.fatte}/${s.quota} ${quale}` : `${s.fatte}/${s.quota} · la prossima si riparte`;
    return `${s.fatte}/${s.quota} ${quale}`;
  }
  if (v.modo === 'extra') return 'In più rispetto al piano';
  if (v.aggiunta && v.rev.ricorrenza.tipo !== 'una-volta') return 'Aggiunto per oggi';
  if (v.rev.ricorrenza.tipo === 'una-volta') return null;
  return descriviRicorrenza(v.rev.ricorrenza);
}

export function CardTask({
  voce,
  area,
  daRecuperare,
  sola,
  passato = false,
  onIncrementa,
  onDecrementa,
  onToggle,
  onAzioni,
}: {
  voce: Voce;
  area?: Area;
  daRecuperare?: boolean;
  /** Vista di sola lettura (Domani, giorni lontani nello storico). */
  sola?: boolean;
  /** Giorno passato: i testi parlano di "quella settimana". */
  passato?: boolean;
  onIncrementa: () => void;
  onDecrementa: () => void;
  onToggle: () => void;
  /** Senza: niente menu "⋯" e niente pressione lunga. */
  onAzioni?: () => void;
}) {
  const { task, quantita, obiettivo, completato, saltato } = voce;
  const press = usePressione(() => onAzioni?.());
  const [pop, setPop] = useState(0);
  const sotto = sottotitolo(voce, passato);
  const minimo = obiettivo === 1 && voce.rev.obiettivo > 1;

  const azioneCheck = () => {
    if (press.scattata.current || sola) return;
    if (!completato) setPop((p) => p + 1);
    onToggle();
  };

  return (
    <div
      style={stileArea(area)}
      className={`group relative flex items-center gap-3 py-2.5 pr-1.5 pl-3 transition-opacity ${saltato ? 'opacity-55' : ''}`}
      {...(sola || !onAzioni ? {} : press.handlers)}
    >
      {task.tipo === 'check' ? (
        <button
          type="button"
          onClick={azioneCheck}
          disabled={sola || saltato}
          aria-pressed={completato}
          aria-label={`${task.titolo}: ${completato ? 'fatto, tocca per annullare' : 'da fare, tocca per segnarlo fatto'}`}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3.5 text-left disabled:cursor-default"
        >
          <m.span
            key={pop}
            initial={pop ? { scale: 0.7 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 600, damping: 15 }}
            className={`grid size-[30px] shrink-0 place-items-center rounded-full border-2 transition-colors duration-200 ${
              completato ? 'border-[var(--a)] bg-[var(--a)] text-[var(--su-pieno)]' : 'border-[color-mix(in_oklab,var(--a)_55%,var(--filo))]'
            }`}
            aria-hidden="true"
          >
            {completato && <Icona nome="spunta" dimensione={18} tratto={2.6} />}
          </m.span>
          <Testo titolo={task.titolo} sotto={sotto} completato={completato} daRecuperare={daRecuperare} essenziale={task.essenziale} />
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="min-w-0 flex-1 py-1">
            <Testo titolo={task.titolo} sotto={sotto} completato={false} daRecuperare={daRecuperare} essenziale={task.essenziale} />
            <div className="mt-2 flex items-center gap-2.5">
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-superficie-2"
                role="progressbar"
                aria-label={`${task.titolo}: ${quantita} su ${obiettivo}`}
                aria-valuemin={0}
                aria-valuemax={obiettivo}
                aria-valuenow={Math.min(quantita, obiettivo)}
              >
                <div
                  className="h-full rounded-full bg-[var(--a)] transition-[width] duration-500 ease-[var(--ease-uscita)]"
                  style={{ width: `${Math.min(100, (quantita / obiettivo) * 100)}%` }}
                />
              </div>
              <span className={`shrink-0 text-[14px] font-semibold ${completato ? 'text-[var(--a-t)]' : 'text-tenue'}`}>
                {quantita}
                <span className="font-normal">/{obiettivo}</span>
                {task.unita && <span className="font-normal"> {task.unita}</span>}
                {minimo && <span className="font-normal"> · oggi basta 1</span>}
              </span>
            </div>
          </div>
          {!sola && !saltato && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => !press.scattata.current && onDecrementa()}
                disabled={quantita <= 0}
                aria-label={`Togli ${task.passo} a ${task.titolo}`}
                className="grid size-11 place-items-center rounded-full bg-superficie-2 text-inchiostro active:scale-90 disabled:opacity-30"
              >
                <Icona nome="meno" dimensione={20} tratto={2.2} />
              </button>
              <m.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => !press.scattata.current && onIncrementa()}
                aria-label={`Aggiungi ${task.passo} a ${task.titolo}`}
                className="relative grid size-12 place-items-center rounded-full bg-[var(--a)] text-[var(--su-pieno)] shadow-[0_4px_12px_-4px_var(--a)]"
              >
                <Icona nome="piu" dimensione={22} tratto={2.4} />
                {task.passo > 1 && (
                  <span className="absolute -top-1 -right-1 rounded-full bg-inchiostro px-1.5 text-[11px] leading-[18px] font-bold text-fondo">{task.passo}</span>
                )}
              </m.button>
            </div>
          )}
        </div>
      )}
      {onAzioni ? (
        <button
          type="button"
          onClick={onAzioni}
          aria-label={`Altre azioni per ${task.titolo}`}
          aria-haspopup="dialog"
          className="grid size-11 shrink-0 place-items-center rounded-full text-tenue active:bg-premuto"
        >
          <Icona nome="puntini" dimensione={20} />
        </button>
      ) : (
        <span className="w-2 shrink-0" aria-hidden="true" />
      )}
    </div>
  );
}

function Testo({
  titolo,
  sotto,
  completato,
  daRecuperare,
  essenziale,
}: {
  titolo: string;
  sotto: string | null;
  completato: boolean;
  daRecuperare?: boolean;
  essenziale: boolean;
}) {
  return (
    <span className="block min-w-0">
      <span className={`line-clamp-2 text-[16.5px] leading-snug font-medium break-words transition-colors ${completato ? 'text-tenue' : ''}`}>
        {titolo}
        {essenziale && <span className="sr-only"> (essenziale)</span>}
      </span>
      {(daRecuperare || sotto) && (
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
          {daRecuperare && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--a-v)] px-2 py-0.5 text-[12px] font-semibold text-[var(--a-t)]">
              <span className="size-1.5 rounded-full bg-[var(--a)]" aria-hidden="true" />
              da riprendere
            </span>
          )}
          {sotto && <span className="truncate text-[13.5px] text-tenue">{sotto}</span>}
        </span>
      )}
    </span>
  );
}
