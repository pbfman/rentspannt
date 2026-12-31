// Was es nur in der veröffentlichten Fassung gibt, mit einem eigenen Bau: die Suche nach neuen Gesetzeswerten (mit einem
// Schlüssel nur für diesen Test) sowie Datenschutz und Nutzungsbedingungen
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { liefere } from '../tools/server.mjs';
import { neuesPaar, signiere } from '../tools/signieren.mjs';
import { beispiel, expect, grosserBetrag, reiter, test } from './hilfen';

const PORT = 4175;
const paar = neuesPaar();
const dateien: Record<string, string> = {};
let server: Server;

interface Datei {
  stand: string;
  abAppVersion: string;
  werte: { id: string; jahr: number; wert: number }[];
}
// Legt eine Wertedatei auf den Server. aendern: was darin anders ist als in der mitgelieferten
const lege = (aendern: (d: Datei) => void, unterschrift = true) => {
  const d = JSON.parse(readFileSync('werte/2027-01.json', 'utf8')) as Datei;
  aendern(d);
  const text = JSON.stringify(d);
  dateien['/werte.json'] = text;
  dateien['/werte.json.sig'] = signiere(Buffer.from(unterschrift ? text : `${text} `), paar.privat);
};
const neueGrenze = (d: Datei) => {
  d.stand = '2027-02-01';
  d.werte.find(w => w.id === 'kv.zusatz' && w.jahr === 2027)!.wert = 0.06;
};

test.use({ baseURL: `http://localhost:${PORT}/` });
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => {
  const ordner = mkdtempSync(join(tmpdir(), 'rentspannt-werte-'));
  execFileSync('node', ['node_modules/.bin/vite', 'build', '--outDir', ordner, '--emptyOutDir'], {
    stdio: 'pipe',
    env: {
      ...process.env,
      VITE_WERTE_URL: `http://localhost:${PORT}/werte.json`,
      VITE_WERTE_SCHLUESSEL: paar.oeffentlich,
      VITE_WEBSITE: 'https://rentspannt.example',
    },
  });
  server = liefere(ordner, PORT, dateien);
});
test.afterAll(() => void server?.close());

const zuDenWerten = async (page: Page) => {
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: /^Gesetze und neue Werte/ }).click();
};
const suche = async (page: Page) => page.getByRole('button', { name: 'Jetzt suchen' }).click();

test('Neue Werte liegen nach der Suche bereit, gerechnet wird erst nach dem Übernehmen', async ({ page }) => {
  lege(neueGrenze);
  await beispiel(page);
  const vorher = await grosserBetrag(page);
  await zuDenWerten(page);
  await expect(page.getByText(/Zuletzt gesucht/)).toHaveCount(0);
  await suche(page);
  await expect(page.getByText('Neue Werte gefunden. Wähle aus, was du übernehmen möchtest.')).toBeVisible();
  await expect(page.getByText('Zuletzt gesucht am 29.12.2026.')).toBeVisible();
  await expect(page.getByText(/1 Wert ist nicht übernommen|Ein Wert ist nicht übernommen/)).toBeVisible();
  await reiter(page, 'Übersicht');
  expect(await grosserBetrag(page)).toBe(vorher);
  await zuDenWerten(page);
  await page.getByRole('button', { name: 'Übernehmen: Zusatzbeitrag Krankenkasse 2027' }).click();
  await expect(page.getByText('Werte übernommen.')).toBeVisible();
  await reiter(page, 'Übersicht');
  expect(Number(await grosserBetrag(page))).toBeLessThan(Number(vorher));
  // Beim zweiten Mal ist nichts mehr neu, auch nach dem Neuladen
  await page.waitForTimeout(300);
  await page.reload();
  await zuDenWerten(page);
  await suche(page);
  await expect(page.getByText('Du hast schon die neuesten Werte.')).toBeVisible();
});

test('Eine Datei mit falscher Unterschrift oder für eine neuere App wird verworfen', async ({ page }) => {
  lege(neueGrenze, false);
  await beispiel(page);
  await zuDenWerten(page);
  await suche(page);
  await expect(page.getByText('Die Signatur stimmt nicht. Die Datei wird verworfen.')).toBeVisible();
  lege(d => {
    neueGrenze(d);
    d.abAppVersion = '99.0.0';
  });
  await suche(page);
  await expect(page.getByText(/ist ein App-Update nötig/)).toBeVisible();
  lege(d => {
    neueGrenze(d);
    d.werte.find(w => w.id === 'rentenwert')!.wert = 4000;
  });
  await suche(page);
  await expect(page.getByText(/unplausibel und wird verworfen/)).toBeVisible();
  await expect(page.getByText(/Zuletzt gesucht/)).toHaveCount(0);
});

test('Automatisch: sucht von selbst und führt mit einem Tipp hin, „Aus“ nimmt den Knopf weg', async ({ page }) => {
  lege(neueGrenze);
  await beispiel(page);
  await zuDenWerten(page);
  const wahl = page.getByRole('group', { name: 'Nach neuen Werten suchen' });
  await wahl.getByRole('button', { name: 'Aus', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Jetzt suchen' })).toHaveCount(0);
  await wahl.getByRole('button', { name: 'Automatisch' }).click();
  await expect(page.getByText(/höchstens einmal in der Woche/)).toBeVisible();
  await expect(page.getByText('Es gibt neue Gesetzeswerte.')).toBeVisible();
  await reiter(page, 'Übersicht');
  await page.getByRole('button', { name: 'Ansehen' }).click();
  await expect(page.getByRole('heading', { name: 'Nach neuen Werten suchen' })).toBeVisible();
  await expect(page.getByText('Zuletzt gesucht am 29.12.2026.')).toBeVisible();
  // In derselben Woche fragt die App nicht noch einmal
  await page.waitForTimeout(300);
  let anfragen = 0;
  page.on('request', r => {
    if (r.url().includes('werte.json')) anfragen++;
  });
  await page.reload();
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
  await page.waitForTimeout(500);
  expect(anfragen).toBe(0);
});

for (const breite of [320, 390, 1440])
  test(`Datenschutz und Nutzungsbedingungen: höchstens zwei Tipps, auch offline (${breite} px)`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: breite, height: 844 });
    await page.goto('./');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    const pruefe = async () => {
      for (const [name, kapitel, satz] of [
        ['Datenschutz', 'Auf einen Blick', 'Die Protokolle werden nach höchstens 14 Tagen gelöscht.'],
        ['Nutzungsbedingungen', '2. Keine Beratung', 'Alle Ergebnisse sind Schätzungen.'],
      ] as const) {
        const blatt = page.getByRole('dialog', { name });
        await page.getByRole('button', { name, exact: true }).click();
        await expect(blatt.getByRole('heading', { name: kapitel })).toBeVisible();
        await expect(blatt).toContainText(satz);
        await expect(blatt.getByRole('link', { name: 'Impressum' })).toHaveAttribute(
          'href',
          'https://rentspannt.example/impressum/',
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(v => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
        await page.keyboard.press('Escape');
        await expect(blatt).toBeHidden();
      }
    };
    await pruefe(); // ein Tipp auf der Startseite
    await page.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).click();
    await reiter(page, 'Mehr');
    await pruefe(); // zwei Tipps mittendrin
  });
