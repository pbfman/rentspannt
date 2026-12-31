// Die wichtigsten Wege durch die App: Detailseiten, Rechenweg, Import, Reform, Szenarien
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { beispiel, expect, grosserBetrag, istHandy, reiter, test } from './hilfen';

const zahl = async (page: Page) => Number(await grosserBetrag(page));
const CSV = 'tests/rentenuebersicht-beispiel.csv';
async function detail(page: Page, name: string) {
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: name }).click();
}

test('Betriebliche Altersvorsorge: zugesagt, schlecht, erwartet und alle Entscheidungshilfen', async ({ page }) => {
  await beispiel(page);
  await detail(page, 'Betriebliche Altersvorsorge');
  const zeile = page.locator('tr', { hasText: 'Im Monat, vor Abzügen' });
  await expect(zeile.locator('td').nth(2)).not.toHaveText('…');
  const [g, s, e] = (await zeile.locator('td').allTextContents()).slice(1).map(t => Number(t.replace(/\D/g, '')));
  expect(g!).toBeGreaterThan(0);
  expect(g!).toBeLessThanOrEqual(s!);
  expect(s!).toBeLessThan(e!);
  await expect(page.getByText(/Deine 160 € kosten dich heute nur etwa/)).toBeVisible();
  await page.getByRole('button', { name: 'Mehr oder weniger einzahlen?' }).click();
  await expect(
    page.getByText(/bringt jeder Euro hier mehr als im Depot|bringt im Depot von Anfang an mehr/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Einmal oder monatlich?' }).click();
  await expect(page.locator('tr', { hasText: 'Einmalig nach Abzügen' })).toContainText('€');
});

test('Rechenweg: eigene Angaben gleich dort ändern', async ({ page }) => {
  await beispiel(page);
  await detail(page, 'Depot');
  const vorher = await zahl(page);
  await page.getByRole('button', { name: 'So gerechnet' }).click();
  await page.locator('.zr summary', { hasText: 'Sparrate im Monat' }).click();
  await page.locator('.zettel').getByLabel('Sparrate im Monat').fill('500');
  await page.keyboard.press('Enter');
  await expect.poll(() => zahl(page)).toBeGreaterThan(vorher);
  await page.getByRole('button', { name: 'Jahr für Jahr' }).click();
  for (const k of ['Rendite', 'Kosten', 'Steuern', 'Stand'])
    await expect(page.getByRole('columnheader', { name: k, exact: true })).toBeVisible();
  await page.locator('.zr summary', { hasText: 'Depotwert' }).click();
  await page.locator('.zettel').getByRole('button', { name: 'Stand ändern' }).click();
  await expect(page.getByRole('dialog', { name: 'Stand eintragen' })).toBeVisible();
});

test('Annahmen lassen sich einzeln zurücksetzen, die bisherige Rendite steht daneben', async ({ page }) => {
  await beispiel(page);
  await detail(page, 'Depot');
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await expect(page.getByText(/Bisher rund/)).toBeVisible();
  await page.getByRole('button', { name: 'Rendite im Jahr mehr' }).click();
  await page.getByRole('button', { name: 'Rendite im Jahr zurück auf 6 %' }).click();
  await expect(page.getByRole('textbox', { name: 'Rendite im Jahr' })).toHaveValue('6');
});

test('Über mich: heutiges Netto, verheiratet mit Steuerklasse IV und doppeltem Freibetrag', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Über mich/ }).click();
  await expect(page.getByText(/Netto bleiben dir heute etwa/)).toBeVisible();
  await page.getByRole('switch', { name: 'Verheiratet' }).click();
  await expect(page.getByRole('textbox', { name: 'Steuerklasse' })).toHaveValue('4');
  await detail(page, 'Depot');
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByRole('textbox', { name: 'Freistellungsauftrag' }).fill('5000');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Freistellungsauftrag' })).toHaveValue('2.000');
});

