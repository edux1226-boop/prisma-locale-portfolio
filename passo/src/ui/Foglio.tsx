import { AnimatePresence, m, useDragControls, type PanInfo } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icona } from './Icona';

let aperti = 0;

/** Foglio che sale dal basso: si chiude trascinando giù, con Esc o toccando fuori. */
export function Foglio({
  aperto,
  onChiudi,
  titolo,
  children,
  azioni,
  altezza = 'auto',
}: {
  aperto: boolean;
  onChiudi: () => void;
  titolo: string;
  children: ReactNode;
  /** Pulsanti fissi in fondo (es. Salva). */
  azioni?: ReactNode;
  altezza?: 'auto' | 'alta';
}) {
  const idTitolo = useId();
  const pannello = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const chiudiRef = useRef(onChiudi);
  useEffect(() => {
    chiudiRef.current = onChiudi;
  });

  useEffect(() => {
    if (!aperto) return;
    const prima = document.activeElement as HTMLElement | null;
    aperti++;
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.dataset.foglio = '1';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') chiudiRef.current();
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => {
      const el = pannello.current?.querySelector<HTMLElement>('[data-autofocus]') ?? pannello.current;
      el?.focus({ preventScroll: true });
    }, 60);
    return () => {
      aperti--;
      if (aperti === 0) {
        document.documentElement.style.overflow = '';
        delete document.documentElement.dataset.foglio;
      }
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
      prima?.focus?.({ preventScroll: true });
    };
  }, [aperto]);

  const fineTrascina = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onChiudi();
  };

  return createPortal(
    <AnimatePresence>
      {aperto && (
        <div className="fixed inset-0 z-40 flex items-end justify-center" key="foglio">
          <m.div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onChiudi}
            aria-hidden="true"
          />
          <m.div
            ref={pannello}
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitolo}
            tabIndex={-1}
            className={`relative flex w-full max-w-lg flex-col rounded-t-[var(--radius-foglio)] bg-superficie outline-none shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.35)] ${
              altezza === 'alta' ? 'h-[92dvh]' : 'max-h-[92dvh]'
            }`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={fineTrascina}
          >
            <div
              className="flex shrink-0 cursor-grab touch-none items-center gap-2 px-5 pt-2 pb-1"
              onPointerDown={(e) => drag.start(e)}
            >
              <div className="absolute top-2 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-filo" aria-hidden="true" />
              <h2 id={idTitolo} className="mt-4 flex-1 text-[22px] font-bold tracking-tight">
                {titolo}
              </h2>
              <button
                type="button"
                onClick={onChiudi}
                className="mt-3 -mr-2 grid size-11 place-items-center rounded-full text-tenue active:bg-premuto"
                aria-label="Chiudi"
              >
                <Icona nome="chiudi" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-4">{children}</div>
            {azioni && (
              <div className="shrink-0 border-t border-filo px-5 pt-3" style={{ paddingBottom: 'calc(12px + var(--sicura-basso))' }}>
                {azioni}
              </div>
            )}
            {!azioni && <div className="shrink-0" style={{ height: 'var(--sicura-basso)' }} />}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
