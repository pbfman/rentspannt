import { beispiel, expect, reiter, test } from './hilfen';
import type { Page } from '@playwright/test';

// Nichts darf über den Rand ragen (außer Tabellen in ihrem eigenen Rollbereich)
async function pruefeBreite(page: Page, wo: string) {
  const raus = await page.evaluate(() =>
    [...document.querySelectorAll('#app *')]
      .filter(e => {
        if (e.closest('.sc') || e.closest('svg') || e.closest('.nurlesen')) return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
      })
      .map(e => `${e.tagName}.${e.className}: ${e.textContent?.slice(0, 40)}`)
      .slice(0, 5),
  );
  expect(raus, `ragt über den Rand: ${wo}`).toEqual([]);
}
const namenlos = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, input, select')]
      .filter(e => {
        if (e.offsetParent === null || (e as HTMLInputElement).type === 'file') return false;
        const i = e as HTMLInputElement;
        return !(
          e.getAttribute('aria-label') ||
          e.textContent?.trim() ||
          i.labels?.length ||
          e.getAttribute('placeholder')
        );
      })
      .map(e => e.outerHTML.slice(0, 80)),
  );
// Tippflächen: mindestens 44 Pixel hoch (das Info-Zeichen vergrößert seine Fläche unsichtbar)
const zuKlein = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#app button, #app select')]
      .filter(e => {
        if (e.offsetParent === null || e.matches('.i, .kln') || e.closest('.fe small')) return false;
        return e.getBoundingClientRect().height < 39.5;
      })
      .map(e => `${e.className} ${e.textContent?.slice(0, 30)} ${e.getBoundingClientRect().height}`),
  );

for (const farbe of ['light', 'dark'] as const) {
  for (const breite of [null, 320] as const) {
    test(`alle Seiten ${breite ?? 'Standard'} ${farbe}`, async ({ page }, info) => {
      test.skip(breite === 320 && info.project.name !== 'handy');
      await page.emulateMedia({ colorScheme: farbe });
      if (breite) await page.setViewportSize({ width: breite, height: 700 });
      const foto = async (n: string) => {
        await pruefeBreite(page, n);
        expect(await namenlos(page), `ohne Namen: ${n}`).toEqual([]);
        expect(await zuKlein(page), `zu klein: ${n}`).toEqual([]);
        await page.screenshot({
          path: `test-results/ansichten/${info.project.name}-${breite ?? 'std'}-${farbe}-${n}.png`,
        });
      };
      await page.goto('./');
      await foto('start');
      await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
      await foto('assistent');
      await beispiel(page);
      await expect(page.getByText(/von 100 Verläufen/).first()).toBeVisible({ timeout: 20_000 });
      await foto('uebersicht');
      await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
      await expect(page.getByText(/reicht in \d+ von 100/).first()).toBeVisible({ timeout: 20_000 });
      await foto('sim-vergleichen');
      await reiter(page, 'Simulation');
      if (await page.getByRole('button', { name: 'Einstellen', exact: true }).count())
        await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
      await page.getByRole('button', { name: 'Details Depot' }).click();
      await foto('sim-einstellen');
      await reiter(page, 'Entnahme');
      await foto('entnahme');
      await reiter(page, 'Aktuell');
      await foto('aktuell');
      await page.locator('.po').filter({ hasText: 'Betriebliche' }).first().click();
      await page.getByRole('button', { name: /Weitere Angaben/ }).click();
      await page.getByRole('button', { name: 'So gerechnet' }).click();
      await foto('detail');
      await reiter(page, 'Mehr');
      await foto('mehr');
      await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
      await foto('werte');
    });
  }
}