test('Rentenreform: Altersgrenzen und Wirkung, danach gilt sie auf der Seite der Rente', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
  await expect(page.locator('tr', { hasText: 'Reguläre Rente' })).toContainText('ca. 68 J. 3 M.');
  await page.getByRole('switch', { name: 'Rentenreform mitrechnen' }).click();
  await detail(page, 'Gesetzliche Rente');
  await page.getByRole('button', { name: 'Welche Möglichkeiten habe ich?' }).click();
  await expect(page.getByText(/Mit 68 Jahren und 3 Monaten, ganz regulär/)).toBeVisible();
  await page.getByText(/Mit 68 Jahren und 3 Monaten, ganz regulär/).click();
  await expect(page.getByText('das sind 68 Jahre und 3 Monate')).toBeVisible();
  await page.getByRole('button', { name: 'Rente ab mehr' }).click();
  await expect(page.getByRole('textbox', { name: 'Rente ab' })).toHaveValue('69');
});

test('Abgelehnte Werte: Die Übersicht sagt, dass altes Recht gilt', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Gesetze und neue Werte' }).click();
  await page.getByRole('button', { name: /^Zuletzt geändert/ }).click();
  await page.getByRole('button', { name: /^Mit altem Wert rechnen: Beitragsgrenze Krankenkasse/ }).click();
  await reiter(page, 'Übersicht');
  await page.getByRole('button', { name: /Rechnet mit altem Recht.*Ein neuer Wert ist noch nicht übernommen/ }).click();
  await page.getByRole('button', { name: /^Übernehmen: Beitragsgrenze Krankenkasse/ }).click();
  await reiter(page, 'Übersicht');
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
  await expect(page.getByRole('button', { name: /Rechnet mit altem Recht/ })).toHaveCount(0);
});

test('Mehrere Szenarien: Übersicht und Simulation rechnen mit dem gewählten', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await page
    .getByRole('button', { name: istHandy(page) ? '+ Neu' : /Szenario 1/ })
    .first()
    .click();
  if (!istHandy(page)) await page.getByRole('button', { name: '+ Neues Szenario' }).click();
  await page.getByRole('button', { name: 'Kapital erhalten' }).last().click();
  await reiter(page, 'Übersicht');
  const mit = await zahl(page);
  await page.getByLabel('Depot nach Entnahme-Szenario').selectOption('1');
  await expect.poll(() => zahl(page)).toBeGreaterThan(mit);
  await expect(page.getByText(/Alles auf einmal wären/)).toBeVisible();
});

test('Digitale Rentenübersicht im Assistenten: Verträge kommen vollständig an', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  await page.getByLabel('Wann bist du geboren?').fill('1978-12-15');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Schneller: aus einer Datei übernehmen' }).click();
  await page.locator('input[type=file]').setInputFiles(CSV);
  await expect(page.getByText('Gelesen: gesetzliche Rente, 2 betriebliche Verträge.')).toBeVisible();
  await expect(page.getByLabel('Wie hoch wird deine gesetzliche Rente?')).toHaveValue('2.882');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await reiter(page, 'Aktuell');
  for (const n of ['Gesetzliche Rente', 'Müller-Vorsorge', 'Beitragsorientierte Beispielzusage'])
    await expect(page.locator('button.po', { hasText: n })).toBeVisible();
});

