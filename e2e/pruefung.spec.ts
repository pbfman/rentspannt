import { beispiel, expect, grosserBetrag, istHandy, reiter, test } from './hilfen';

const zurueck = async (page: import('@playwright/test').Page) => { if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click(); };

test('Angaben über mich bleiben auch ohne eine einzige Vorsorge gespeichert', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /gleich zu den Details/ }).click();
  await page.getByRole('button', { name: /Über mich/ }).click();
  await page.getByLabel('Bruttogehalt im Monat', { exact: true }).fill('5555');
  await page.getByLabel('Bruttogehalt im Monat', { exact: true }).press('Enter');
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole('button', { name: /gleich zu den Details/ }).click();
  await expect(page.getByRole('button', { name: /Über mich/ })).toContainText('5.555 €');
});

test('Assistent mit jetzigen Angaben ändert nichts, was man nicht ändert', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  const depot = () => page.locator('.po').filter({ hasText: 'Depot' }).first();
  await depot().click();
  await page.getByLabel('Entnahme ab', { exact: true }).fill('70');
  await page.getByLabel('Entnahme ab', { exact: true }).press('Enter');
  await page.getByRole('button', { name: /Weitere Angaben/ }).click();
  await page.getByLabel('Davon selbst eingezahlt', { exact: true }).fill('24000');
  await page.getByLabel('Davon selbst eingezahlt', { exact: true }).press('Enter');
  await zurueck(page);
  await reiter(page, 'Übersicht');
  const vorher = await grosserBetrag(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Assistent noch einmal starten' }).click();
  await page.getByRole('button', { name: 'Mit meinen jetzigen Angaben' }).click();
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
  expect(await grosserBetrag(page)).toBe(vorher);
  await reiter(page, 'Aktuell');
  await depot().click();
  await expect(page.getByLabel('Entnahme ab', { exact: true })).toHaveValue('70');
  await expect(page.getByLabel('Davon selbst eingezahlt', { exact: true })).toHaveValue('24.000');
});

test('Zurück im Browser schließt Unterseiten, ohne hängen zu bleiben', async ({ page }) => {
  test.skip(!istHandy(page));
  await page.goto('about:blank');
  await beispiel(page);
  await reiter(page, 'Aktuell');
  for (let i = 0; i < 3; i++) { await page.getByRole('button', { name: /Über mich/ }).click(); await page.getByRole('button', { name: 'Zurück' }).click(); }
  await page.getByRole('button', { name: /Über mich/ }).click();
  await page.goBack();
  await expect(page.locator('#kopf h1')).toHaveText('Aktuell');
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#kopf h1')).toHaveText('Aktuell');
  await page.goBack();                                       // jetzt verlässt man die App sofort
  await expect(page).toHaveURL('about:blank');
});

test('Zwei Fenster überschreiben sich nicht mit altem Stand', async ({ page, context }) => {
  await beispiel(page);
  await page.waitForTimeout(300);
  const zwei = await context.newPage();
  await zwei.goto(page.url());
  await reiter(zwei, 'Mehr');
  await zwei.getByRole('button', { name: 'wie später auf dem Konto' }).click();
  await expect(page.getByText('Wie später auf dem Konto.')).toBeVisible();
});

test('Wer schon Rente bekommt, sieht genau diese Rente', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  await page.getByLabel('Wann bist du geboren?').fill('1951-06-10');
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await page.locator('#w-rente').fill('1500');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.locator('#w-ret').fill('66');
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await expect(page.locator('.kl .row').filter({ hasText: 'Vor Abzügen' }).locator('b')).toHaveText(/1\.(49|50|51)0 €/);
  await reiter(page, 'Aktuell');
  await page.locator('.po').filter({ hasText: 'Gesetzliche Rente' }).click();
  await expect(page.getByText(/läuft schon/)).toBeVisible();
});

test('An einem Tag in der Zukunft läuft alles weiter', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2029-08-15T12:00:00'));
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.locator('.po').filter({ hasText: 'Gesetzliche Rente' }).click();
  await page.getByRole('button', { name: /Weitere Angaben/ }).click();
  await page.getByLabel('Jahr des Rentenbriefs', { exact: true }).fill('2029');
  await page.getByLabel('Jahr des Rentenbriefs', { exact: true }).press('Enter');
  await expect(page.getByLabel('Jahr des Rentenbriefs', { exact: true })).toHaveValue('2029');
});
