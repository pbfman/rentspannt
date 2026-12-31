import { readFileSync } from 'node:fs';
import { aufTag, beispiel, expect, grosserBetrag, istHandy, reiter, test } from './hilfen';

test('Neue Werte: Wirkung sehen, ablehnen und zurücknehmen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
  // Ist alles übernommen, steht nur das da. Was sich geändert hat, liegt darunter zum Aufklappen.
  await expect(page.getByRole('heading', { name: 'Alles auf neuestem Stand' })).toBeVisible();
  await expect(page.getByText(/Stand: 28\.12\.2026/)).toBeVisible();
  const grenze = page.locator('.ka', { hasText: 'Beitragsgrenze Krankenkasse 2027' });
  await expect(grenze).toHaveCount(0);
  await page.getByRole('button', { name: /^Zuletzt geändert: \d+ Werte/ }).click();
  await expect(grenze).toContainText('69.750 € im Jahr → 76.500 € im Jahr');
  await expect(grenze).toContainText('Bei dir:');
  await grenze.getByRole('button', { name: /^Mit altem Wert rechnen/ }).click();
  await expect(page.getByText(/rechnet mit altem Recht/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Alles auf neuestem Stand' })).toHaveCount(0);
  await expect(grenze.getByRole('button', { name: /^Übernehmen/ })).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(grenze.getByRole('button', { name: /^Mit altem Wert rechnen/ })).toBeVisible();
  await expect(page.getByText(/rechnet mit altem Recht/)).toHaveCount(0);
  await page.getByRole('switch', { name: 'Steuerreform 2027 mitrechnen' }).click();
  await expect(page.getByRole('switch', { name: 'Steuerreform 2027 mitrechnen' })).toBeChecked();
  // Ohne eingerichtete Adresse gibt es keinen Knopf, der nichts tut
  await expect(page.getByText('Neue Werte kommen zurzeit mit einem App-Update.')).toBeVisible();
});

test('Sicherung: speichern, alles löschen, mit Passwort wieder laden', async ({ page }) => {
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await reiter(page, 'Mehr');
  await page.getByLabel('Passwort für die Datei').fill('geheim123');
  const [datei] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Als Datei sichern' }).click(),
  ]);
  const pfad = await datei.path();
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await page.getByRole('button', { name: /gleich zu den Details/ }).click();
  await reiter(page, 'Mehr');
  await page.locator('input[type=file]').setInputFiles(pfad);
  await page.getByLabel('Diese Sicherung braucht ein Passwort').fill('geheim123');
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByText('Sicherung geladen.')).toBeVisible();
  await reiter(page, 'Übersicht');
  expect(await grosserBetrag(page)).toBe(vorher);
});

test('Über die App mit Lizenzen, Assistent lässt sich wiederholen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Über die App' }).click();
  await page.getByText('Vorsorgeplan', { exact: true }).click();
  await expect(page.getByText('Stephan Ohm').first()).toBeVisible();
  if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: 'Assistent noch einmal starten' }).click();
  await page.getByRole('button', { name: 'Mit meinen jetzigen Angaben' }).click();
  await expect(page.getByLabel('Wann bist du geboren?')).toHaveValue('1992-03-14');
});

test('Über die App nennt Lizenz, Quelltext und den fremden Rechenkern', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Über die App' }).click();
  await expect(page.getByText(/freie Software unter der GNU AGPL 3\.0/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Quelltext auf GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/pbfman/rentspannt',
  );
  await page.getByText('Rentspannt (GNU AGPL 3.0)', { exact: true }).click();
  await expect(page.getByText(/GNU AFFERO GENERAL PUBLIC LICENSE/).first()).toBeVisible();
  await expect(
    page.getByText(/Rechenkern stammt aus Vorsorgeplan, Copyright \(c\) 2026 Stephan Ohm, MIT-Lizenz/),
  ).toBeVisible();
});

test('Alles ist für alle da: kein Plus, keine Schranke, keine Preise', async ({ page }) => {
  await beispiel(page);
  for (const r of ['Übersicht', 'Simulation', 'Entnahme', 'Aktuell', 'Mehr']) {
    await reiter(page, r);
    expect(await page.locator('#root').innerText()).not.toMatch(/\bPlus\b|kostenlos|6,99/i);
  }
  await reiter(page, 'Entnahme');
  await page.locator('#kopf .nb').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kapital erhalten' }).click();
  await expect(page.getByRole('button', { name: /^Szenario 2 Kapital erhalten/ })).toBeVisible();
});

test('Ohne angegebene Webseite steht nichts von Datenschutz oder Impressum da: Verantwortlich ist, wer selbst betreibt', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('.recht')).toHaveCount(0);
  await beispiel(page);
  await reiter(page, 'Mehr');
  await expect(page.locator('.recht')).toHaveCount(0);
});

test('Unter „Mehr“ steht die Version', async ({ page }) => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  await beispiel(page);
  await reiter(page, 'Mehr');
  await expect(page.getByText(`Webversion ${version}`, { exact: true })).toBeVisible();
});

test('Neue Werte: Was übernommen ist, steht nach Ablauf des Jahres nicht mehr da', async ({ page }) => {
  await aufTag(page, '2028-01-02');
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
  await expect(page.getByRole('heading', { name: 'Alles auf neuestem Stand' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Zuletzt geändert/ })).toHaveCount(0);
});
