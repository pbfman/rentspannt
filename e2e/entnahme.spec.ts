import { beispiel, expect, istHandy, plusAn, reiter, test } from './hilfen';

test('Entnahmearten und Börse einstellen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  for (const art of ['Kapital erhalten', 'Fester Betrag', 'Fester Prozentsatz', 'Leitplanken', 'Aufbrauchen']) {
    await page.locator('.g2').getByRole('button', { name: art, exact: true }).click();
    await expect(page.locator('.g2').getByRole('button', { name: art, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('button', { name: 'Crash', exact: true }).click();
  await expect(page.getByLabel('Kurse fallen um', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Schwache Jahre' }).click();
  await expect(page.getByLabel('Wie lange?', { exact: true })).toBeVisible();
});

test('Szenarien anlegen und vergleichen', async ({ page }) => {
  await beispiel(page);
  await plusAn(page);
  await reiter(page, 'Entnahme');
  await page.locator('#kopf .nb').click();
  await page.getByRole('button', { name: 'Aufbrauchen, Crash zu Beginn' }).click();
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  await expect(page.getByText('So lange reicht dein Depot')).toBeVisible();
  await expect(page.locator('.lg button[aria-checked=true]')).toHaveCount(2);
  await expect(page.getByText(/Crash mit/).first()).toBeVisible();
});

test('Die Seite bleibt bedienbar, während die Verläufe rechnen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  const start = Date.now();
  await page.getByRole('button', { name: 'Soll reichen bis Alter mehr' }).click();
  await expect(page.getByLabel('Soll reichen bis Alter', { exact: true })).toHaveValue('96');
  expect(Date.now() - start).toBeLessThan(2000);
  if (!istHandy(page)) await expect(page.getByText(/Volle Rate bis 96 in \d+ von 100/)).toBeVisible({ timeout: 5000 });
});
