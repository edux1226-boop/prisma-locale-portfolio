'use client';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from './button';

export function CopyField({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={value} aria-label={label} className="field" onFocus={(e) => e.target.select()} />
      <Button onClick={async () => { await navigator.clipboard.writeText(value).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1800); }}>
        {done ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}{done ? 'Copiato' : 'Copia'}
      </Button>
    </div>
  );
}
