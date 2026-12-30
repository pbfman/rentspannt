import type { Page } from '@playwright/test';
import { beispiel, expect, istHandy, reiter, test } from './hilfen';

test('Entnahmearten und Börse einstellen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  for (const art of ['Kapital erhalten', 'Fester Betrag', 'Fester Prozentsatz', 'Leitplanken', 'Aufbrauchen']) {
    await page.locator('.g2').getByRole('button', { name: art, exact: true }).click();
    await expect(page.locator('.g2').getByRole('button', { name: art, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  await page.getByRole('button', { name: 'Crash', exact: true }).click();
  await expect(page.getByLabel('Kurse fallen um', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Schwache Jahre' }).click();
  await expect(page.getByLabel('Wie lange?', { exact: true })).toBeVisible();
});

test('Szenarien anlegen und vergleichen', async ({ page }) => {
  await beispiel(page);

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

// „Rechnet mit den Zahlen von“ darf nie still auf „Aktuell“ ausweichen
const basis = (page: Page) => page.getByLabel('Rechnet mit den Zahlen von');
const zurSimulation = async (page: Page) => {
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
};
const imMonat = (page: Page) => page.locator('.g3 b').first();

test('Simulation ohne Depot: die Entnahme sagt das, statt mit „Aktuell“ weiterzurechnen', async ({ page }) => {
  await beispiel(page);
  await zurSimulation(page);
  await page.getByRole('switch', { name: 'Depot mitrechnen' }).click();
  await reiter(page, 'Entnahme');
  await expect(imMonat(page)).toBeVisible();
  await basis(page).selectOption('A');
  await expect(page.getByRole('heading', { name: 'In Simulation A gibt es kein Depot' })).toBeVisible();
  await expect(imMonat(page)).toHaveCount(0);
  await expect(page.locator('#leiste')).toHaveText('');
  await expect(page.locator('svg.di, svg[role=img]')).toHaveCount(0);
  await expect(basis(page)).toHaveValue('A');
  if (istHandy(page)) {
    await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'In Simulation A gibt es kein Depot' })).toBeVisible();
    await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Zurück zu „Aktuell“' }).click();
  await expect(basis(page)).toHaveValue('aktuell');
  await expect(imMonat(page)).toBeVisible();
  // Und der Weg zur Simulation, um das Depot dort wieder einzuschalten
  await basis(page).selectOption('A');
  await page.getByRole('button', { name: 'Simulation A ansehen' }).click();
  await expect(page.getByRole('switch', { name: 'Depot mitrechnen' })).not.toBeChecked();
});

test('Simulation mit anderem Depot: die Entnahme rechnet mit deren Zahlen und nennt sie', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  const vorher = (await imMonat(page).textContent())!;
  await basis(page).selectOption('A');
  await expect(page.getByText('Dein Depot ist dort genau wie aktuell.')).toBeVisible();
  await expect(imMonat(page)).toHaveText(vorher);
  await zurSimulation(page);
  await page.getByRole('button', { name: 'Details Depot' }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  await reiter(page, 'Entnahme');
  await expect(imMonat(page)).not.toHaveText(vorher);
  await expect(page.getByText(/^Gerechnet mit Simulation A/)).toBeVisible();
  await expect(page.getByText('Dein Depot ist dort genau wie aktuell.')).toHaveCount(0);
  await basis(page).selectOption('aktuell');
  await expect(imMonat(page)).toHaveText(vorher);
});

test('Depot nur in der Simulation: die Entnahme lässt sich dafür planen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Depot' }).click();
  await page.getByRole('button', { name: 'Löschen' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await reiter(page, 'Entnahme');
  await expect(page.getByRole('heading', { name: 'Hier geht es um dein Depot' })).toBeVisible();
  await expect(basis(page)).toHaveCount(0);
  await zurSimulation(page);
  await page.getByRole('button', { name: '+ Vorsorge dazustellen' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Depot/ })
    .click();
  await reiter(page, 'Entnahme');
  await expect(page.getByRole('heading', { name: 'Hier geht es um dein Depot' })).toBeVisible();
  await basis(page).selectOption('A');
  await expect(imMonat(page)).toBeVisible();
});

// Die Börsenverläufe des vorigen Szenarios dürfen beim Umschalten nicht auf andere Jahre treffen
test('Szenarien verschieden lang: umschalten in Übersicht und Simulation, ohne Absturz', async ({ page }) => {
  test.setTimeout(90_000);
  await beispiel(page);
  const neu = async (art: string, bis: string) => {
    await reiter(page, 'Entnahme');
    await page.locator('#kopf .nb').click();
    await page.getByRole('dialog').getByRole('button', { name: art }).click();
    if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Soll reichen bis Alter' }).fill(bis);
    await page.keyboard.press('Enter');
  };
  await neu('Aufbrauchen, Crash zu Beginn', '105');
  await neu('Aufbrauchen, aber 3 Jahre später beginnen', '80');
  await neu('Fester Betrag', '100');
  const pruefe = async (id: string) => {
    for (const v of ['2', '3', '1', '4', '3', '2', '1']) {
      await expect(page.getByText(/von 100 Verläufen|reicht in \d+ von 100/).first()).toBeVisible({ timeout: 20_000 }); // die Verläufe des vorigen sind da
      await page.locator(`#${id}`).selectOption(v);
      await expect(page.locator('#root')).not.toBeEmpty();
      await expect(page.locator('#tabs')).toBeVisible();
    }
  };
  await reiter(page, 'Übersicht');
  await pruefe('szov');
  await page
    .getByRole('button', { name: /mehr im Monat ins Depot|Altersvorsorgedepot mit 150 €/ })
    .first()
    .click();
  await expect(page.getByText(/reicht in \d+ von 100/).first()).toBeVisible({ timeout: 20_000 });
  await page.locator('#szsim').selectOption('2');
  await page.waitForTimeout(1500);
  await page.locator('#szsim').selectOption('3');
  await expect(page.locator('#tabs')).toBeVisible();
});
