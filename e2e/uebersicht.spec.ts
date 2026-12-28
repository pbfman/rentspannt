import { beispiel, expect, reiter, test } from './hilfen';

const zahl = (s: string) => Number(s.replace(/−/g, '-').replace(/[^\d,-]/g, '').replace(',', '.'));

test('Jeder Betrag lässt sich bis zu seiner Formel zurückverfolgen', async ({ page }) => {
  await beispiel(page);
  for (const name of ['Gesetzliche Rente', 'Betriebliche Altersvorsorge', 'Depot']) {
    await reiter(page, 'Übersicht');
    const zeile = page.locator('.po').filter({ hasText: name }).first();
    const gezeigt = zahl(await zeile.locator('b').textContent() as string);
    await zeile.click();
    await page.getByRole('button', { name: 'So gerechnet' }).click();
    const netto = page.locator('table.rw tr.su');
    await expect(netto).toContainText('Netto');
    expect(Math.abs(zahl(await netto.locator('td').nth(1).textContent() as string) - gezeigt)).toBeLessThanOrEqual(5);
    for (const zelle of await page.locator('table.rw tbody td:nth-child(3)').allTextContents()) expect(zelle.trim().length).toBeGreaterThan(3);
    await page.getByRole('button', { name: 'Jahr für Jahr' }).click();
    const [datei] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Jahre als CSV speichern' }).click()]);
    expect(datei.suggestedFilename()).toMatch(/jahre\.csv$/);
    const [weg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Rechenweg als CSV speichern' }).click()]);
    expect(weg.suggestedFilename()).toMatch(/rechenweg\.csv$/);
  }
});

test('Börse, Diagramme, Erklärungen und Kaufkraft', async ({ page }) => {
  await beispiel(page);
  await expect(page.getByText(/In \d+ von 100 Verläufen erreichst du deinen Wunsch/)).toBeVisible();
  await page.getByRole('button', { name: 'Erklärung: Woher das Geld kommt' }).click();
  await expect(page.getByRole('dialog')).toContainText('wenn alle Abzüge weg sind');
  await page.getByRole('button', { name: 'Genauer erklären' }).click();
  await expect(page.getByRole('dialog')).toContainText('Abgeltungssteuer');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const bild = page.getByRole('img', { name: 'Kapital bis zum Beginn der Auszahlungen' });
  await bild.scrollIntoViewIfNeeded();
  await bild.click({ position: { x: 150, y: 60 } });
  await expect(page.locator('figcaption', { hasText: /^Mit \d+: zusammen/ })).toBeVisible();
  const kk = await page.locator('.big').first().textContent();
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'wie später auf dem Konto' }).click();
  await reiter(page, 'Übersicht');
  expect(zahl(await page.locator('.big').first().textContent() as string)).toBeGreaterThan(zahl(kk!) * 1.5);
});