test('Digitale Rentenübersicht später: zweimal laden verdoppelt nichts, falsche Datei wird abgelehnt', async ({
  page,
}) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  const lade = async (datei: string | { name: string; mimeType: string; buffer: Buffer }) => {
    await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
    const k = page.getByRole('button', { name: 'Aus rentenuebersicht.de übernehmen' });
    if ((await k.getAttribute('aria-expanded')) !== 'true') await k.click();
    await page.locator('input[type=file]').setInputFiles(datei);
  };
  await lade(CSV);
  await expect(page.locator('button.po')).toHaveCount(5);
  await lade({ name: 'x.csv', mimeType: 'text/csv', buffer: readFileSync(CSV) });
  await expect(page.locator('button.po')).toHaveCount(5);
  await lade({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b\n1;2') });
  await expect(page.getByText('Das ist keine CSV-Datei von rentenuebersicht.de.')).toBeVisible();
});

test('Beste Aufteilung nennt nie weniger als die jetzige', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  await page.getByRole('button', { name: /Beste Aufteilung finden/ }).click();
  await expect(page.getByText('Am meisten bringt')).toBeVisible();
  const w = async (n: string) =>
    Number((await page.locator('tr', { hasText: n }).locator('td').last().textContent())!.replace(/\D/g, ''));
  expect(await w('Beste')).toBeGreaterThanOrEqual(await w('Aktuell'));
  expect(await w('Beste')).toBeGreaterThanOrEqual(await w('Nur Depot'));
});

test('Einnahme befristen und wieder auf lebenslang stellen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await page.getByRole('button', { name: 'Weitere Einnahme' }).click();
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByRole('textbox', { name: 'Bis Alter' }).fill('70');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'wieder automatisch' }).click();
  await expect(page.getByText('lebenslang', { exact: true })).toBeVisible();
});

test('Rentenbrief aus dem ersten Halbjahr zählt mehr Punkte', async ({ page }) => {
  await beispiel(page);
  await detail(page, 'Gesetzliche Rente');
  const vorher = await zahl(page);
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByLabel('Rentenbrief aus').selectOption('1');
  await expect.poll(() => zahl(page)).toBeGreaterThan(vorher);
});

test('Detailseite: Summe, Tipp, Angaben, Fragen und Rechenweg sind klar getrennt, bei jeder Vorsorge', async ({
  page,
}) => {
  await beispiel(page);
  await detail(page, 'Betriebliche Altersvorsorge');
  await expect(page.locator('.summe')).toHaveText('Zusammen200 €');
  // Der Tipp steht bei der Einzahlung, vor dem Beginn der Auszahlung
  const y = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!.y;
  expect(await y(page.locator('.summe'))).toBeLessThan(await y(page.locator('.tipp')));
  expect(await y(page.locator('.tipp'))).toBeLessThan(await y(page.getByRole('textbox', { name: 'Auszahlung ab' })));
  await expect(page.getByRole('heading', { name: 'Was lohnt sich mehr?' })).toBeVisible();
  await page.getByRole('button', { name: /^Weitere Angaben.*geschätzt/ }).click();
  for (const h of ['Art der Auszahlung', 'Rendite und Kosten', 'Beiträge im Lauf der Zeit'])
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  await page.getByRole('button', { name: 'So gerechnet' }).click();
  for (const h of ['Damit rechnen wir', 'So entsteht deine Rente', 'Das geht davon ab'])
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  // Kein Text ragt ins Eingabefeld, bei keiner Art und auch mit allem offen
  for (const art of [
    'Altersvorsorgedepot (AVD)',
    'Riester-Vertrag',
    'Weitere Einnahme',
    'Gesetzliche Rente',
    'Depot',
  ]) {
    await reiter(page, 'Aktuell');
    if (['Gesetzliche Rente', 'Depot'].includes(art))
      await page.locator('button.po', { hasText: new RegExp(`^${art}`) }).click();
    else {
      await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
      await page.getByRole('dialog').getByRole('button', { name: art }).click();
    }
    const zu = page.locator('.auf>button[aria-expanded=false]');
    while (await zu.count()) await zu.first().click();
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('.fe')].flatMap(f => {
          const r = f.lastElementChild!.getBoundingClientRect();
          const la = f.querySelector('.la')!;
          return [...la.querySelectorAll('*'), la]
            .filter(e => {
              const q = e.getBoundingClientRect();
              return q.right > r.left + 1 && q.bottom > r.top + 1 && q.top < r.bottom - 1;
            })
            .map(() => f.textContent!.slice(0, 40));
        }),
      ),
      art,
    ).toEqual([]);
  }
});
