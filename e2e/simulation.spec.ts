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

test('Simulation mit eigenem Entnahme-Szenario: rechnet damit, „Aktuell“ bleibt, löschen räumt auf', async ({ page }) => {
  await beispiel(page); await plusAn(page);
  await reiter(page, 'Entnahme'); await page.locator('#kopf .nb').click(); await page.getByRole('dialog').getByRole('button', { name: 'Kapital erhalten' }).click();
  await reiter(page, 'Übersicht'); await page.locator('#szov').selectOption('1'); await expect(page.locator('.big').first()).toContainText('2.850');
  await reiter(page, 'Simulation'); if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  const wahl = page.locator('#sz-A'); await expect(wahl).toHaveValue(''); await wahl.selectOption('2');
  await expect(page.getByRole('button', { name: /^Simulation A Entnahme 2: Kapital erhalten/ })).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  const netto = page.locator('tr', { hasText: 'Netto, €' }).locator('td'); await expect(netto.nth(1)).toHaveText('2.850'); await expect(netto.nth(2)).not.toHaveText('2.850');
  await expect(page.getByText(/^\s*A: Szenario 2, Kapital erhalten/)).toBeVisible();
  // Umschalten für „Aktuell“ lässt die Simulation in Ruhe, und die Wahl übersteht das Neuladen
  const a = await netto.nth(2).textContent(); await page.locator('#szsim').selectOption('2'); await expect(netto.nth(1)).toHaveText(a!); await expect(netto.nth(2)).toHaveText(a!);
  await page.waitForTimeout(300); await page.reload(); await expect(page.locator('#szov')).toHaveValue('2');
  // Wird das Szenario gelöscht, gilt wieder „wie Aktuell“
  await reiter(page, 'Entnahme'); await page.getByRole('button', { name: 'Szenario 2 bearbeiten' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await reiter(page, 'Simulation'); if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click(); await expect(page.getByText(/Rechnet wie „Aktuell“/)).toBeVisible();
});

test('Zwei Fenster mit verschiedenen Szenarien überschreiben sich nicht endlos', async ({ page, context }) => {
  await beispiel(page); await plusAn(page); await reiter(page, 'Entnahme'); await page.locator('#kopf .nb').click(); await page.getByRole('dialog').getByRole('button', { name: 'Kapital erhalten' }).click(); await page.waitForTimeout(300);
  const zwei = await context.newPage(); await zwei.goto('./'); await expect(zwei.locator('#szov')).toBeVisible();
  await reiter(page, 'Übersicht'); await page.locator('#szov').selectOption('1'); await expect(zwei.locator('#szov')).toHaveValue('1');
  await zwei.evaluate(() => { const w = window as unknown as { n: number }; w.n = 0; new BroadcastChannel('rentspannt').onmessage = () => { w.n++; }; });
  await page.locator('#szov').selectOption('2'); await page.waitForTimeout(1200); expect(await zwei.evaluate(() => (window as unknown as { n: number }).n)).toBeLessThanOrEqual(1); await expect(zwei.locator('#szov')).toHaveValue('2');
});
