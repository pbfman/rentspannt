import { beispiel, expect, grosserBetrag, istHandy, reiter, test } from './hilfen';

test('Assistent: mit allem „Ja“ bis zum Ergebnis, Eingaben bleiben nach dem Neuladen', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  const weiter = () => page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByLabel('Wann bist du geboren?').fill('1990-05-20');
  await expect(page.getByText(/Jahre alt\. Reguläre Rente/)).toBeVisible();
  await weiter();
  await page.getByLabel('Bruttogehalt im Monat').fill('4500');
  await weiter();
  for (const titel of ['Gesetzliche Rente', 'Betriebliche Altersvorsorge', 'Depot', 'Altersvorsorgedepot']) {
    await expect(page.getByRole('heading', { name: titel, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Ja', exact: true }).click();
    await weiter();
  }
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await expect(page.getByText(/netto im Monat/).first()).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'geschätzt' })).toBeVisible();
  const vorher = await grosserBetrag(page);
  await page.reload();
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
  expect(await grosserBetrag(page)).toBe(vorher);
});

test('Assistent: ein Riester-Vertrag geht im Altersvorsorgedepot auf', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await page.getByLabel('Überträgst du einen Riester-Vertrag?').fill('15000');
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await reiter(page, 'Aktuell');
  await expect(page.locator('button.po', { hasText: 'Riester-Vertrag' })).toContainText('wird ins AVD übertragen');
  await expect(page.locator('button.po', { hasText: 'Riester-Vertrag' })).toContainText('15.000 €');
});

test('Assistent: alles „Nein“ führt zu einer leeren, erklärten Übersicht', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();
});

test('Aktuell: ändern, Stand eintragen, Vorsorge hinzufügen und löschen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.locator('.po').filter({ hasText: 'Depot' }).first().click();
  const netto = await grosserBetrag(page);
  await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  await page.getByLabel('Sparrate im Monat', { exact: true }).fill('600');
  await page.getByLabel('Sparrate im Monat', { exact: true }).press('Enter');
  await expect.poll(() => grosserBetrag(page)).not.toBe(netto);
  await page.getByRole('button', { name: /Depotwert aktuell/ }).click();
  await page.getByLabel('Depotwert: Betrag').fill('31000');
  await page.getByLabel('Depotwert: Betrag').press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Depotwert aktuell/ })).toContainText('31.000 €');
  if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await page.getByRole('button', { name: 'Riester-Vertrag' }).click();
  await expect(page.getByLabel('Was damit passieren soll')).toBeVisible();
  await page.getByRole('button', { name: 'Löschen', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(page.getByText('Gelöscht.')).toBeVisible();
});

test('Über mich, Annahmen und geschätzte Werte', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /Über mich/ }).click();
  await page.getByRole('button', { name: 'Selbstständig' }).click();
  await expect(page.getByText('nicht mehr in die gesetzliche Rente')).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: /Wunsch und Annahmen/ }).click();
  await page.getByRole('button', { name: /^Weitere Annahmen/ }).click();
  for (const h of ['Gehalt und Rente', 'Steuern und Beiträge', 'Wenn sich Gesetze ändern'])
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: /Werte sind geschätzt/ }).click();
  await expect(page.getByText('Die wichtigsten zuerst.')).toBeVisible();
});

// Beim Tippen meldet der Browser Zwischenstände wie das Jahr 1 oder 199. Das Feld darf sich dabei nicht leeren.
test('Datum lässt sich mit der Tastatur tippen, beim Geburtstag und beim Stand', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  await page.getByLabel('Wann bist du geboren?').focus();
  await page.keyboard.type('03031991', { delay: 60 });
  await expect(page.getByLabel('Wann bist du geboren?')).toHaveValue('1991-03-03');
  await expect(page.getByText(/Jahre alt\. Reguläre Rente/)).toBeVisible();
  // Unmögliches Jahr: kein stilles Verschwinden, sondern ein Hinweis
  await page.getByLabel('Wann bist du geboren?').focus();
  await page.keyboard.type('03031891', { delay: 60 });
  await expect(page.getByText('Bitte ein Datum zwischen 1930 und heute.')).toBeVisible();
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Depot' }).click();
  await page.getByRole('button', { name: /^Depotwert aktuell/ }).click();
  await page.getByLabel('Stand vom').focus();
  await page.keyboard.type('05052024', { delay: 60 });
  await expect(page.getByLabel('Stand vom')).toHaveValue('2024-05-05');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Stand vom 5.5.2024 gespeichert.')).toBeVisible();
});
