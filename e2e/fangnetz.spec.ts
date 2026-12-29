import { test as ohneWaechter } from '@playwright/test';
import { beispiel, expect, grosserBetrag, reiter } from './hilfen';

// Ein Fehler beim Anzeigen darf nie die ganze Seite leer räumen (der Wächter aus hilfen.ts würde hier den gewollten Fehler melden)
ohneWaechter(
  'Fehler in der Anzeige: Hinweis statt leerer Seite, sichern geht noch, danach geht es weiter',
  async ({ page }) => {
    await beispiel(page);
    const vorher = await grosserBetrag(page);
    await page.evaluate(() => {
      const w = window as unknown as { echt: typeof Number.prototype.toLocaleString };
      w.echt = Number.prototype.toLocaleString;
      Number.prototype.toLocaleString = () => {
        throw new Error('Probe');
      };
    });
    await reiter(page, 'Aktuell');
    await expect(page.getByRole('heading', { name: 'Hier ist etwas schiefgegangen' })).toBeVisible();
    const [datei] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Zahlen als Datei sichern' }).click(),
    ]);
    expect(datei.suggestedFilename()).toMatch(/^rentspannt-.*\.json$/);
    await page.evaluate(() => {
      Number.prototype.toLocaleString = (window as unknown as { echt: typeof Number.prototype.toLocaleString }).echt;
    });
    await page.getByRole('button', { name: 'Zurück zur Übersicht' }).click();
    await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
    expect(await grosserBetrag(page)).toBe(vorher);
  },
);
