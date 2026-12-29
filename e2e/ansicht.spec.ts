import type { Page } from '@playwright/test';
import { beispiel, expect, reiter, test } from './hilfen';

const HELL = 'rgb(255, 255, 255)';
const DUNKEL = 'rgb(12, 24, 38)';
const grund = (page: Page) =>
  page.locator('#kopf').evaluate(e => {
    let x: Element | null = e;
    while (x) {
      const f = getComputedStyle(x).backgroundColor;
      if (f !== 'rgba(0, 0, 0, 0)') return f;
      x = x.parentElement;
    }
    return '';
  });
const leiste = (page: Page) => page.locator('meta[name=theme-color]').getAttribute('content');
const waehle = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name, exact: true }).click();

for (const geraet of ['light', 'dark'] as const)
  test(`Ansicht: folgt dem Gerät (${geraet}) oder der eigenen Wahl`, async ({ page }) => {
    const [eigen, name, andere, anderer] =
      geraet === 'light' ? [HELL, 'Hell', DUNKEL, 'Dunkel'] : [DUNKEL, 'Dunkel', HELL, 'Hell'];
    await page.emulateMedia({ colorScheme: geraet });
    await beispiel(page);
    await reiter(page, 'Mehr');
    await expect(
      page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Automatisch' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(await grund(page)).toBe(eigen);
    const vorher = await leiste(page);
    await waehle(page, anderer);
    expect(await grund(page)).toBe(andere);
    expect(await leiste(page)).not.toBe(vorher);

    // Nach dem Neuladen gleich richtig, ohne dass die andere Farbe aufblitzt
    await page.addInitScript(() => {
      const w = window as unknown as { farben: string[] };
      w.farben = [];
      const g = () => {
        if (document.body) w.farben.push(getComputedStyle(document.body).backgroundColor);
        if (w.farben.length < 30) requestAnimationFrame(g);
      };
      requestAnimationFrame(g);
    });
    await page.waitForTimeout(300);
    await page.reload();
    await reiter(page, 'Mehr');
    await page.waitForTimeout(500);
    expect(await grund(page)).toBe(andere);
    expect(
      new Set(
        (await page.evaluate(() => (window as unknown as { farben: string[] }).farben)).filter(
          f => f !== 'rgba(0, 0, 0, 0)',
        ),
      ).size,
    ).toBe(1);

    // Die eigene Wahl hält, auch wenn das Gerät wechselt; „Automatisch“ folgt ihm sofort
    await waehle(page, name);
    await page.emulateMedia({ colorScheme: geraet === 'light' ? 'dark' : 'light' });
    expect(await grund(page)).toBe(eigen);
    await waehle(page, 'Automatisch');
    expect(await grund(page)).toBe(andere);
    await page.emulateMedia({ colorScheme: geraet });
    expect(await grund(page)).toBe(eigen);
    await expect.poll(() => leiste(page)).toBe(vorher);
  });

test('Ansicht: „Alle Daten löschen“ vergisst auch diese Wahl', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await beispiel(page);
  await reiter(page, 'Mehr');
  await waehle(page, 'Dunkel');
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.getByRole('button', { name: 'Mit Beispieldaten ansehen' })).toBeVisible();
  expect(
    await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('rentspannt-ansicht')]),
  ).toEqual([undefined, null]);
});
