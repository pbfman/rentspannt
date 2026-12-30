import type { Page } from '@playwright/test';
import { beispiel, expect, istHandy, reiter, test } from './hilfen';

const NAMEN = {
  arbeitszeit: 'Arbeitszeit ändern',
  gehalt: 'Gehaltssprung',
  sparrate: 'Sparrate ändern',
  einmalzahlung: 'Einmalzahlung',
  ruhen: 'Vertrag ruhen lassen',
} as const;
const zuAnnahmen = async (page: Page) => {
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Wunsch und Annahmen/ }).click();
};
const zurSimulation = async (page: Page) => {
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
};
const neu = (page: Page, art: keyof typeof NAMEN) => page.getByLabel('Ereignis hinzufügen').selectOption(art);
const netto = async (page: Page) => {
  await reiter(page, 'Übersicht');
  return Number((await page.locator('.big').first().textContent())!.replace(/\D/g, ''));
};
const simNetto = async (page: Page) => {
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  const t = page.locator('.lg button b');
  return [await t.nth(0).textContent(), await t.nth(1).textContent()].map(x => Number(x!.replace(/\D/g, '')));
};

for (const art of Object.keys(NAMEN) as (keyof typeof NAMEN)[])
  test(`Ereignis „${NAMEN[art]}“ in „Aktuell“: anlegen, ändern, abschalten, löschen, rückgängig`, async ({ page }) => {
    await beispiel(page);
    const basis = await netto(page);
    const n = NAMEN[art];
    const wert = {
      arbeitszeit: 'Neue Arbeitszeit',
      gehalt: 'Mehr oder weniger Gehalt',
      sparrate: 'Neuer Beitrag im Monat',
      einmalzahlung: 'Betrag',
      ruhen: '',
    }[art];
    await zuAnnahmen(page);
    await neu(page, art);
    await expect(page.getByRole('switch', { name: `${n} mitrechnen` })).toBeChecked();
    const alter = page.getByRole('textbox', { name: `${n}: ${art === 'einmalzahlung' ? 'Im Alter von' : 'Ab Alter'}` });
    await alter.fill('45');
    await page.keyboard.press('Enter');
    if (wert) {
      await page
        .getByRole('textbox', { name: `${n}: ${wert}` })
        .fill({ arbeitszeit: '50', gehalt: '30', sparrate: '900', einmalzahlung: '50.000' }[art as 'gehalt']!);
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: `${n}: ${wert} mehr` }).click();
    }
    await expect(alter).toHaveValue('45');
    const mit = await netto(page);
    if (['arbeitszeit', 'ruhen'].includes(art)) expect(mit).toBeLessThan(basis);
    else expect(mit).toBeGreaterThan(basis);
    // Nach dem Neuladen noch da, abgeschaltet wie ohne
    await page.waitForTimeout(300);
    await page.reload();
    expect(await netto(page)).toBe(mit);
    await zuAnnahmen(page);
    await page.getByRole('switch', { name: `${n} mitrechnen` }).click();
    expect(await netto(page)).toBe(basis);
    await zuAnnahmen(page);
    await page.getByRole('switch', { name: `${n} mitrechnen` }).click();
    await page.locator('.ka.ev').getByRole('button', { name: 'Löschen' }).click();
    await expect(page.locator('.ka.ev')).toHaveCount(0);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('.ka.ev')).toHaveCount(1);
    expect(await netto(page)).toBe(mit);
  });

test('Simulation: eigene Ereignisse jeder Art, „Aktuell“ bleibt, wie es ist', async ({ page }) => {
  test.setTimeout(60_000);
  await beispiel(page);
  const basis = await netto(page);
  for (const art of Object.keys(NAMEN) as (keyof typeof NAMEN)[]) {
    await zurSimulation(page);
    await neu(page, art);
    await expect(page.locator('.ka.ev.neu')).toHaveCount(1);
    const [h, a] = await simNetto(page);
    expect(h, art).toBe(basis);
    expect(a, art).not.toBe(basis);
    await zurSimulation(page);
    await page.locator('.ka.ev').getByRole('button', { name: 'Löschen' }).click();
    await expect(page.locator('.ka.ev')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Simulation A Noch wie aktuell/ })).toBeVisible();
  }
  await zuAnnahmen(page);
  await expect(page.locator('.ka.ev')).toHaveCount(0);
});

test('Simulation: Ereignisse aus „Aktuell“ ein- und ausschalten, spätere Änderungen kommen an', async ({ page }) => {
  await beispiel(page);
  await zuAnnahmen(page);
  await neu(page, 'einmalzahlung');
  const mit = await netto(page);
  await zurSimulation(page);
  const s = page.getByRole('switch', { name: /^Einmalzahlung ab \d+ in Simulation A/ });
  await expect(s).toBeChecked();
  await s.click();
  await expect(s).not.toBeChecked();
  await expect(page.getByText('Aktuell eingeschaltet')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Simulation A Ereignisse geändert/ })).toBeVisible();
  expect((await simNetto(page))[0]).toBe(mit);
  // Ein neues Ereignis in „Aktuell“ gilt sofort auch in der Simulation
  await zuAnnahmen(page);
  await neu(page, 'arbeitszeit');
  await zurSimulation(page);
  await expect(page.getByRole('switch', { name: /^Arbeitszeit ändern ab \d+ in Simulation A/ })).toBeChecked();
  await expect(s).not.toBeChecked();
  await s.click();
  await expect(page.getByRole('button', { name: /^Simulation A Noch wie aktuell/ })).toBeVisible();
  await zuAnnahmen(page);
  await expect(page.getByRole('switch', { name: 'Einmalzahlung mitrechnen' })).toBeChecked();
});

test('Wird der Vertrag gelöscht, verschwinden seine Ereignisse, „Rückgängig“ bringt beides zurück', async ({
  page,
}) => {
  await beispiel(page);
  await zuAnnahmen(page);
  await neu(page, 'einmalzahlung');
  await neu(page, 'gehalt');
  await expect(page.locator('.ka.ev')).toHaveCount(2);
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Depot' }).click();
  await page.getByRole('button', { name: 'Löschen' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await zuAnnahmen(page);
  await expect(page.locator('.ka.ev')).toHaveCount(1);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('.ka.ev')).toHaveCount(2);
});

test('Ist das Alter erreicht, fragt die Übersicht nach, ob das Ereignis schon in den Angaben steckt', async ({
  page,
}) => {
  // Das Beispiel ist am 14. März 1992 geboren, also 34
  await beispiel(page);
  await zuAnnahmen(page);
  await neu(page, 'gehalt');
  const alter = page.getByLabel(/^Gehaltssprung.*Ab Alter$/);
  await alter.fill('34');
  await alter.press('Enter');
  await reiter(page, 'Übersicht');
  const hinweis = page.getByRole('button', { name: /^Gehalt .* ab 34 gilt jetzt/ });
  await expect(hinweis).toContainText('sonst zählt es doppelt');
  await hinweis.click();
  await page.getByRole('switch', { name: 'Gehaltssprung mitrechnen' }).click();
  await reiter(page, 'Übersicht');
  await expect(hinweis).toHaveCount(0);
});
