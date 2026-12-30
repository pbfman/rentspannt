import { beispiel, expect, test } from './hilfen';

test('läuft ohne Internet weiter', async ({ page, context }) => {
  await beispiel(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
  await expect(page.getByText(/von 100 Verläufen/).first()).toBeVisible(); // auch der Web Worker kommt aus dem Vorrat
});
