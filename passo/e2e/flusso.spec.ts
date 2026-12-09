import { expect, test } from '@playwright/test';

/**
 * Il giro più importante dell'app, come lo farebbe una persona al primo giorno:
 * crea un task → lo completa → lo ritrova nello storico e nelle statistiche.
 */
test('crea un task, completalo, ritrovalo in Storico e Statistiche', async ({ page }) => {
  const errori: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errori.push(m.text());
  });
  page.on('pageerror', (e) => errori.push(e.message));

  await page.goto('/');

  // Onboarding: nome, due schermate, nessun task suggerito.
  await page.getByPlaceholder('Per salutarti la mattina').fill('Prova');
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  const scelti = page.locator('[aria-pressed="true"]');
  for (let i = await scelti.count(); i > 0; i--) await scelti.first().click();
  await page.getByRole('button', { name: /^Comincia/ }).click();

  // Crea il task.
  const titolo = 'Leggere dieci pagine';
  await page.getByRole('button', { name: /Aggiungi un task per oggi|Crea il primo task/ }).first().click();
  await page.getByPlaceholder('Cosa vuoi fare?').fill(titolo);
  await page.getByPlaceholder('Cosa vuoi fare?').press('Enter');
  const card = page.getByRole('button', { name: `${titolo}: da fare, tocca per segnarlo fatto` });
  await expect(card).toBeVisible();

  // Completalo.
  await card.click();
  await expect(page.getByRole('button', { name: `${titolo}: fatto, tocca per annullare` })).toBeVisible();
  await expect(page.getByText('1 di 1 fatto')).toBeVisible();

  // Storico: il giorno di oggi è al 100% e il task è tra i fatti.
  await page.getByRole('navigation').getByText('Storico').click();
  const oggi = page.locator('[aria-current="date"]');
  await expect(oggi).toHaveAttribute('aria-label', /100% completato/);
  await oggi.click();
  await expect(page.getByRole('heading', { name: /^Fatti/ })).toBeVisible();
  await expect(page.getByText(titolo)).toBeVisible();

  // Statistiche: un task fatto nel periodo.
  await page.getByRole('navigation').getByText('Statistiche').click();
  await expect(page.locator('dt:text-is("Task fatti") + dd')).toHaveText('1');

  // Dopo un ricaricamento i dati ci sono ancora (IndexedDB).
  await page.goto('/');
  await expect(page.getByRole('button', { name: `${titolo}: fatto, tocca per annullare` })).toBeVisible();

  expect(errori, errori.join('\n')).toEqual([]);
});

/** Il giro della palestra: crea la scheda, fai una seduta, ritrovala con i pesi pronti per la prossima. */
test('crea la scheda, chiudi una seduta, ritrovala con i progressi', async ({ page }) => {
  const errori: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errori.push(m.text());
  });
  page.on('pageerror', (e) => errori.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: /^Comincia/ }).click();

  await page.getByRole('navigation').getByText('Fisico').click();
  await page.getByRole('button', { name: 'Crea la scheda' }).click();
  await expect(page.getByText(/Settimana 1 di 26|Si comincia/)).toBeVisible();

  await page.getByRole('button', { name: /Inizia la seduta A|Allenati lo stesso/ }).click();
  await expect(page.getByRole('heading', { name: 'Seduta A' })).toBeVisible();

  // Il peso della prima serie passa alle altre; spunta le tre serie dello squat.
  const squat = page.getByRole('region', { name: 'Squat con bilanciere' });
  await squat.getByRole('textbox', { name: 'Serie 1, chili' }).fill('60');
  await expect(squat.getByRole('textbox', { name: 'Serie 3, chili' })).toHaveValue('60');
  for (const n of [1, 2, 3]) await squat.getByRole('button', { name: `Serie ${n} fatta` }).click();
  await expect(page.getByRole('timer')).toContainText('Recupero');

  // Dopo un ricaricamento la seduta è ancora lì (si lascia a IndexedDB il tempo di scrivere).
  await expect(squat.getByRole('button', { name: 'Serie 3 fatta' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Squat con bilanciere' }).getByRole('button', { name: 'Serie 3 fatta' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Finisci la seduta' }).click();
  await page.getByRole('button', { name: 'Finisci', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Seduta chiusa' })).toBeVisible();
  await page.getByRole('button', { name: 'Fatto', exact: true }).click();

  // La prossima è la B, e lo squat ha già il suo punto nei progressi.
  await expect(page.getByText('Ultime sedute')).toBeVisible();
  await expect(page.getByText('Prossima: Seduta B · Stacco e tirate')).toBeVisible();
  await page.getByText('Progressi', { exact: true }).click();
  await expect(page.getByText('Squat con bilanciere')).toBeVisible();

  expect(errori, errori.join('\n')).toEqual([]);
});
