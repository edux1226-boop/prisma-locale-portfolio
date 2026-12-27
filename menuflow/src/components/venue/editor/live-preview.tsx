'use client';
import { useEffect, useRef } from 'react';
import type { Snapshot } from '@/lib/menu';

/** Telefono accanto all'editor. Riceve ogni modifica mentre la si scrive. */
export function LivePreview({ rid, snap, to, className = '' }: { rid: string; snap: Partial<Snapshot>; to?: string; className?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(snap);
  latest.current = snap;
  const post = (scroll?: string) => frame.current?.contentWindow?.postMessage({ type: 'menu-preview', snap: latest.current, to: scroll }, location.origin);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.type === 'menu-preview-ready') post(to); };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  });
  useEffect(() => { const id = setTimeout(() => post(), 80); return () => clearTimeout(id); }, [snap]);
  useEffect(() => { if (to) post(to); }, [to]);
  return <iframe ref={frame} src={`/anteprima/${rid}`} title="Anteprima del menù" className={`w-full rounded-[1.6rem] border-[6px] border-ink bg-panel ${className}`} />;
}
