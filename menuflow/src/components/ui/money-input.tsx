'use client';
import { useState } from 'react';
import { centsToInput, parseCents } from '@/lib/money';

/** Importo in euro: si scrive come viene, esce in centesimi. */
export function MoneyInput({ value, onChange, placeholder, allowEmpty = true, signed, id, ...rest }: {
  value: number | null; onChange: (cents: number | null, valid: boolean) => void; placeholder?: string; allowEmpty?: boolean; signed?: boolean; id?: string; 'aria-label'?: string; disabled?: boolean;
}) {
  const show = (v: number | null) => (v != null && v < 0 ? `-${centsToInput(-v)}` : centsToInput(v));
  const [text, setText] = useState(show(value));
  const [seen, setSeen] = useState(value);
  const [bad, setBad] = useState(false);
  if (value !== seen) { setSeen(value); setText(show(value)); setBad(false); }
  const parse = (t: string): number | null | undefined => {
    const s = t.trim();
    if (!s) return allowEmpty ? null : undefined;
    const neg = signed && /^[-−]/.test(s);
    const c = parseCents(s.replace(/^[-−+]/, ''));
    return c == null ? undefined : neg ? -c : c;
  };
  return (
    <span className="relative block">
      <input {...rest} id={id} className={`field num pr-9 ${bad ? 'border-bad!' : ''}`} inputMode="decimal" value={text} placeholder={placeholder} aria-invalid={bad || undefined}
        onChange={(e) => { setText(e.target.value); const v = parse(e.target.value); setBad(v === undefined); if (v !== undefined) { setSeen(v); onChange(v, true); } else onChange(value, false); }}
        onBlur={() => { const v = parse(text); if (v !== undefined) setText(show(v)); }} />
      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-soft">€</span>
    </span>
  );
}
