import { describe, expect, it } from 'vitest';
import { changePasswordAction, loginAction, pairDeviceAction, requestResetAction, setPasswordAction } from '@/server/actions/auth';
import { addDeviceAction } from '@/server/actions/venue';
import { getSession, issueToken } from '@/server/auth';
import { system } from '@/server/db';
import { saveImage } from '@/server/storage';
import { request } from './helpers/next';
import { as, ownerOf, venue } from './helpers/world';

let ip = 1;
const fresh = () => { request.headers = new Headers({ 'x-forwarded-for': `10.1.0.${++ip}` }); };
const enter = async (email: string, password: string) => { const f = new FormData(); f.set('email', email); f.set('password', password); try { return await loginAction(null, f); } catch (e) { return String(e); } };
const mail = async (id: string) => (await system((sql) => sql<{ email: string; password_hash: string | null }[]>`select email, password_hash from users where id = ${id}`))[0];
const invite = async (id: string) => (await issueToken(id, 'invite')).split('/').at(-1)!;
const choose = async (token: string, password: string) => { try { return await setPasswordAction(token, password); } catch (e) { return String(e); } };

describe('accesso', () => {
  it('invito, password, ingresso; il link vale una volta', async () => {
    fresh(); const v = await venue(), token = await invite(v.userId);
    expect(await choose(token, 'corta')).toMatchObject({ ok: false });
    expect(await choose(token, 'una-frase-lunga-1')).toContain('redirect');
    expect(await choose(token, 'una-frase-lunga-2')).toMatchObject({ ok: false });
    const u = await mail(v.userId); expect(u.password_hash).toMatch(/^scrypt\$/); expect(u.password_hash).not.toContain('frase');
    await as(null); expect(await enter(u.email, 'sbagliata-sbagliata')).toMatchObject({ error: 'Email o password non corrette.' });
    expect(await enter(u.email.toUpperCase(), 'una-frase-lunga-1')).toContain('redirect'); expect(await getSession()).toMatchObject({ kind: 'owner', rid: v.rid });
  });
  it('un\'email inesistente riceve la stessa risposta', async () => { fresh(); expect(await enter('nessuno@test.local', 'qualcosa-di-lungo')).toMatchObject({ error: 'Email o password non corrette.' }); });
  it('dopo 8 tentativi l\'account si ferma, anche da indirizzi diversi', async () => {
    const v = await venue(); await choose(await invite(v.userId), 'una-frase-lunga-1'); const { email } = await mail(v.userId);
    for (let i = 0; i < 8; i++) { fresh(); await enter(email, 'no-no-no-no'); }
    fresh(); expect(await enter(email, 'una-frase-lunga-1')).toMatchObject({ error: expect.stringContaining('Troppi tentativi') });
  });
  it('cambiare password disconnette gli altri dispositivi', async () => {
    fresh(); const v = await venue(); await choose(await invite(v.userId), 'una-frase-lunga-1'); const old = request.cookies.get('mf_session')!;
    expect(await changePasswordAction('sbagliata-del-tutto', 'altra-frase-lunga')).toMatchObject({ ok: false });
    expect(await changePasswordAction('una-frase-lunga-1', 'altra-frase-lunga')).toMatchObject({ ok: true });
    expect(await getSession()).not.toBeNull(); request.cookies.set('mf_session', old); expect(await getSession()).toBeNull();
  });
  it('nel database il gettone di sessione è cifrato', async () => {
    const v = await venue(); await as({ user_id: v.userId });
    expect((await system((sql) => sql`select 1 from sessions where id = ${request.cookies.get('mf_session')!}`)).length).toBe(0);
  });
  it('senza email configurata il recupero lo dice, invece di fingere', async () => { fresh(); expect(await requestResetAction('x@test.local')).toMatchObject({ ok: false, error: expect.stringContaining('non è ancora attivo') }); });
  it('tablet: il codice vale una volta e scade', async () => {
    fresh(); const v = await venue(); await ownerOf(v);
    const add = async () => { await as({ user_id: v.userId }); const r = await addDeviceAction(v.rid, { name: 'Cucina', kind: 'kitchen' }); if (!r.ok) throw new Error(r.error); return r.data; };
    const pair = async (c: string) => { try { return await pairDeviceAction(c); } catch (e) { return String(e); } };
    const code = await add(); await as(null);
    expect(await pair(code)).toContain('redirect'); expect(await getSession()).toMatchObject({ kind: 'device', device: 'kitchen', rid: v.rid });
    await as(null); expect(await pair(code)).toMatchObject({ ok: false });
    const second = await add(); await system((sql) => sql`update devices set pairing_expires_at = now() - interval '1 second' where restaurant_id = ${v.rid}`);
    expect(await pair(second)).toMatchObject({ ok: false });
  });
});
describe('caricamenti', () => {
  it('accetta solo immagini vere', async () => {
    const v = await venue(); for (const x of ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', '<html><script>1</script>', 'GIF89a']) await expect(saveImage(v.rid, 'photo', Buffer.from(x))).rejects.toThrow();
  });
});
