import type { ComponentProps, ReactNode } from 'react';

export function PageHead({ title, children, lead }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] break-words">{title}</h1>
        {lead && <p className="mt-1 max-w-[62ch] text-soft">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Panel({ title, action, children, className = '', flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`rounded-xl border border-line bg-panel ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">{title}</h2>
          {action}
        </div>
      )}
      <div className={flush ? '' : title ? 'px-5 pb-5' : 'p-5'}>{children}</div>
    </section>
  );
}

const tones = { ok: 'bg-ok-bg text-ok', warn: 'bg-warn-bg text-warn', bad: 'bg-bad-bg text-bad', none: 'bg-raise text-soft', accent: 'bg-accent text-on-accent' };
export type Tone = keyof typeof tones;
export function Badge({ tone = 'none', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}
export const accessTone = (state: string): Tone => (state === 'ok' ? 'ok' : state === 'blocked' ? 'bad' : 'warn');

export function Notice({ tone = 'none', title, children, action }: { tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ${tones[tone]}`} role={tone === 'bad' ? 'alert' : undefined}>
      <div className="min-w-0 max-w-[75ch]">{title && <p className="font-semibold">{title}</p>}{children && <div className={tone === 'none' ? '' : 'text-ink'}>{children}</div>}</div>
      {action}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line px-6 py-10">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="max-w-[56ch] text-soft">{children}</div>}
      {action}
    </div>
  );
}

export function Field({ label, hint, error, children, className = '' }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[0.95rem] font-medium">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-sm text-bad">{error}</span> : hint ? <span className="mt-1 block text-sm text-soft">{hint}</span> : null}
    </label>
  );
}
export const Input = ({ className = '', ...p }: ComponentProps<'input'>) => <input {...p} className={`field ${className}`} />;
export const Textarea = ({ className = '', ...p }: ComponentProps<'textarea'>) => <textarea rows={3} {...p} className={`field ${className}`} />;
export const Select = ({ className = '', ...p }: ComponentProps<'select'>) => <select {...p} className={`field ${className}`} />;

export function Check({ label, hint, ...p }: { label: ReactNode; hint?: ReactNode } & ComponentProps<'input'>) {
  return (
    <label className={`flex min-h-11 items-start gap-3 py-2 ${p.disabled ? 'opacity-55' : ''}`}>
      <input type="checkbox" {...p} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
      <span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
    </label>
  );
}

/** Coppie etichetta e valore. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(8rem,auto)_1fr]">
      {rows.map(([k, v], i) => (
        <div key={i} className="sm:contents"><dt className="text-soft">{k}</dt><dd className="min-w-0 break-words">{v || <span className="text-soft">Non indicato</span>}</dd></div>
      ))}
    </dl>
  );
}
