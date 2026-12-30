import { aufTag, beispiel, expect, grosserBetrag, HEUTE, istHandy, reiter, test } from './hilfen';

test('Ein Vorschlag legt eine Simulation an, „Aktuell“ bleibt unverändert', async ({ page }) => {
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
  await expect(page.getByRole('heading', { name: 'Was davon abgeht' })).toBeVisible();
  await reiter(page, 'Übersicht');
  expect(await grosserBetrag(page)).toBe(vorher);
  // Der zweite Vorschlag überschreibt nichts, sondern liegt daneben
  await page.getByRole('button', { name: /Alles erst ab/ }).click();
  await expect(page.getByText('Simulation B angelegt.')).toBeVisible();
  await expect(page.locator('.lg button').filter({ hasText: 'AVD' })).toBeVisible();
  await expect(page.locator('.lg button').filter({ hasText: /Alles ab/ })).toBeVisible();
});

test('Zehn Simulationen anlegen, fünf liegen nebeneinander', async ({ page }) => {
  await beispiel(page);

  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen' }).click();
  for (let i = 0; i < 10; i++) {
    await page.locator('#kopf .nb').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /110 € mehr/ })
      .click();
  }
  await page.locator('#kopf .nb').click();
  await expect(page.getByText(/Mehr als 10 Simulationen gehen nicht/)).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  await expect(page.locator('.lg button[aria-checked=true]')).toHaveCount(6); // Aktuell und fünf
  await expect(page.locator('.lg button')).toHaveCount(11);
  await page.locator('.lg button[aria-checked=false]').first().click();
  await expect(page.getByText(/Bis zu 5 nebeneinander/)).toBeVisible();
});

// Bis zum 29.12.2026 hieß „Aktuell“ intern „H“, genau wie die achte Simulation. Sie zeigte und änderte die echten Daten.
test('Jede der zehn Simulationen rechnet für sich, „Aktuell“ bleibt unverändert', async ({ page }) => {
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await reiter(page, 'Simulation');
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']) {
    await page.locator('#kopf .nb').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /110 € mehr/ })
      .click();
    const waehler = page.getByRole('button', { name: new RegExp(`^Simulation ${name} Depot`) });
    if (!(await waehler.isVisible()))
      await page.getByRole('button', { name: 'Einstellen', exact: true }).first().click();
    await expect(waehler).toBeVisible();
    await page.getByRole('switch', { name: 'Depot mitrechnen' }).click();
    await expect(page.getByText('ausgeblendet')).toBeVisible();
  }
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  const werte = (await page.locator('.lg button b').allTextContents()).map(t => t.replace(/[^\d]/g, ''));
  expect(werte).toHaveLength(11);
  expect(werte[0]).toBe(vorher);
  for (const w of werte.slice(1)) expect(Number(w)).toBeLessThan(Number(vorher));
  await reiter(page, 'Übersicht');
  expect(await grosserBetrag(page)).toBe(vorher);
});

