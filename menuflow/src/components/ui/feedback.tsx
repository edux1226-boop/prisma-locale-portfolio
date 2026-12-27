'use client';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import type { Result } from '@/lib/errors';
import { Button, type Look } from './button';

type Toast = { id: number; tone: 'ok' | 'bad'; text: string };
const ToastContext = createContext<(tone: Toast['tone'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function Toasts({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const drop = (id: number) => setList((l) => l.filter((t) => t.id !== id));
  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, tone, text }]);
    setTimeout(() => drop(id), tone === 'ok' ? 4000 : 9000);
  }, []);
  return (
    <ToastContext value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex flex-col items-center gap-2 lg:bottom-6" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} role={t.tone === 'bad' ? 'alert' : 'status'} className={`pointer-events-auto flex max-w-xl animate-[rise_.2s_ease-out] items-start gap-3 rounded-xl border px-4 py-3 shadow-xl ${t.tone === 'ok' ? 'border-ok/40 bg-ok-bg' : 'border-bad/50 bg-bad-bg'}`}>
            {t.tone === 'ok' ? <CircleCheck size={20} className="mt-0.5 shrink-0 text-ok" aria-hidden /> : <TriangleAlert size={20} className="mt-0.5 shrink-0 text-bad" aria-hidden />}
            <p className="text-ink">{t.text}</p>
            <button onClick={() => drop(t.id)} aria-label="Chiudi avviso" className="-mr-1 shrink-0 p-1 text-soft hover:text-ink"><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

/** Esegue una server action con stato di attesa, avviso d'esito e aggiornamento della pagina. */
export function useAct() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async <T,>(call: () => Promise<Result<T>>, opts: { ok?: string | ((d: T) => string); refresh?: boolean; done?: (d: T) => void } = {}): Promise<Result<T>> => {
    if (lock.current) return { ok: false, error: 'Operazione già in corso' };
    lock.current = true;
    setBusy(true);
    try {
      const r = await call();
      if (r.ok) {
        if (opts.ok) toast('ok', typeof opts.ok === 'string' ? opts.ok : opts.ok(r.data));
        opts.done?.(r.data);
        if (opts.refresh !== false) router.refresh();
      } else toast('bad', r.error);
      return r;
    } catch {
      const error = 'Connessione assente o interrotta. Controlla la rete e riprova.';
      toast('bad', error);
      return { ok: false, error };
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [router, toast]);
  return [run, busy] as const;
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onCancel={onClose}
      className={`m-auto max-h-[92dvh] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-line bg-panel p-0 text-ink ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      {open && <>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-panel px-5 py-3">
          <h2 id={id} className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Chiudi" className="-mr-2 rounded-lg p-2 text-soft hover:bg-raise hover:text-ink"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </>}
    </dialog>
  );
}

/** Pulsante con conferma. Con `typed`, l'operazione parte solo dopo aver scritto il testo richiesto. */
export function Confirm<T>({ label, title, body, action, ok, confirm, look = 'plain', size, typed, done, disabled }: {
  label: ReactNode; title: string; body: ReactNode; action: () => Promise<Result<T>>; ok: string; confirm: string;
  look?: Look; size?: 'sm' | 'md' | 'lg'; typed?: string; done?: (d: T) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [run, busy] = useAct();
  return (
    <>
      <Button look={look} size={size} disabled={disabled} onClick={() => { setText(''); setOpen(true); }}>{label}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4">
          <div className="text-soft">{body}</div>
          {typed && (
            <label className="block">
              <span className="mb-1.5 block">Per confermare scrivi <strong>{typed}</strong></span>
              <input className="field" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Annulla</Button>
            <Button look={look === 'danger' ? 'danger' : 'primary'} busy={busy} disabled={!!typed && text.trim() !== typed}
              onClick={async () => { const r = await run(action, { ok, done }); if (r.ok) setOpen(false); }}>{confirm}</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
