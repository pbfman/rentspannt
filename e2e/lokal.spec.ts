import { test as ohneWaechter } from '@playwright/test';
import { beispiel, expect, istHandy, reiter, test } from './hilfen';

test('Überall, wo man etwas einträgt, steht, dass es auf dem Gerät bleibt', async ({ page }) => {
  const zeichen = page.getByRole('button', { name: 'Bleibt auf diesem Gerät' });
  await page.goto('./'); await expect(zeichen).toBeVisible();
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  for (let i = 0; i < 7; i++) { await expect(zeichen).toBeVisible(); if (i < 6) await page.getByRole('button', { name: 'Weiter', exact: true }).click(); }
  await beispiel(page); await reiter(page, 'Aktuell'); await expect(zeichen).toBeVisible(); await reiter(page, 'Mehr'); await expect(zeichen).toBeVisible();
});

test('Die Probe: offline geht alles weiter, und die App sagt es', async ({ page, context, baseURL }) => {
  await beispiel(page); await reiter(page, 'Aktuell'); await page.getByRole('button', { name: 'Bleibt auf diesem Gerät' }).click();
  const blatt = page.getByRole('dialog', { name: 'Deine Zahlen bleiben hier' });
  await expect(blatt.getByText('Gerade bist du online.')).toBeVisible();
  await blatt.getByRole('button', { name: 'Was lädt diese Seite?' }).click();
  await expect(blatt.getByText(`alle von ${new URL(baseURL!).host}`)).toBeVisible(); await expect(blatt.locator('details')).toHaveCount(1);
  await context.setOffline(true);
  await expect(blatt.getByText('Du bist offline, und alles rechnet weiter.')).toBeVisible();
  await page.keyboard.press('Escape'); await page.locator('button.po', { hasText: 'Depot' }).click();
  const vorher = await page.locator('.big').first().textContent(); await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  await expect(page.locator('.big').first()).not.toHaveText(vorher!);
  if (istHandy(page)) await expect(page.locator('#kopf h1')).toHaveText('Depot');
});

ohneWaechter('Der Browser sperrt Verbindungen im Hintergrund, auch zum eigenen Server', async ({ page }) => {
  await page.goto('./');
  const versuche = await page.evaluate(async () => {
    const geht = (f: () => Promise<unknown>) => f().then(() => 'ging durch', () => 'gesperrt');
    return [await geht(() => fetch('./index.html')), await geht(() => fetch('./x', { method: 'POST', body: 'geheim' })), await geht(() => fetch('https://example.org/')), await geht(() => new Promise((ok, nein) => { const x = new XMLHttpRequest(); x.onload = ok; x.onerror = nein; x.open('POST', './x'); x.send('geheim'); }))];
  });
  expect(versuche).toEqual(['gesperrt', 'gesperrt', 'gesperrt', 'gesperrt']);
});
