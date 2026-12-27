'use server';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { act } from '../action';
import { audit } from '../audit';
import { newDigits, sha256 } from '../crypto';
import { asTenant } from '../db';
import { actorOf, assertCanEdit } from '../menu';
import { checkoutUrl, portalUrl } from '../stripe';
import { VenueInfoSchema } from '../venues';
import { workspaceFor } from '../workspace';

export async function saveInfoAction(rid: string, input: z.input<typeof VenueInfoSchema> | Record<string, string>) {
  return act('venue.info', async () => {
    const w = await workspaceFor(rid);
    const d = VenueInfoSchema.parse(input);
    const r = w.restaurant;
    // I recapiti interni si possono sempre aggiornare; ciò che si vede nel menù segue i limiti del piano.
    if (d.name !== r.name || d.kind !== r.kind || d.phone !== r.phone || d.address !== r.address || d.description !== r.description) await assertCanEdit(w);
    await asTenant(rid, async (sql) => {
      await sql`update restaurants set ${sql(d as Record<string, unknown>)}`;
      await audit(sql, actorOf(w), rid, 'venue.info', 'Dati del locale aggiornati');
    });
  });
}

const SettingsSchema = z.object({ ordering: z.boolean(), waiter_call: z.boolean(), bill_request: z.boolean(), require_open_table: z.boolean() });
export async function saveServiceSettingsAction(rid: string, input: z.input<typeof SettingsSchema>) {
  return act('venue.service', async () => {
    const w = await workspaceFor(rid, { feature: 'ordering' });
    const d = SettingsSchema.parse(input);
    await asTenant(rid, async (sql) => {
      await sql`update restaurants set settings = settings || ${sql.json(d)}`;
      await audit(sql, actorOf(w), rid, 'venue.service', d.ordering ? 'Regole degli ordini aggiornate' : 'Ordini dal tavolo messi in pausa', d);
    });
  });
}

export async function addDeviceAction(rid: string, input: { name: string; kind: string }) {
  return act('device.add', async () => {
    const w = await workspaceFor(rid, { feature: 'ordering' });
    const d = z.object({ name: z.string().trim().min(2, 'Dai un nome al tablet').max(40), kind: z.enum(['kitchen', 'floor']) }).parse(input);
    const code = newDigits(8);
    await asTenant(rid, async (sql) => {
      const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from devices where revoked_at is null`;
      if (n >= 20) throw new AppError('Si possono collegare al massimo 20 dispositivi.');
      await sql`insert into devices ${sql({ restaurant_id: rid, ...d, pairing_hash: sha256(code), pairing_expires_at: new Date(Date.now() + 15 * 60_000) })}`;
      await audit(sql, actorOf(w), rid, 'device.add', `Nuovo dispositivo: ${d.name}`);
    });
    return code;
  });
}
export async function newPairingAction(rid: string, id: string) {
  return act('device.pairing', async () => {
    await workspaceFor(rid, { feature: 'ordering' });
    const code = newDigits(8);
    const r = await asTenant(rid, (sql) => sql`update devices set pairing_hash = ${sha256(code)}, pairing_expires_at = now() + interval '15 minutes' where id = ${z.uuid().parse(id)} and revoked_at is null returning 1`);
    if (!r.length) throw new AppError('Dispositivo non trovato.');
    return code;
  });
}
export async function revokeDeviceAction(rid: string, id: string) {
  return act('device.revoke', async () => {
    const w = await workspaceFor(rid);
    await asTenant(rid, async (sql) => {
      const [d] = await sql<{ name: string }[]>`update devices set revoked_at = now(), pairing_hash = null where id = ${z.uuid().parse(id)} returning name`;
      if (!d) throw new AppError('Dispositivo non trovato.');
      await audit(sql, actorOf(w), rid, 'device.revoke', `Dispositivo scollegato: ${d.name}`);
    });
  });
}

export async function checkoutAction(rid: string) {
  return act('stripe.checkout', async () => checkoutUrl(await workspaceFor(rid, { evenIfBlocked: true })));
}
export async function portalAction(rid: string) {
  return act('stripe.portal', async () => portalUrl(await workspaceFor(rid, { evenIfBlocked: true })));
}
