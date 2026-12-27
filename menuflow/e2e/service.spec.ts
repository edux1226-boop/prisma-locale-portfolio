import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import postgres from 'postgres';

const ADMIN_DB = process.env.E2E_DATABASE_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/menuflow_test_e2e';
/** Ogni persona usa il proprio dispositivo. Qualunque errore in console fa fallire la prova. */
const problems: string[] = [];
async function person(browser: Browser, name: string, phone = false): Promise<[BrowserContext, Page]> {
  const c = await browser.newContext(phone ? devices['Pixel 7'] : {});
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
  p.on('response', (r) => { if (r.status() === 404) problems.push(`${name}: 404 ${r.url()}`); });
  return [c, p];
}
const choosePassword = async (p: Page, link: string) => {
  await p.goto(link);
  for (const i of [0, 1]) await p.locator('input[type=password]').nth(i).fill('una-frase-di-prova');
  await p.getByRole('button', { name: 'Salva ed entra' }).click();
};

test('dal nuovo cliente al conto', async ({ browser, baseURL }) => {
  const sql = postgres(ADMIN_DB, { max: 1 }), [{ link }] = await sql<{ link: string }[]>`select link from e2e_note`; await sql.end();
  const [, admin] = await person(browser, 'amministratore');
  await choosePassword(admin, link);
  await expect(admin.getByRole('heading', { name: 'Panoramica' })).toBeVisible();

  let access = '';
  await test.step('l\'amministratore crea un cliente Premium', async () => {
    await admin.getByRole('link', { name: 'Nuovo cliente' }).click();
    await admin.getByLabel('Nome del locale').fill('Trattoria di Prova');
    await admin.getByLabel(/^Email/).fill('oste@test.local');
    await admin.getByRole('radio', { name: /Premium/ }).check();
    await admin.getByLabel(/^Tavoli/).fill('3');
    await admin.getByRole('button', { name: 'Crea il cliente' }).click();
    access = await admin.getByLabel('Link di accesso').inputValue();
    expect(access).toContain('/password/');
  });

  const [, owner] = await person(browser, 'ristoratore', true);
  let rid = '';
  await test.step('il ristoratore entra e prepara il menù dal telefono', async () => {
    await choosePassword(owner, access); await owner.waitForURL(/\/locale\//);
    rid = /locale\/([0-9a-f-]+)/.exec(owner.url())![1];
    await owner.goto(`/locale/${rid}/menu`);
    await owner.getByRole('button', { name: /categoria/i }).first().click();
    await owner.locator('dialog[open]').getByLabel(/^Nome/).first().fill('Primi'); await owner.getByRole('button', { name: 'Salva categoria' }).click();
    for (const [name, price] of [['Carbonara', '12,00'], ['Amatriciana', '11,50']]) {
      await owner.getByRole('button', { name: /aggiungi un piatto/i }).first().click();
      await owner.getByLabel('Nome del piatto').fill(name); await owner.getByRole('textbox', { name: /^Prezzo/ }).fill(price);
      await owner.getByRole('button', { name: 'Salva piatto' }).click(); await expect(owner.getByText(name).first()).toBeVisible();
    }
    await owner.getByRole('button', { name: /^Pubblica/ }).first().click(); await owner.getByLabel(/Ho controllato prezzi/).check();
    await owner.getByRole('button', { name: 'Pubblica il menù' }).click(); await expect(owner.getByText('I clienti vedono già')).toBeVisible();
  });

  const [kitchenCtx, kitchen] = await person(browser, 'cucina');
  await test.step('il tablet della cucina si collega con il codice', async () => {
    await owner.goto(`/locale/${rid}/impostazioni`); await owner.getByLabel('Nome del tablet').fill('Cucina'); await owner.getByRole('button', { name: 'Aggiungi', exact: true }).click();
    const code = (await owner.locator('dialog[open]').getByText(/^\d{4} \d{4}$/).innerText()).trim();
    await kitchen.goto('/dispositivo'); await kitchen.getByLabel(/^Codice/).fill(code); await kitchen.getByRole('button', { name: /Collega/ }).click();
    await kitchen.waitForURL(/\/cucina\//); await kitchen.getByRole('button', { name: 'Inizia il servizio' }).click();
    await kitchen.goto(`/locale/${rid}/menu`); await expect(kitchen).toHaveURL(/\/cucina\//); // niente altro è raggiungibile
    await kitchen.getByRole('button', { name: 'Inizia il servizio' }).click();
  });

  const [guestCtx, guest] = await person(browser, 'cliente', true);
  const db = postgres(ADMIN_DB, { max: 1 }), [{ code }] = await db<{ code: string }[]>`select q.code from qr_codes q join dining_tables t on t.id = q.table_id where t.number = 2`; await db.end();
  await test.step('il cliente inquadra il QR, ordina e la cucina riceve', async () => {
    await guest.goto(`/q/${code}`); await guest.getByText('Carbonara', { exact: true }).click(); await guest.getByRole('button', { name: /^Aggiungi/ }).click();
    await guest.getByText('Amatriciana', { exact: true }).click(); await guest.getByRole('button', { name: /^Aggiungi/ }).click();
    await guest.locator('.m-dock').getByText('23,50').click(); await guest.getByLabel(/Note per la cucina/).fill('Una senza pepe');
    // Senza rete l'ordine non parte e lo dice; al ritorno si riprova senza doppioni.
    await guestCtx.setOffline(true); await guest.getByRole('button', { name: 'Conferma e invia alla cucina' }).click(); await expect(guest.getByText(/Sei offline/)).toBeVisible();
    await guestCtx.setOffline(false); await guest.locator('dialog[open]').getByRole('button', { name: /invia|riprova/i }).last().dblclick();
    await expect(guest.getByRole('heading', { name: 'Ordine ricevuto' })).toBeVisible();
    const ticket = kitchen.getByRole('article', { name: 'Ordine 1, tavolo 2' }); await expect(ticket).toBeVisible({ timeout: 3000 }); await expect(ticket).toContainText('Una senza pepe');
    expect(await kitchen.getByRole('article').count()).toBe(1);
  });
  await test.step('la cucina lavora anche senza rete', async () => {
    const go = (name: string) => kitchen.getByRole('button', { name, exact: true }).click();
    await go('Inizia'); await kitchenCtx.setOffline(true); await go('Pronto'); await expect(kitchen.getByText(/Uno spostamento verrà inviato/)).toBeVisible();
    await kitchen.waitForTimeout(500); await kitchenCtx.setOffline(false); await expect(kitchen.getByText(/verrà inviato/)).toBeHidden();
  });
  await test.step('trascinare una comanda la sposta', async () => {
    const [from, to] = [await kitchen.getByRole('article').boundingBox(), await kitchen.getByRole('region', { name: 'In preparazione' }).boundingBox()];
    await kitchen.mouse.move(from!.x + 40, from!.y + 20); await kitchen.mouse.down(); await kitchen.mouse.move(to!.x + 150, to!.y + 200, { steps: 12 }); await kitchen.mouse.up();
    await expect(kitchen.getByRole('region', { name: 'In preparazione' }).getByRole('article')).toBeVisible(); await kitchen.getByRole('button', { name: 'Pronto', exact: true }).click();
  });
  await test.step('la sala serve, dà il conto e chiude il tavolo', async () => {
    await owner.goto(`/sala/${rid}`); await owner.getByRole('button', { name: 'Inizia il servizio' }).click();
    await owner.getByRole('button', { name: 'Portato' }).click();
    await guest.getByRole('button', { name: 'Torna al menù' }).click(); await guest.getByRole('button', { name: 'Tavolo 2' }).click(); await guest.getByRole('button', { name: 'Chiedi il conto' }).click();
    await expect(owner.getByText('Chiede il conto (23,50')).toBeVisible(); await owner.getByRole('button', { name: 'Fatto' }).click();
    await owner.locator('li button', { hasText: 'Occupato' }).click(); await owner.getByRole('button', { name: 'Chiudi il tavolo' }).click(); await expect(owner.getByText('Da pulire')).toBeVisible();
    await guest.reload(); await expect(guest.getByText('Carbonara', { exact: true })).toBeVisible(); await expect(guest.getByRole('button', { name: 'Tavolo 2' })).toHaveCount(0);
  });
  await test.step('PDF, QR, statistiche ed esportazione', async () => {
    for (const [u, type] of [[`/api/pdf/${rid}/menu`, 'pdf'], [`/api/pdf/${rid}/qr?per=6`, 'pdf'], [`/api/locale/${rid}/export`, 'json']]) { const r = await owner.request.get(u); expect(r.status(), u).toBe(200); expect(r.headers()['content-type']).toContain(type); }
    await owner.goto(`/locale/${rid}/statistiche`); await expect(owner.getByText('23,50').first()).toBeVisible();
    await owner.goto(`/locale/${rid}/ordini`); await expect(owner.getByText('Tavolo 2')).toBeVisible();
  });
  await test.step('il proprietario non entra nell\'area amministrativa', async () => { await owner.goto('/admin'); await expect(owner).toHaveURL(new RegExp(`${baseURL}/locale/`)); });
  await test.step('sospeso il cliente, menù e pannello si spengono', async () => {
    await admin.goto(`/admin/clienti/${rid}`); await admin.getByRole('button', { name: 'Sospendi l\'account' }).click(); await admin.locator('dialog[open]').getByRole('button', { name: 'Sospendi' }).click();
    await expect(admin.getByText('Sospeso', { exact: true }).first()).toBeVisible(); await guest.reload(); await expect(guest.getByText('Carbonara')).toHaveCount(0);
    await owner.goto(`/locale/${rid}/menu`); await expect(owner).toHaveURL(/abbonamento/);
  });
  expect(problems).toEqual([]);
});
