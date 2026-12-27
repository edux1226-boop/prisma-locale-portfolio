'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Sheet({ open, onClose, label, closeLabel, style, children }: { open: boolean; onClose: () => void; label: string; closeLabel: string; style: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) { d.showModal(); d.scrollTop = 0; }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="m-sheet" style={{ ...style, fontFamily: 'var(--m-body)' }} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div><button className="m-sheet-x" onClick={onClose} aria-label={closeLabel}><X size={20} /></button>{children}</div>}
    </dialog>
  );
}
