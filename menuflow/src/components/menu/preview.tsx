'use client';
import { useEffect, useState } from 'react';
import type { Snapshot } from '@/lib/menu';
import { MenuApp } from './menu-app';

/** Vive dentro l'iframe dell'editor: riceve la bozza a ogni modifica, prima ancora del salvataggio. */
export function Preview({ slug, initial, showAllergens, soldOut }: { slug: string; initial: Snapshot; showAllergens: boolean; soldOut: string[] }) {
  const [snap, setSnap] = useState(initial);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'menu-preview') return;
      setSnap((s) => ({ ...s, ...e.data.snap }));
      if (e.data.to) document.getElementById(`c-${e.data.to}`)?.scrollIntoView({ behavior: 'smooth' });
    };
    addEventListener('message', on);
    if (parent !== window) parent.postMessage({ type: 'menu-preview-ready' }, location.origin);
    return () => removeEventListener('message', on);
  }, []);
  return <MenuApp slug={slug} snap={snap} soldOut={soldOut} showAllergens={showAllergens} preview />;
}
