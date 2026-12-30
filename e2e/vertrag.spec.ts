import type { Page } from '@playwright/test';
import { beispiel, expect, istHandy, reiter, test } from './hilfen';

const bav = async (page: Page) => {
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Betriebliche' }).click();
};
const auf = (page: Page, n: string | RegExp) => page.getByRole('button', { name: n }).click();

// Erfundene Zahlen mit dem Aufbau eines üblichen Jahresbriefs
test('Jahresbrief abgleichen: Rentenfaktor, Kosten und Garantien werden übernommen', async ({ page }) => {
  await beispiel(page);
  await bav(page);
  await auf(page, /^Mit deinem Jahresbrief abgleichen/);
  await page.getByLabel('Beitrag im Monat laut Brief').fill('240');
  await page.getByLabel('davon vom Arbeitgeber').fill('40');
  await page.getByLabel('Angenommene Entwicklung im Jahr').fill('5');
  await page.getByLabel('Monatliche Rente', { exact: true }).fill('640');
  await page.getByLabel('Einmaliges Gesamtkapital').fill('215.000');
  await expect(page.getByText(/Daraus folgt: Rentenfaktor 29,77 €/)).toBeVisible();
  await expect(page.getByText(/Rentspannt kommt damit auf 21\d\.\d{3} €/)).toBeVisible();
  await page.getByLabel('Garantierte Mindestrente im Monat').fill('300');
  await page.getByLabel('Garantiekapital', { exact: true }).fill('100.000');
  await auf(page, 'Übernehmen');
  await expect(page.getByText('Werte aus dem Jahresbrief übernommen.')).toBeVisible();
  await expect(page.locator('.summe b')).toHaveText('240 €');
  await expect(page.getByRole('textbox', { name: 'Dein Anteil aus dem Gehalt' })).toHaveValue('200');
  await expect(
    page.getByText(/Im Vertrag stehen Beträge ohne Abzug der Inflation, erwartet wären das 21\d\.000 €/),
  ).toBeVisible();
  await auf(page, /^Weitere Angaben/);
  await expect(page.getByRole('textbox', { name: 'Rentenfaktor', exact: true })).toHaveValue('29,77');
  await expect(page.getByRole('switch', { name: 'Fondsanteil ändert sich laufend' })).toBeChecked();
  await expect(page.getByRole('textbox', { name: 'Rendite im ganzen Vertrag' })).toHaveValue('5');
  await expect(page.getByRole('textbox', { name: 'Rendite der Fonds' })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Garantierte Mindestrente im Monat' })).toHaveValue('300');
});

test('Jahresbrief abgleichen: unmögliche Angaben werden benannt', async ({ page }) => {
  await beispiel(page);
  await bav(page);
  await auf(page, /^Mit deinem Jahresbrief abgleichen/);
  await page.getByLabel('Monatliche Rente', { exact: true }).fill('640');
  await page.getByLabel('Einmaliges Gesamtkapital').fill('5.000.000');
  await expect(page.getByText(/passt nicht zu Beitrag, Guthaben/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
});

test('Fondsanteil ändert sich laufend: umschalten in „Aktuell“ und in der Simulation, zurück ist wie vorher', async ({
  page,
}) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  await page.getByRole('button', { name: 'Details Betriebliche Altersvorsorge' }).click();
  await auf(page, /^Weitere Angaben/);
  const s = page.getByRole('switch', { name: 'Fondsanteil ändert sich laufend' });
  await s.click();
  await expect(page.getByRole('textbox', { name: 'Rendite im ganzen Vertrag' })).toHaveValue('4,5');
  await expect(page.locator('.ka.neu')).toHaveCount(1);
  await s.click();
  await expect(page.getByRole('textbox', { name: 'Rendite der Fonds' })).toBeVisible();
  await expect(page.locator('.ka.neu')).toHaveCount(0);
});

test('Entscheidungshilfen nennen Gründe und Jahre', async ({ page }) => {
  await beispiel(page);
  await bav(page);
  await auf(page, /^Mehr oder weniger einzahlen/);
  await expect(page.getByText(/Dein Vertrag wächst nach Kosten mit 3,5 % im Jahr, dein Depot mit 5,8 %/)).toBeVisible();
  await expect(page.getByText(/Der Vertrag ist besser, wenn dein Depot weniger als \d,\d %/)).toBeVisible();
  await auf(page, /^Einmal oder monatlich/);
  await expect(
    page.getByText(/Die Rente lohnt sich nach \d+ Jahren\. Wirst du älter als \d+, bringt sie mehr/),
  ).toBeVisible();
});

test('Kindererziehungszeit lässt sich aufteilen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Über mich/ }).click();
  await page.getByRole('textbox', { name: 'Alter des jüngsten Kindes' }).fill('0');
  await page.keyboard.press('Enter');
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Gesetzliche' }).click();
  await auf(page, /^Weitere Angaben/);
  const f = page.getByRole('textbox', { name: 'Kindererziehungszeit bei dir, von 3 Jahren' });
  await expect(f).toHaveValue('0');
  for (let i = 0; i < 3; i++) await auf(page, 'Kindererziehungszeit bei dir, von 3 Jahren mehr');
  await expect(f).toHaveValue('1,5');
});
