'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyField } from '@/components/ui/copy';
import { useAct } from '@/components/ui/feedback';
import { Badge, Field, Input } from '@/components/ui/kit';
import { fmtDateTime } from '@/lib/dates';
import { addAdminAction, saveSettingsAction, toggleAdminAction } from '@/server/actions/admin';
import type { PlatformSettings } from '@/server/settings';

export function SettingsForm({ settings }: { settings: PlatformSettings }) {
  const [f, setF] = useState(settings);
  const [run, busy] = useAct();
  const text = (k: Exclude<keyof PlatformSettings, 'grace_days'>, label: string, hint?: string, type = 'text') => <Field label={label} hint={hint}><Input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveSettingsAction(f), { ok: 'Impostazioni salvate' }); }}>
      {text('brand_name', 'Nome del prodotto', 'Cambia ovunque: pannelli, email, titoli delle pagine e informativa')}
      <div className="grid gap-4 sm:grid-cols-2">{text('support_email', 'Email di assistenza', undefined, 'email')}{text('support_phone', 'Telefono di assistenza')}</div>
      {text('legal_name', 'Ragione sociale', 'Serve all\'informativa privacy dei menù')}
      {text('legal_address', 'Sede legale')}
      <div className="grid gap-4 sm:grid-cols-2">{text('vat_number', 'Partita IVA')}{text('privacy_email', 'Email per la privacy', undefined, 'email')}</div>
      <Field label="Giorni di tolleranza dopo la scadenza" hint="In questi giorni il menù resta online anche se il rinnovo non è ancora arrivato"><Input type="number" min={0} max={60} className="w-28!" value={f.grace_days} onChange={(e) => setF({ ...f, grace_days: +e.target.value })} /></Field>
      <Button type="submit" look="primary" busy={busy}>Salva le impostazioni</Button>
    </form>
  );
}
export function Admins({ rows, me }: { rows: { id: string; name: string; email: string; disabled: boolean; last_login_at: Date | null }[]; me: string }) {
  const [run, busy] = useAct();
  const [f, setF] = useState({ name: '', email: '' });
  const [link, setLink] = useState('');
  return (
    <div className="space-y-5">
      <ul className="divide-y divide-line">{rows.map((u) => <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"><span className="min-w-0"><span className="block font-medium">{u.name || u.email} {u.disabled && <Badge tone="bad">Disattivato</Badge>}</span><span className="block text-sm text-soft">{u.email}, {u.last_login_at ? `ultimo accesso ${fmtDateTime(u.last_login_at)}` : 'mai entrato'}</span></span>
        {u.id === me ? <Badge>Sei tu</Badge> : <Button size="sm" busy={busy} onClick={() => run(() => toggleAdminAction(u.id, !u.disabled), { ok: u.disabled ? 'Account riattivato' : 'Account disattivato' })}>{u.disabled ? 'Riattiva' : 'Disattiva'}</Button>}</li>)}</ul>
      <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); run(() => addAdminAction(f.name, f.email), { ok: 'Amministratore aggiunto', done: (d) => { setLink(d.link); setF({ name: '', email: '' }); } }); }}>
        <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Button type="submit" busy={busy}>Invita</Button>
      </form>
      {link && <div className="space-y-2"><p className="text-soft">Link per scegliere la password, vale 7 giorni:</p><CopyField value={link} label="Link di invito" /></div>}
    </div>
  );
}