test('Posten ausblenden, ändern und beste Aufteilung', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  await page.getByRole('switch', { name: 'Depot mitrechnen' }).click();
  await expect(page.getByText('ausgeblendet')).toBeVisible();

  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen' }).click();
  await page.getByRole('button', { name: /Beste Aufteilung finden/ }).click();
  await expect(page.getByText(/Aufteilungen probiert/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Als Simulation anlegen' }).click();
  await expect(page.getByText(/Beste Aufteilung/).first()).toBeVisible();
});

test('Simulation mit eigenem Entnahme-Szenario: rechnet damit, „Aktuell“ bleibt, löschen räumt auf', async ({
  page,
}) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await page.locator('#kopf .nb').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kapital erhalten' }).click();
  await reiter(page, 'Übersicht');
  await page.locator('#szov').selectOption('1');
  await expect(page.locator('.big').first()).toContainText('2.850');
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  const wahl = page.locator('#sz-A');
  await expect(wahl).toHaveValue('');
  await wahl.selectOption('2');
  await expect(page.getByRole('button', { name: /^Simulation A Entnahme 2: Kapital erhalten/ })).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  const netto = page.locator('.lg button b');
  await expect(netto.nth(0)).toHaveText('2.850 €');
  await expect(netto.nth(1)).not.toHaveText('2.850 €');
  await expect(page.getByText(/^\s*A: Szenario 2, Kapital erhalten/)).toBeVisible();
  // Umschalten für „Aktuell“ lässt die Simulation in Ruhe, und die Wahl übersteht das Neuladen
  const a = await netto.nth(1).textContent();
  await page.locator('#szsim').selectOption('2');
  await expect(netto.nth(0)).toHaveText(a!);
  await expect(netto.nth(1)).toHaveText(a!);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('#szov')).toHaveValue('2');
  // Wird das Szenario gelöscht, gilt wieder „wie Aktuell“
  await reiter(page, 'Entnahme');
  await page.getByRole('button', { name: 'Szenario 2 bearbeiten' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  await expect(page.getByText(/Rechnet wie „Aktuell“/)).toBeVisible();
});

test('Zwei Fenster mit verschiedenen Szenarien überschreiben sich nicht endlos', async ({ page, context }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await page.locator('#kopf .nb').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kapital erhalten' }).click();
  await page.waitForTimeout(300);
  const zwei = await context.newPage();
  await aufTag(zwei, HEUTE);
  await zwei.goto('./');
  await expect(zwei.locator('#szov')).toBeVisible();
  await reiter(page, 'Übersicht');
  await page.locator('#szov').selectOption('1');
  await expect(zwei.locator('#szov')).toHaveValue('1');
  await zwei.evaluate(() => {
    const w = window as unknown as { n: number };
    w.n = 0;
    new BroadcastChannel('rentspannt').onmessage = () => {
      w.n++;
    };
  });
  await page.locator('#szov').selectOption('2');
  await page.waitForTimeout(1200);
  expect(await zwei.evaluate(() => (window as unknown as { n: number }).n)).toBeLessThanOrEqual(1);
  await expect(zwei.locator('#szov')).toHaveValue('2');
});

test('Vergleich: Abzüge je Simulation, fairer Betrag mit Auszahlplan, Hinweis auf sein Ende', async ({ page }) => {
  await beispiel(page);
  await page.getByRole('button', { name: /mehr im Monat ins Depot/ }).click();
  await expect(page.getByRole('heading', { name: 'Was davon abgeht' })).toBeVisible();
  await expect(page.getByText(/Gleichmäßig verteilt/)).toHaveCount(0); // ohne Auszahlplan ist das erste Jahr fair
  await reiter(page, 'Übersicht');
  await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
  await expect(page.getByText('Gleichmäßig verteilt bis 95')).toBeVisible();
  await expect(page.getByText(/zahlt nur bis/)).toHaveCount(0);
  // Vor Abzügen − Steuern − Kasse = Netto, in jeder Spalte
  const karte = page.locator('section', { has: page.getByRole('heading', { name: 'Was davon abgeht' }) });
  const zahl = (t: string | null) => +t!.replace('−', '-').replace(/[^\d-]/g, '');
  const zeile = async (n: string) =>
    (await karte.locator('table').first().locator('tr', { hasText: n }).locator('td').allTextContents())
      .slice(1)
      .map(zahl);
  const [brutto, steuer, kasse, netto] = [
    await zeile('Vor Abzügen'),
    await zeile('Steuern'),
    await zeile('Kranken- und Pflegekasse'),
    await zeile('Netto'),
  ];
  expect(brutto).toHaveLength(3);
  brutto.forEach((b, i) => {
    expect(steuer[i]).toBeLessThan(0);
    expect(kasse[i]).toBeLessThan(0);
    expect(Math.abs(b + steuer[i]! + kasse[i]! - netto[i]!)).toBeLessThanOrEqual(2);
  });
  const gegen = (
    await karte.locator('table').first().locator('tr', { hasText: 'Gegenüber aktuell' }).locator('td').allTextContents()
  )
    .slice(2)
    .map(zahl);
  expect(gegen).toEqual([netto[1]! - netto[0]!, netto[2]! - netto[0]!]);
  // „Schlecht“ ist nicht der schlimmste Fall, das steht dabei
  await expect(page.getByText(/Je 10 laufen noch schlechter oder noch besser/)).toBeVisible();
  await expect(page.getByText(/^Wunsch erreicht in \d+ von 100$/)).toHaveCount(3, { timeout: 20_000 });
  await karte.getByRole('button', { name: 'Abzüge je Vorsorge' }).click();
  await expect(karte.locator('table')).toHaveCount(4);
  await expect(karte.locator('table').last().getByRole('cell', { name: 'AVD', exact: true })).toBeVisible();
  // Reicht das Depot länger als der Auszahlplan, sagt die App, warum das Einkommen abknickt
  await reiter(page, 'Entnahme');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).first().click();
  await page.getByRole('textbox', { name: 'Soll reichen bis Alter' }).fill('100');
  await page.keyboard.press('Enter');
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
  await expect(page.getByText('Gleichmäßig verteilt bis 100')).toBeVisible();
  await expect(page.getByText('B: Das Altersvorsorgedepot zahlt nur bis 95, danach fehlt dieses Geld.')).toBeVisible();
  await page.getByRole('button', { name: 'Auszahlplan von B bis 100 verlängern' }).click();
  await expect(page.getByText(/zahlt nur bis/)).toHaveCount(0);
});
