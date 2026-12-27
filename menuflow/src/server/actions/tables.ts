'use server';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { QrStyleSchema, type QrStyle } from '@/lib/qr';
import { act } from '../action';
import { audit } from '../audit';
import { newCode } from '../crypto';
import { asTenant } from '../db';
import { actorOf } from '../menu';
import { addTables } from '../venues';
import { workspaceFor } from '../workspace';

const uuid = z.uuid('Elemento non valido.');
const short = z.string().trim().max(40);

export async function addTablesAction(rid: string, input: { count: number; area: string }) {
  return act('tables.add', async () => {
    const w = await workspaceFor(rid, { feature: 'table_qr' });
    const d = z.object({ count: z.number().int().min(1, 'Scrivi quanti tavoli aggiungere').max(100, 'Aggiungi al massimo 100 tavoli per volta'), area: short }).parse(input);
    return asTenant(rid, async (sql) => {
      const n = await addTables(sql, rid, d.count, d.area);
      await audit(sql, actorOf(w), rid, 'tables.add', `${n === 1 ? 'Aggiunto un tavolo' : `Aggiunti ${n} tavoli`}`);
      return n;
    });
  });
}
export async function saveTableAction(rid: string, id: string, input: { number: number; label: string; area: string }) {
  return act('tables.save', async () => {
    await workspaceFor(rid, { feature: 'table_qr' });
    const d = z.object({ number: z.number().int().min(1).max(9999), label: short, area: short }).parse(input);
    await asTenant(rid, async (sql) => {
      const [same] = await sql`select 1 from dining_tables where number = ${d.number} and id <> ${uuid.parse(id)}`;
      if (same) throw new AppError(`Il tavolo ${d.number} esiste già.`);
      await sql`update dining_tables set ${sql(d)} where id = ${id}`;
    });
  });
}
export async function deleteTableAction(rid: string, id: string) {
  return act('tables.delete', async () => {
    const w = await workspaceFor(rid, { feature: 'table_qr' });
    await asTenant(rid, async (sql) => {
      const [open] = await sql`select 1 from table_sessions where table_id = ${uuid.parse(id)} and closed_at is null`;
      if (open) throw new AppError('Il tavolo è occupato: chiudilo dalla sala prima di eliminarlo.');
      const [t] = await sql<{ number: number }[]>`delete from dining_tables where id = ${id} returning number`;
      if (!t) throw new AppError('Il tavolo non esiste più.');
      await audit(sql, actorOf(w), rid, 'tables.delete', `Tavolo ${t.number} eliminato: il suo QR non funziona più`);
    });
  });
}
export async function toggleQrAction(rid: string, id: string, active: boolean) {
  return act('qr.toggle', async () => {
    const w = await workspaceFor(rid);
    await asTenant(rid, async (sql) => {
      const [q] = await sql<{ table_id: string | null }[]>`update qr_codes set active = ${active} where id = ${uuid.parse(id)} returning table_id`;
      if (!q) throw new AppError('QR non trovato.');
      // Chi lo aveva già inquadrato non può continuare a ordinare da un codice spento.
      if (!active && q.table_id) await sql`update dining_tables set access_valid_from = now() where id = ${q.table_id}`;
      await audit(sql, actorOf(w), rid, 'qr.toggle', active ? 'QR riattivato' : 'QR disattivato');
    });
  });
}
export async function saveQrStyleAction(rid: string, input: QrStyle) {
  return act('qr.style', async () => {
    await workspaceFor(rid);
    const d = QrStyleSchema.parse(input);
    await asTenant(rid, (sql) => sql`update restaurants set qr_style = ${sql.json(d)}`);
  });
}
export async function renewQrAction(rid: string, id: string) {
  return act('qr.renew', async () => {
    const w = await workspaceFor(rid);
    await asTenant(rid, async (sql) => {
      const [q] = await sql<{ table_id: string | null }[]>`update qr_codes set code = ${newCode()} where id = ${uuid.parse(id)} returning table_id`;
      if (!q) throw new AppError('QR non trovato.');
      if (q.table_id) await sql`update dining_tables set access_valid_from = now() where id = ${q.table_id}`;
      await audit(sql, actorOf(w), rid, 'qr.regenerate', 'Codice QR rigenerato: quello stampato non funziona più');
    });
  });
}
