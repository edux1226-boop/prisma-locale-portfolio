import { AnimatePresence, m } from 'motion/react';
import { useEffect, useSyncExternalStore } from 'react';
import { Icona } from './Icona';

export interface Toast {
  id: number;
  testo: string;
  /** Se presente, il toast mostra "Annulla". */
  annulla?: () => Promise<void> | void;
  durata?: number;
  tono?: 'normale' | 'errore';
}

let attuale: Toast | null = null;
let seq = 0;
const ascolto = new Set<() => void>();
const notifica = () => ascolto.forEach((f) => f());

export function mostraToast(t: Omit<Toast, 'id'>) {
  attuale = { ...t, id: ++seq };
  notifica();
}

export function chiudiToast(id?: number) {
  if (id !== undefined && attuale?.id !== id) return;
  attuale = null;
  notifica();
}

function useToast() {
  return useSyncExternalStore(
    (f) => {
      ascolto.add(f);
      return () => ascolto.delete(f);
    },
    () => attuale,
  );
}

export function ToastHost() {
  const t = useToast();
  useEffect(() => {
    if (!t) return;
    const id = window.setTimeout(() => chiudiToast(t.id), t.durata ?? (t.annulla ? 4000 : 2400));
    return () => window.clearTimeout(id);
  }, [t]);

  return (
    <div
      className="ospite-toast pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      aria-live="polite"
      role="status"
    >
      <AnimatePresence>
        {t && (
          <m.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className={`pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-2xl py-1.5 pr-1.5 pl-4 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.45)] ${
              t.tono === 'errore' ? 'bg-errore text-white' : 'bg-inchiostro text-fondo'
            }`}
          >
            <span className="py-2 text-[15px] leading-snug">{t.testo}</span>
            {t.annulla && (
              <button
                type="button"
                onClick={async () => {
                  chiudiToast(t.id);
                  await t.annulla?.();
                }}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 font-semibold text-[15px] active:bg-white/15"
              >
                <Icona nome="annulla" dimensione={18} />
                Annulla
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
