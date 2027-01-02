import AxeBuilder from '@axe-core/playwright';
import { beispiel, expect, istHandy, reiter, test } from './hilfen';
import type { Page } from '@playwright/test';

for (const farbe of ['light', 'dark'] as const)
  test(`Barrierefreiheit nach WCAG 2.2 AA, ${farbe}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: farbe });
    const pruefe = async (wo: string, p: Page = page) => {
      const r = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect
        .soft(
          r.violations.map(
            v =>
              `${wo}: ${v.id} (${v.nodes.length}×) ${v.nodes[0]!.target} ${v.nodes[0]!.failureSummary?.split('\n')[1]?.trim()}`,
          ),
          wo,
        )
        .toEqual([]);
    };
    await page.goto('./');
    await pruefe('Start');
    await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
    await pruefe('Assistent');
    await beispiel(page);
    await expect(page.getByText(/von 100 Verläufen/).first()).toBeVisible({ timeout: 20_000 });
    await pruefe('Übersicht');
    await page.getByRole('button', { name: 'Erklärung: Woher das Geld kommt' }).click();
    await pruefe('Blatt');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
    await expect(page.getByText(/reicht in \d+ von 100/).first()).toBeVisible({ timeout: 20_000 });
    await pruefe('Vergleichen');
    if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).click();
    await pruefe('Simulation');
    await reiter(page, 'Entnahme');
    await pruefe('Entnahme');
    await reiter(page, 'Aktuell');
    await pruefe('Aktuell');
    await page.locator('.po').filter({ hasText: 'Depot' }).first().click();
    await page.getByRole('button', { name: /Weitere Angaben/ }).click();
    await page.getByRole('button', { name: 'So gerechnet' }).click();
    await pruefe('Detail');
    await reiter(page, 'Aktuell');
    await page.locator('.po').filter({ hasText: 'Betriebliche' }).first().click();
    await page.getByRole('button', { name: 'Mehr oder weniger einzahlen?' }).click();
    await expect(page.getByText(/mehr als im Depot|Depot von Anfang an mehr/)).toBeVisible();
    await page.getByRole('button', { name: 'Einmal oder monatlich?' }).click();
    await pruefe('Entscheidungshilfen');
    await reiter(page, 'Aktuell');
    await page.getByRole('button', { name: /^Über mich/ }).click();
    await page.getByRole('switch', { name: 'Verheiratet' }).click();
    await pruefe('Über mich');
    await reiter(page, 'Aktuell');
    await page.getByRole('button', { name: /^Wunsch und Annahmen/ }).click();
    await page.getByRole('button', { name: 'Weitere Annahmen' }).click();
    await pruefe('Annahmen');
    await reiter(page, 'Aktuell');
    await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
    await page.getByRole('button', { name: 'Aus rentenuebersicht.de übernehmen' }).click();
    await pruefe('Import');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Altersvorsorgedepot (AVD)' }).click();
    await page.getByRole('button', { name: '+ Riester-Vertrag übertragen' }).click();
    await page.getByRole('dialog').getByRole('textbox').first().fill('20000');
    await pruefe('Riester-Guthaben eintragen');
    await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click();
    await pruefe('AVD mit Riester-Vertrag');
    await reiter(page, 'Aktuell');
    await page.locator('.po').filter({ hasText: 'Riester' }).first().click();
    await page.getByRole('button', { name: /Weitere Angaben/ }).click();
    await page.getByRole('button', { name: 'Ruhen lassen oder übertragen?' }).click();
    await pruefe('Riester-Vertrag');
    await reiter(page, 'Mehr');
    await pruefe('Mehr');
    await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
    await pruefe('Gesetze');
  });
