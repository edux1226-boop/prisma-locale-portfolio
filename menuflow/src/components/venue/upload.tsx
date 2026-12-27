'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/feedback';
import { mediaUrl } from '@/lib/media';

export function ImageUpload({ rid, kind, value, onChange, label, contain }: { rid: string; kind: 'photo' | 'logo' | 'cover'; value: string | null; onChange: (key: string | null) => void; label: string; contain?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const send = async (file?: File) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) return toast('bad', 'L\'immagine supera i 12 MB.');
    setBusy(true);
    try {
      const r = await fetch(`/api/locale/${rid}/upload?kind=${kind}`, { method: 'POST', body: file });
      const d = await r.json().catch(() => ({}));
      if (r.ok) onChange(d.key); else toast('bad', d.error ?? 'Caricamento non riuscito. Riprova.');
    } catch { toast('bad', 'Connessione assente: l\'immagine non è stata caricata.'); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  return (
    <div className="flex flex-wrap items-center gap-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); send(e.dataTransfer.files[0]); }}>
      {value ? <img src={mediaUrl(value, true)} alt={label} className={`h-24 rounded-lg border border-line bg-raise ${contain ? 'w-32 object-contain p-2' : kind === 'cover' ? 'w-44 object-cover' : 'w-24 object-cover'}`} />
        : <span className={`grid h-24 place-items-center rounded-lg border border-dashed border-line text-soft ${kind === 'photo' ? 'w-24' : 'w-32'}`}><ImagePlus size={26} aria-hidden /></span>}
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" aria-label={label} tabIndex={-1} onChange={(e) => send(e.target.files?.[0])} />
        <Button busy={busy} onClick={() => input.current?.click()}>{value ? 'Cambia' : 'Carica'}</Button>
        {value && <Button look="quiet" onClick={() => onChange(null)}><Trash2 size={18} aria-hidden />Togli</Button>}
      </div>
    </div>
  );
}
