'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { ArrowLeft, LogOut, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/feedback';
import { Check, Field, Input, Select } from '@/components/ui/kit';
import { logoutAction } from '@/server/actions/auth';
import { TONES, type SoundPrefs, type useSound } from './sound';

export function ServiceBar({ title, venue, back, link, waiting, paused, sound, times, children }: {
  title: string; venue: string; back: string | null; link: 'live' | 'slow' | 'off'; waiting: number; paused: boolean; sound: ReturnType<typeof useSound>; times?: boolean; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { prefs: p, save } = sound;
  const minutes = (k: 'warn' | 'late', label: string) => <Field label={label}><Input type="number" min={1} max={180} value={p[k]} onChange={(e) => save({ [k]: Math.max(1, Math.min(180, Number(e.target.value) || 1)) } as Partial<SoundPrefs>)} /></Field>;
  return (
    <header className="shrink-0">
      <div className="flex items-center gap-2 border-b border-line bg-panel px-3 py-2 sm:gap-3 sm:px-4">
        {back ? <Link href={back} aria-label="Torna al pannello" className="grid size-11 place-items-center rounded-lg hover:bg-raise"><ArrowLeft size={22} /></Link>
          : <form action={async () => { await logoutAction(); }}><button aria-label="Scollega questo tablet" onClick={(e) => { if (!confirm('Scollegare questo tablet? Per usarlo di nuovo servirà un codice.')) e.preventDefault(); }} className="grid size-11 place-items-center rounded-lg hover:bg-raise"><LogOut size={20} /></button></form>}
        <h1 className="min-w-0 grow truncate text-xl font-semibold">{title} <span className="hidden font-normal text-soft sm:inline">{venue}</span></h1>
        {children}
        <span role="status" className="flex items-center gap-2 text-soft"><i className={`size-3 rounded-full ${link === 'live' ? 'bg-ok' : link === 'slow' ? 'bg-warn' : 'bg-bad'}`} /><span className="hidden md:inline">{link === 'live' ? 'In tempo reale' : link === 'slow' ? 'Aggiornamento ogni 5 secondi' : 'Senza rete'}</span></span>
        <button aria-label="Suono e avvisi" onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-lg hover:bg-raise">{p.on ? <Volume2 size={22} /> : <VolumeX size={22} className="text-bad" />}</button>
      </div>
      {link === 'off' && <p role="alert" className="flex items-center gap-3 bg-bad px-4 py-3 text-lg font-semibold text-bg"><WifiOff size={24} aria-hidden /><span>Connessione persa: i nuovi ordini non arrivano. {waiting ? `${waiting === 1 ? 'Uno spostamento verrà inviato' : `${waiting} spostamenti verranno inviati`} al ritorno della rete.` : 'Puoi continuare a spostare quelli sullo schermo.'}</span></p>}
      {paused && link !== 'off' && <p className="bg-warn-bg px-4 py-2 text-warn">Gli ordini dal telefono sono in pausa. Si riattivano dalle impostazioni del locale.</p>}
      <Dialog open={open} onClose={() => setOpen(false)} title="Suono e avvisi">
        <div className="space-y-4">
          <Check label="Suona quando arriva qualcosa di nuovo" checked={p.on} onChange={(e) => save({ on: e.target.checked })} />
          <Field label="Suono"><Select value={p.tone} onChange={(e) => { const tone = e.target.value as SoundPrefs['tone']; save({ tone }); sound.play({ ...p, tone, on: true }); }}>{Object.entries(TONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label={`Volume: ${p.volume}%`}><input type="range" min={10} max={100} step={10} value={p.volume} onChange={(e) => save({ volume: Number(e.target.value) })} className="h-11 w-full accent-[var(--accent)]" /></Field>
          <Check label="Ripeti finché qualcuno non se ne occupa" checked={p.repeat} onChange={(e) => save({ repeat: e.target.checked })} />
          {times && <div className="grid grid-cols-2 gap-3">{minutes('warn', 'Giallo dopo (minuti)')}{minutes('late', 'Rosso dopo (minuti)')}</div>}
          <Button onClick={() => sound.unlock().then(() => sound.play({ ...p, on: true }))}>Prova il suono</Button>
          <p className="text-sm text-soft">Queste scelte valgono solo per questo schermo. Controlla anche il volume del tablet.</p>
        </div>
      </Dialog>
    </header>
  );
}
export function StartScreen({ title, text, go }: { title: string; text: string; go: () => void }) {
  return <div className="fixed inset-0 z-40 grid place-items-center bg-bg/85 p-6"><div className="max-w-md rounded-2xl border border-line bg-panel p-7 text-center"><h2 className="text-2xl font-semibold">{title}</h2><p className="mt-2 mb-6 text-soft">{text}</p><Button look="primary" size="lg" className="w-full" autoFocus onClick={go}>Inizia il servizio</Button></div></div>;
}
