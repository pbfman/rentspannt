import { beispiel, expect, grosserBetrag, istHandy, plusAn, reiter, test } from './hilfen';

test('Ein Vorschlag legt eine Simulation an, „Aktuell“ bleibt unverändert', async ({ page }) => {
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
  await expect(page.getByText('Zahlen nebeneinander')).toBeVisible();
  await reiter(page, 'Übersicht');
  expect(await grosserBetrag(page)).toBe(vorher);
  // Der zweite Vorschlag überschreibt nichts, sondern fragt
  await page.getByRole('button', { name: /Alles erst ab/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Daneben anlegen?');
  await page.getByRole('button', { name: /Simulation A ersetzen/ }).click();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('.lg button').filter({ hasText: 'AVD' })).toBeVisible();
});

test('Zehn Simulationen anlegen, fünf liegen nebeneinander', async ({ page }) => {
  await beispiel(page);
  await plusAn(page);
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen' }).click();
  for (let i = 0; i < 10; i++) {
    await page.locator('#kopf .nb').click();
    await page.getByRole('dialog').getByRole('button', { name: /110 € mehr/ }).click();
  }
  await page.locator('#kopf .nb').click();
  await expect(page.getByText(/Mehr als 10 Simulationen gehen nicht/)).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  await expect(page.locator('.lg button[aria-checked=true]')).toHaveCount(6);      // Aktuell und fünf
  await expect(page.locator('.lg button')).toHaveCount(11);
  await page.locator('.lg button[aria-checked=false]').first().click();
  await expect(page.getByText(/Bis zu 5 nebeneinander/)).toBeVisible();
});

test('Posten ausblenden, ändern und beste Aufteilung', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  await page.getByRole('switch', { name: 'Depot mitrechnen' }).click();
  await expect(page.getByText('ausgeblendet')).toBeVisible();
  await plusAn(page);
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen' }).click();
  await page.getByRole('button', { name: /Beste Aufteilung finden/ }).click();
  await expect(page.getByText(/Aufteilungen probiert/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Als Simulation anlegen' }).click();
  await expect(page.getByText(/Beste Aufteilung/).first()).toBeVisible();
});

test('Ereignisse lassen sich je Simulation abschalten, „Aktuell“ behält sie', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /Wunsch und Annahmen/ }).click();
  await page.getByLabel('Ereignis hinzufügen').selectOption('einmalzahlung');
  await reiter(page, 'Simulation');
  const schalter = page.getByRole('switch', { name: /Einmalzahlung ab \d+ in Simulation A/ });
  await schalter.click();
  await expect(schalter).not.toBeChecked();
  await expect(page.getByText('Ereignisse geändert').first()).toBeVisible();
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /Wunsch und Annahmen/ }).click();
  await expect(page.getByRole('switch', { name: 'Einmalzahlung mitrechnen' })).toBeChecked();
});
