import { readFile } from 'node:fs/promises';
import { aufTag, beispiel, expect, HEUTE, grosserBetrag, istHandy, reiter, test } from './hilfen';

// Wer den Browser wechselt oder leert, landet auf der Startseite. Genau dort muss das Laden zu finden sein.
test('Umzug in einen anderen Browser: sichern, dort auf der Startseite laden', async ({ page, browser }) => {
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Sichern und laden/ }).click();
  await page.getByLabel('Passwort für die Datei').fill('geheim123');
  const [datei] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Als Datei sichern' }).click(),
  ]);
  await expect(page.getByRole('dialog').getByText(/^Zuletzt gesichert am/)).toBeVisible();
  const pfad = await datei.path();
  const inhalt = await readFile(pfad, 'utf8');
  expect(inhalt).not.toContain('brutto');

  const neu = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: page.viewportSize(),
    locale: 'de-DE',
  });
  const p2 = await neu.newPage();
  await aufTag(p2, HEUTE);
  await p2.goto('./');
  await p2.getByLabel('Sicherung laden').setInputFiles(pfad);
  await p2.getByLabel('Diese Sicherung braucht ein Passwort').fill('falsch');
  await p2.getByRole('button', { name: 'Öffnen' }).click();
  await expect(p2.getByRole('alert')).toHaveText('Das Passwort stimmt nicht.');
  await p2.getByLabel('Diese Sicherung braucht ein Passwort').fill('geheim123');
  await p2.getByRole('button', { name: 'Öffnen' }).click();
  await expect(p2.getByText('Woher das Geld kommt')).toBeVisible();
  expect(await grosserBetrag(p2)).toBe(vorher);
  // Im neuen Browser gilt der Stand schon als gesichert
  await reiter(p2, 'Aktuell');
  await expect(p2.getByRole('button', { name: /^Sichern und laden.*Gesichert am/ })).toBeVisible();
  await neu.close();
});

test('Der Knopf zeigt, ob seit der letzten Sicherung etwas geändert wurde', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Sichern und laden/ }).click();
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Datei sichern' }).click()]);
  await page.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByRole('button', { name: /^Sichern und laden.*Gesichert am/ })).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await reiter(page, 'Aktuell');
  await expect(page.getByRole('button', { name: /^Sichern und laden.*Gesichert am/ })).toBeVisible();
  // Eine andere Darstellung ist keine Änderung an den Zahlen
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Experte', exact: true }).click();
  await reiter(page, 'Aktuell');
  await expect(page.getByRole('button', { name: /^Sichern und laden.*Gesichert am/ })).toBeVisible();
  await page
    .getByRole('button', { name: /^Depot/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page.getByRole('button', { name: /^Sichern und laden.*seitdem geändert/ })).toBeVisible();
});

test('Vor dem Löschen lässt sich noch sichern, eine fremde Datei wird abgelehnt', async ({ page }) => {
  await page.goto('./');
  await page
    .getByLabel('Sicherung laden')
    .setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByText('Das ist keine Sicherung von Rentspannt.')).toBeVisible();
  await page.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).click();
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click();
  await page.getByRole('button', { name: 'Vorher sichern' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Als Datei sichern' })).toBeVisible();
});

test('Simulationen und Szenarien sind in der Sicherung dabei', async ({ page, browser }) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
  await page.getByRole('switch', { name: 'Depot mitrechnen' }).click();
  await reiter(page, 'Entnahme');
  await page.getByRole('button', { name: 'Crash', exact: true }).click();
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Sichern und laden/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Simulationen');
  const [datei] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Als Datei sichern' }).click(),
  ]);
  const neu = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: page.viewportSize() });
  const p2 = await neu.newPage();
  await aufTag(p2, HEUTE);
  await p2.goto('./');
  await p2.getByLabel('Sicherung laden').setInputFiles(await datei.path());
  await reiter(p2, 'Simulation');
  if (istHandy(p2)) await p2.getByRole('button', { name: 'Einstellen', exact: true }).click();
  await expect(p2.getByRole('switch', { name: 'Depot mitrechnen' })).not.toBeChecked();
  await reiter(p2, 'Entnahme');
  await expect(p2.getByRole('button', { name: 'Crash', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await neu.close();
});

test('Hinweis auf nicht gesicherte Änderungen: bei Beispieldaten nicht, nach einer Änderung ja, nach dem Sichern weg', async ({
  page,
}) => {
  const hinweis = page.locator(istHandy(page) ? '#tabs .punkt' : '#tabs .offen');
  await beispiel(page);
  await expect(hinweis).toHaveCount(0);
  const mehr = async () => {
    await reiter(page, 'Aktuell');
    await page.locator('button.po', { hasText: 'Depot' }).click();
    await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
    if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  };
  await mehr();
  await expect(hinweis).toHaveCount(1);
  if (!istHandy(page)) await expect(hinweis).toContainText('Noch nicht als Datei gesichert');
  if (istHandy(page)) await page.getByRole('button', { name: /^Sichern und laden/ }).click();
  else await hinweis.click();
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Datei sichern' }).click()]);
  await page.keyboard.press('Escape');
  await expect(hinweis).toHaveCount(0);
  // Umschalten der Ansicht zählt nicht, eine neue Zahl schon
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Experte', exact: true }).click();
  await expect(hinweis).toHaveCount(0);
  await mehr();
  await expect(hinweis).toHaveCount(1);
  if (!istHandy(page)) await expect(hinweis).toContainText(/Änderungen seit \d+\.\d+\.\d{4} noch nicht gesichert/);
});

test('Der Punkt führt bis zum Knopf: Hinweis, Überschrift und Satz sagen, was er bedeutet', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  const app = page.locator('#app');
  const ueberschrift = app.getByRole('heading', { name: 'Sichern und laden' });
  await expect(ueberschrift.locator('.punkt')).toHaveCount(0);
  await expect(app.getByRole('status')).toHaveCount(0);

  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: 'Depot' }).click();
  await page.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  await reiter(page, 'Aktuell');
  await expect(page.getByRole('button', { name: /^Sichern und laden/ }).locator('.or')).toContainText('Noch nicht');
  await reiter(page, 'Mehr');
  await expect(ueberschrift.locator('.punkt')).toBeVisible();
  const satz = app.locator('.or', { hasText: 'Noch nicht als Datei gesichert.' });
  await expect(satz).toBeVisible();
  // Der Hinweis ist ohne Scrollen zu sehen und öffnet das Sichern
  const hinweis = app.getByRole('button', { name: /^Noch nicht als Datei gesichert/ });
  await expect(hinweis).toHaveCount(1);
  await expect(hinweis).toBeInViewport();
  await hinweis.click();
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('dialog').getByRole('button', { name: 'Als Datei sichern' }).click(),
  ]);
  await page.keyboard.press('Escape');
  await expect(app.locator('.punkt, .offen, .or')).toHaveCount(0);
  await expect(app.getByText(/^Zuletzt gesichert am [\d.]+\.$/)).toBeVisible();
});
