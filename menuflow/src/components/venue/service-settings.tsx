'use client';
import { useState } from 'react';
import { ChefHat, HandPlatter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Confirm, Dialog, useAct } from '@/components/ui/feedback';
import { Badge, Check, Field, Input, Select } from '@/components/ui/kit';
import { addDeviceAction, newPairingAction, revokeDeviceAction, saveServiceSettingsAction } from '@/server/actions/venue';

type Rules = { ordering: boolean; waiter_call: boolean; bill_request: boolean; require_open_table: boolean };
export function ServiceRules({ rid, rules }: { rid: string; rules: Rules }) {
  const [f, setF] = useState(rules);
  const [run, busy] = useAct();
  const box = (k: keyof Rules, label: string, hint: string) => <Check label={label} hint={hint} checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />;
  return (
    <div>
      {box('ordering', 'Accetta ordini dal telefono', 'Se lo togli, il menù resta visibile ma i clienti non possono ordinare.')}
      {box('require_open_table', 'Si ordina solo se il tavolo è stato aperto dal personale', 'Consigliato se temi scherzi: chi ha fotografato il QR non può ordinare da casa.')}
      {box('waiter_call', 'I clienti possono chiamare il cameriere', 'La chiamata compare subito in Sala.')}
      {box('bill_request', 'I clienti possono chiedere il conto', 'Il conto si paga comunque alla cassa.')}
      <Button className="mt-3" look="primary" busy={busy} disabled={JSON.stringify(f) === JSON.stringify(rules)} onClick={() => run(() => saveServiceSettingsAction(rid, f), { ok: 'Regole salvate' })}>Salva le regole</Button>
    </div>
  );
}

export type DeviceView = { id: string; name: string; kind: 'kitchen' | 'floor'; paired: boolean; seen: string | null };
export function Devices({ rid, devices, address }: { rid: string; devices: DeviceView[]; address: string }) {
  const [f, setF] = useState({ name: '', kind: 'kitchen' });
  const [code, setCode] = useState<string | null>(null);
  const [run, busy] = useAct();
  return (
    <div className="space-y-5">
      <p className="text-soft">Ogni tablet ha un accesso suo, limitato alla cucina o alla sala: non vede menù, statistiche o pagamenti.</p>
      {devices.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line">{devices.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 p-3 sm:px-4">{d.kind === 'kitchen' ? <ChefHat size={22} aria-label="Cucina" /> : <HandPlatter size={22} aria-label="Sala" />}<span className="min-w-0 flex-1 basis-40"><b className="block font-medium">{d.name}</b><span className="text-sm text-soft">{d.paired ? d.seen ? `Ultimo uso: ${d.seen}` : 'Collegato' : <Badge tone="warn">Da collegare</Badge>}</span></span>
          <Button size="sm" busy={busy} onClick={() => run(() => newPairingAction(rid, d.id), { done: setCode })}>Nuovo codice</Button><Confirm size="sm" look="danger" label="Scollega" title={`Scollegare «${d.name}»?`} body="Lo schermo si blocca subito. Per usarlo di nuovo servirà un codice nuovo." confirm="Scollega" ok="Dispositivo scollegato" action={() => revokeDeviceAction(rid, d.id)} /></li>))}</ul>}
      <form className="grid items-end gap-3 sm:grid-cols-[1fr_11rem_auto]" onSubmit={(e) => { e.preventDefault(); run(() => addDeviceAction(rid, f), { done: (c) => { setCode(c); setF({ ...f, name: '' }); } }); }}>
        <Field label="Nome del tablet"><Input required minLength={2} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Per esempio: Tablet cucina" /></Field>
        <Field label="A cosa serve"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="kitchen">Cucina</option><option value="floor">Sala</option></Select></Field>
        <Button type="submit" busy={busy}>Aggiungi</Button>
      </form>
      <Dialog open={!!code} onClose={() => setCode(null)} title="Collega il tablet">
        <ol className="list-decimal space-y-2 pl-5"><li>Sul tablet apri <b className="break-all">{address}</b></li><li>Scrivi questo codice:</li></ol>
        <p className="num my-5 rounded-lg bg-raise py-4 text-center text-4xl font-semibold tracking-[.1em]">{code?.slice(0, 4)} {code?.slice(4)}</p><p className="text-soft">Vale 15 minuti e si usa una volta sola.</p>
      </Dialog>
    </div>
  );
}
