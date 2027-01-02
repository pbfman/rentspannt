// Funktionen, die sonst kein Test bedient: Menüs, Rückgängig, Sparpläne, leere Zustände, Sonderfälle beim Eintragen
import type { Page } from '@playwright/test';
import { beispiel, expect, grosserBetrag, istHandy, reiter, test } from './hilfen';

const zahl = async (page: Page) => Number(await grosserBetrag(page));
const uebersicht = async (page: Page) => {
  await reiter(page, 'Übersicht');
  return zahl(page);
};
const detail = async (page: Page, name: string) => {
  await reiter(page, 'Aktuell');
  await page.locator('button.po', { hasText: name }).click();
};
const einstellen = async (page: Page) => {
  if (istHandy(page)) await page.getByRole('button', { name: 'Einstellen', exact: true }).first().click();
};
const vergleichen = async (page: Page) => {
  if (istHandy(page)) await page.getByRole('button', { name: 'Vergleichen', exact: true }).first().click();
};
const rueckgaengig = (page: Page) => page.getByRole('button', { name: 'Rückgängig' }).click();
const feld = async (page: Page, name: string, wert: string) => {
  const f = page.getByRole('textbox', { name, exact: true });
  await f.fill(wert);
  await f.press('Enter');
};

test('Simulation umbenennen, verwerfen und löschen, jeweils mit Rückgängig', async ({ page }) => {
  await beispiel(page);
  await page.getByRole('button', { name: /mehr im Monat ins Depot/ }).click();
  await einstellen(page);
  const menue = (name: string) => page.getByRole('button', { name: `Simulation ${name} bearbeiten` }).click();
  const waehler = page.locator('.pick .wa');
  await menue('A');
  await page.getByRole('button', { name: 'Umbenennen' }).click();
  await page.getByLabel('Name').fill('Sparfuchs');
  await page.keyboard.press('Enter');
  await expect(waehler).toContainText('Sparfuchs');
  await menue('A');
  await page.getByRole('button', { name: 'Kopie anlegen' }).click();
  await expect(waehler).toContainText('Simulation B');
  await expect(waehler).not.toContainText('Sparfuchs'); // die Kopie beschreibt sich selbst
  await menue('B');
  await page.getByRole('button', { name: 'Alle Änderungen verwerfen' }).click();
  await expect(waehler).toContainText('Noch wie aktuell');
  await rueckgaengig(page);
  await expect(waehler).toContainText('Depot');
  await menue('B');
  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByText('Simulation gelöscht.')).toBeVisible();
  await expect(waehler).toContainText('Sparfuchs');
  await rueckgaengig(page);
  await waehler.click();
  await expect(page.getByRole('dialog').getByRole('radio')).toHaveCount(2);
  await page.getByRole('radio', { name: /^B:/ }).click();
  await expect(waehler).toContainText('Simulation B');
});

test('Entnahme-Szenario umbenennen, kopieren, löschen; mehr als zehn gibt es nicht', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await einstellen(page);
  const waehler = page.locator('.pick .wa');
  await page.getByRole('button', { name: 'Szenario 1 bearbeiten' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Löschen' })).toHaveCount(0); // das letzte bleibt
  await page.getByRole('button', { name: 'Umbenennen' }).click();
  await page.getByLabel('Name').fill('Mein Plan');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(waehler).toContainText('Mein Plan');
  for (let i = 2; i <= 10; i++) {
    await page.getByRole('button', { name: /^Szenario \d+ bearbeiten/ }).click();
    await page.getByRole('button', { name: 'Kopie anlegen' }).click();
    await expect(waehler).toContainText(`Szenario ${i}`);
  }
  await page.getByRole('button', { name: 'Szenario 10 bearbeiten' }).click();
  await page.getByRole('button', { name: 'Kopie anlegen' }).click();
  await expect(page.getByText(/Mehr als 10 Szenarien gehen nicht/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByText('Szenario gelöscht.')).toBeVisible();
  await expect(waehler).toContainText('Szenario 1');
  // Im Vergleich liegen höchstens fünf nebeneinander
  await vergleichen(page);
  const linien = page.locator('.lg button[role=checkbox]');
  await expect(linien).toHaveCount(9);
  await expect(page.locator('.lg button[aria-checked=true]')).toHaveCount(4);
  await page.locator('.lg button[aria-checked=false]').first().click();
  await page.locator('.lg button[aria-checked=false]').first().click();
  await expect(page.getByText(/Bis zu 5 nebeneinander/)).toBeVisible();
});

test('Vergleich mit verschiedenen Entnahme-Szenarien nennt sie je Simulation', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await page.locator('#kopf .nb').click();
  await page.getByRole('button', { name: 'Kapital erhalten' }).last().click();
  await reiter(page, 'Übersicht');
  await page.locator('#szov').selectOption('1');
  await page.getByRole('button', { name: /mehr im Monat ins Depot/ }).click();
  await expect(page.getByText(/^Alle mit Szenario 1: Aufbrauchen bis 95/)).toBeVisible();
  await einstellen(page);
  await page.locator('#sz-A').selectOption('2');
  await vergleichen(page);
  await expect(page.getByText(/A: Szenario 2, Kapital erhalten/)).toBeVisible();
  // Zurück auf „wie Aktuell“ nimmt die Abweichung wieder weg
  await einstellen(page);
  await page.locator('#sz-A').selectOption('');
  await vergleichen(page);
  await expect(page.getByText(/^Alle mit Szenario 1/)).toBeVisible();
});

test('Nur simulierte Vorsorge wieder aus der Simulation nehmen', async ({ page }) => {
  await beispiel(page);
  await page.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
  await einstellen(page);
  await page.getByRole('button', { name: 'Details Altersvorsorgedepot' }).click();
  await page.getByRole('button', { name: 'Aus der Simulation nehmen' }).click();
  await expect(page.getByRole('button', { name: 'Details Altersvorsorgedepot' })).toHaveCount(0);
  await rueckgaengig(page);
  await expect(page.getByRole('button', { name: 'Details Altersvorsorgedepot' })).toBeVisible();
});

test('Vorsorge löschen und zurückholen, samt Änderungen in Simulationen', async ({ page }) => {
  await beispiel(page);
  const vorher = await zahl(page);
  await page.getByRole('button', { name: /mehr im Monat ins Depot/ }).click();
  await detail(page, 'Depot');
  await page.getByRole('button', { name: 'Löschen', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  expect(await uebersicht(page)).toBeLessThan(vorher);
  await rueckgaengig(page);
  expect(await uebersicht(page)).toBe(vorher);
  await reiter(page, 'Simulation');
  await vergleichen(page);
  await expect(page.locator('.lg button')).toHaveCount(2);
});

test('Mehrere Sparpläne: Rate und Kosten ausrechnen und übernehmen', async ({ page }) => {
  await beispiel(page);
  await detail(page, 'Depot');
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByRole('button', { name: /^TER aus mehreren Sparplänen/ }).click();
  await expect(page.getByText(/Zusammen 300 € im Monat/)).toBeVisible();
  const zeile = (n: number, name: string) => page.locator('.te:not(.s)').nth(n).getByLabel(name, { exact: true });
  const setze = async (n: number, name: string, wert: string) => {
    await zeile(n, name).fill(wert);
    await zeile(n, name).press('Enter');
  };
  await page.getByRole('button', { name: '+ Sparplan' }).click();
  await setze(3, 'Name', 'Kleine Werte');
  await setze(3, 'Rate', '100');
  await setze(3, 'TER', '0,6');
  await page.locator('.te:not(.s)').nth(1).getByRole('button', { name: 'Zeile löschen' }).click();
  // 200 € zu 0,22 %, 40 € zu 0,2 % und 100 € zu 0,6 %
  await expect(page.getByText(/Zusammen 340 € im Monat, im Schnitt 0,33 % TER/)).toBeVisible();
  await page.getByRole('button', { name: 'Rate und TER übernehmen' }).click();
  await expect(page.getByText('Genau so ist es schon eingetragen.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Sparrate im Monat', exact: true })).toHaveValue('340');
  for (const n of [0, 1, 2]) await setze(n, 'Rate', '0');
  await page.getByRole('button', { name: 'Rate und TER übernehmen' }).click();
  await expect(page.getByText('Trage zuerst eine Sparrate ein.')).toBeVisible();
});

test('Annahmen als Paket übernehmen und zurücknehmen, auch für Verträge mit einer Gesamtrendite', async ({ page }) => {
  await beispiel(page);
  const vorher = await zahl(page);
  await detail(page, 'Betriebliche Altersvorsorge');
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByRole('switch', { name: 'Fondsanteil ändert sich laufend' }).click();
  const gesamt = page.getByRole('textbox', { name: /Rendite im ganzen Vertrag|Rendite des ganzen/ });
  await expect(gesamt).toHaveValue('4,5');
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Wunsch und Annahmen/ }).click();
  await page.getByRole('button', { name: 'optimistisch' }).click();
  await expect(page.getByText(/8 % Rendite, 2 % Inflation/)).toBeVisible();
  await detail(page, 'Betriebliche Altersvorsorge');
  await expect(gesamt).toHaveValue('5,5'); // halb 8 %, halb 3 %
  expect(await uebersicht(page)).toBeGreaterThan(vorher);
  await rueckgaengig(page);
  expect(await uebersicht(page)).toBe(vorher);
});

test('Ohne jede Vorsorge: von Hand anfangen, Depot aus der Entnahme heraus, Assistent', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  await page.getByRole('button', { name: 'Gleich zu den Details' }).click();
  for (const seite of ['Übersicht', 'Simulation']) {
    await reiter(page, seite);
    await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();
  }
  await reiter(page, 'Entnahme');
  await expect(page.getByRole('heading', { name: 'Hier geht es um dein Depot' })).toBeVisible();
  await page.getByRole('button', { name: 'Depot hinzufügen' }).click();
  await expect(page.getByRole('button', { name: /Depotwert aktuell/ })).toBeVisible();
  await reiter(page, 'Mehr');
  await page.getByRole('button', { name: 'Alle Daten löschen' }).last().click();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  await page.getByRole('button', { name: 'Gleich zu den Details' }).click();
  await reiter(page, 'Übersicht');
  await page.getByRole('button', { name: 'Assistent starten' }).click();
  await expect(page.getByText('Schritt 1 von 7')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page.getByRole('button', { name: 'Mit Beispieldaten ansehen' })).toBeVisible();
});

test('Reicht der feste Betrag nicht, schlägt die App einen vor, der reicht', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Entnahme');
  await einstellen(page);
  await page.getByRole('button', { name: 'Fester Betrag' }).click();
  await feld(page, 'Betrag im Monat', '3000');
  await expect(page.getByText(/^Mit [\d.]+ € im Monat vor Abzügen reicht es trotzdem bis 95\.$/)).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Rate so einstellen' }).click();
  await expect(page.getByText(/reicht es trotzdem/)).toHaveCount(0);
  const betrag = Number((await page.getByRole('textbox', { name: 'Betrag im Monat' }).inputValue()).replace(/\D/g, ''));
  expect(betrag).toBeGreaterThan(500);
  expect(betrag).toBeLessThan(3000);
  await expect(page.locator('.g3')).toContainText('95');
});

test('Ereignis einem anderen Vertrag zuordnen, mit den Knöpfen ändern, Unsinn wird verworfen', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Wunsch und Annahmen/ }).click();
  await page.getByLabel('Ereignis hinzufügen').selectOption('sparrate');
  await page.getByLabel('Betrifft').selectOption({ label: 'Betriebliche Altersvorsorge' });
  await expect(page.getByText('zusammen mit dem Zuschuss')).toBeVisible();
  const betrag = page.getByRole('textbox', { name: 'Sparrate ändern: Neuer Beitrag im Monat' });
  await page.getByRole('button', { name: 'Sparrate ändern: Neuer Beitrag im Monat weniger' }).click();
  await expect(betrag).toHaveValue('190');
  await betrag.fill('viel');
  await betrag.press('Enter');
  await expect(betrag).toHaveValue('190');
  await page.getByRole('button', { name: 'Sparrate ändern: Ab Alter weniger' }).click();
  await expect(page.getByRole('textbox', { name: 'Sparrate ändern: Ab Alter' })).toHaveValue('38');
});

test('Erwachsene Kinder: weniger Beitrag zur Pflegeversicherung', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Über mich/ }).click();
  await expect(page.getByRole('switch', { name: 'Ich habe erwachsene Kinder' })).toHaveCount(0);
  await feld(page, 'Kinder mit Kindergeld', '0');
  const ohne = await uebersicht(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: /^Über mich/ }).click();
  await page.getByRole('switch', { name: 'Ich habe erwachsene Kinder' }).click();
  expect(await uebersicht(page)).toBeGreaterThan(ohne);
});

test('Altersvorsorgedepot: Entscheidungshilfen, Rente statt Auszahlplan, ein Teil sofort', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await page.getByRole('button', { name: 'Altersvorsorgedepot (AVD)' }).click();
  await expect(page.getByText('Zulage vom Staat')).toBeVisible();
  await page.getByRole('button', { name: 'Hier oder ins Depot?' }).click();
  await expect(page.getByText(/bringt jeder Euro hier mehr als im Depot/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Zulagen und Steuervorteil helfen dem Vertrag/)).toBeVisible();
  await page.getByRole('button', { name: 'Einmal oder monatlich?' }).click();
  await expect(page.getByRole('columnheader', { name: '30 % sofort' })).toBeVisible();
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  const rate = page.locator('tr', { hasText: 'Im Monat, vor Abzügen' }).locator('td').last();
  const plan = await rate.textContent();
  await page.getByLabel('Auszahlung als').selectOption('rente');
  await expect(rate).not.toHaveText(plan!);
  await expect(page.getByRole('textbox', { name: 'Rentenfaktor' })).toBeVisible();
  await feld(page, 'Zu Beginn auf einmal', '30');
  await expect(page.getByText(/^Einmalig [\d.]+ € nach Abzügen mit 67/)).toBeVisible();
  await page.getByRole('button', { name: /^So gerechnet/ }).click();
  await expect(page.locator('.zr summary', { hasText: 'Davon zu Beginn auf einmal' })).toBeVisible();
  // Ein zweites gibt es nicht
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await expect(page.getByRole('button', { name: 'Altersvorsorgedepot (AVD), schon da' })).toBeDisabled();
});

test('Riester ins AVD übertragen: Der eigene Beginn verschwindet, wenn schon ein AVD da ist', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Simulation');
  await einstellen(page);
  const dazu = async (name: string) => {
    await page.getByRole('button', { name: '+ Vorsorge dazustellen' }).click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
  };
  await dazu('Riester-Vertrag');
  await page.getByLabel('Was damit passieren soll').selectOption('uebertragen');
  const karte = page.locator('.ka', { has: page.getByRole('button', { name: 'Details Riester-Vertrag' }) });
  await expect(
    karte
      .getByRole('textbox', { name: 'Beginn', exact: true })
      .or(karte.getByLabel(/Beginn|Ab Alter|ab/i))
      .first(),
  ).toBeVisible();
  const felder = await karte.getByRole('textbox').count();
  await dazu('Altersvorsorgedepot (AVD)');
  await expect(karte.getByRole('textbox')).toHaveCount(felder - 1);
});

test('Blätter: Tab bleibt drin, Klick daneben und Escape schließen', async ({ page }) => {
  await beispiel(page);
  await page
    .getByRole('button', { name: /^Erklärung|^Was heißt|^Info/ })
    .first()
    .click();
  const blatt = page.getByRole('dialog');
  await expect(blatt).toBeVisible();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
  await page.locator('.sheet').click({ position: { x: 5, y: 5 } });
  await expect(blatt).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Erklärung|^Was heißt|^Info/ })
    .first()
    .click();
  await page.keyboard.press('Escape');
  await expect(blatt).toHaveCount(0);
});

test('Assistent: ohne Arbeit, weitere Angaben, einen Schritt zurück', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
  const weiter = () => page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByLabel('Wann bist du geboren?').fill('1980-05-05');
  await weiter();
  await page.getByRole('button', { name: 'arbeitslos' }).click();
  await expect(page.getByText(/laufen 80 % deiner Rentenbeiträge weiter/)).toBeVisible();
  await page.getByLabel('Wie lange voraussichtlich noch?').fill('2');
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page.getByLabel('Wann bist du geboren?')).toHaveValue('1980-05-05');
  await weiter();
  await expect(page.getByLabel('Wie lange voraussichtlich noch?')).toHaveValue('2');
  await weiter();
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await page.getByLabel('Versicherungsjahre bis heute').fill('20');
  await weiter();
  await weiter();
  await weiter();
  await weiter();
  await page.getByRole('button', { name: 'Ergebnis ansehen' }).click();
  await page.getByRole('button', { name: 'Ansehen' }).click();
  await expect(page.getByText('Die wichtigsten zuerst.', { exact: false })).toBeVisible();
  await detail(page, 'Gesetzliche Rente');
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  await expect(page.getByRole('textbox', { name: 'Versicherungsjahre', exact: false }).first()).toHaveValue('20');
});

test('Fenster breiter ziehen: aus der Handyansicht wird die Desktopansicht, nichts geht verloren', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await beispiel(page);
  await reiter(page, 'Simulation');
  await page.setViewportSize({ width: 1300, height: 800 });
  await expect(page.locator('#app.breit')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Simulation', level: 1 })).toBeVisible();
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator('#app.breit.schmal')).toBeVisible();
});

test('Kommt die App an einem anderen Tag wieder nach vorn, gilt der neue Tag', async ({ page }) => {
  await beispiel(page);
  await page.evaluate(() => {
    const morgen = Date.now() + 40 * 864e5;
    Date.now = () => morgen;
    const Alt = Date;
    window.Date = new Proxy(Alt, { construct: (_, a) => (a.length ? Reflect.construct(Alt, a) : new Alt(morgen)) });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await detail(page, 'Depot');
  // Der Stand von heute ist jetzt einen Monat alt und wird hochgerechnet
  await expect(page.getByRole('button', { name: /Depotwert aktuell/ })).toContainText(/hochgerechnet 25\.\d{3} €/);
});

test('Laden: falsches Passwort, zu große Datei, Rückgängig', async ({ page }) => {
  await beispiel(page);
  await reiter(page, 'Mehr');
  await page.getByLabel(/Passwort für die Datei/).fill('geheim');
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Als Datei sichern' }).click(),
  ]);
  const datei = (await d.path())!;
  await detail(page, 'Depot');
  await feld(page, 'Sparrate im Monat', '900');
  const mit900 = await uebersicht(page);
  await reiter(page, 'Mehr');
  await page.getByLabel('Sicherung laden').setInputFiles(datei);
  await page.getByLabel('Diese Sicherung braucht ein Passwort').fill('falsch');
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByText('Das Passwort stimmt nicht.')).toBeVisible();
  await page.getByLabel('Diese Sicherung braucht ein Passwort').fill('geheim');
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByText('Sicherung geladen.')).toBeVisible();
  expect(await uebersicht(page)).toBeLessThan(mit900);
  await rueckgaengig(page);
  expect(await uebersicht(page)).toBe(mit900);
  await reiter(page, 'Mehr');
  await page
    .getByLabel('Sicherung laden')
    .setInputFiles({ name: 'gross.json', mimeType: 'application/json', buffer: Buffer.alloc(2_100_000, 'x') });
  await expect(page.getByText('Die Datei ist zu groß.')).toBeVisible();
});

test('Riester-Vertrag vom Altersvorsorgedepot aus übertragen: Das Guthaben aus der Jahresmitteilung reicht', async ({
  page,
}) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Altersvorsorgedepot (AVD)' }).click();
  const vorher = Number(await grosserBetrag(page));
  await page.getByRole('button', { name: '+ Riester-Vertrag übertragen' }).click();
  const blatt = page.getByRole('dialog');
  await expect(blatt).toContainText('Gebildetes Kapital');
  await blatt.getByRole('textbox').first().fill('20000');
  await blatt.getByRole('button', { name: 'Speichern' }).click();
  const schalter = page.getByRole('switch', { name: 'Riester-Vertrag, 20.000 €' });
  await expect(schalter).toBeChecked();
  const mit = Number(await grosserBetrag(page));
  expect(mit).toBeGreaterThan(vorher + 50);
  // Der Rechenweg nennt ihn, nach 300 € Kosten
  await page.getByRole('button', { name: /^So gerechnet/ }).click();
  await expect(page.locator('.zr', { hasText: 'Aus dem Riester-Vertrag' })).toContainText('19.700 €');
  // Zurück und wieder hin
  await schalter.click();
  await expect.poll(async () => Number(await grosserBetrag(page))).toBe(vorher);
  await schalter.click();
  await expect.poll(async () => Number(await grosserBetrag(page))).toBe(mit);
  // Ausprobieren, ohne „Aktuell“ zu ändern
  await reiter(page, 'Simulation');
  await einstellen(page);
  await page.getByRole('button', { name: 'Details Altersvorsorgedepot' }).click();
  await schalter.click();
  await expect(schalter).not.toBeChecked();
  await reiter(page, 'Aktuell');
  await detail(page, 'Altersvorsorgedepot');
  await expect(schalter).toBeChecked();
  // In der Liste und auf seiner eigenen Seite
  await reiter(page, 'Aktuell');
  await expect(page.locator('button.po', { hasText: 'Riester-Vertrag' })).toContainText('wird ins AVD übertragen');
  await detail(page, 'Riester-Vertrag');
  await expect(page.getByText('Dieses Guthaben zählt bei deinem Altersvorsorgedepot mit.')).toBeVisible();
  await page.getByRole('button', { name: /^Ruhen lassen oder übertragen/ }).click();
  const zeile = (name: string) => page.locator('tr', { hasText: name }).locator('td');
  const betrag = async (i: number) => Number((await zeile('Netto im Monat').nth(i).textContent())!.replace(/\D/g, ''));
  expect(await betrag(2)).toBeGreaterThan(await betrag(1));
  await expect(page.getByText(/Gleichauf sind beide, wenn das AVD/)).toBeVisible();
});

test('Riester-Vertrag neben dem AVD: Die neue Förderung gilt für beide, mit Garantien aus der Mitteilung', async ({
  page,
}) => {
  await beispiel(page);
  await reiter(page, 'Aktuell');
  const dazu = async (name: string) => {
    await reiter(page, 'Aktuell');
    await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
  };
  await dazu('Riester-Vertrag');
  await page.getByLabel('Was damit passieren soll').selectOption('behalten');
  const fuelle = async (name: string, wert: string) => {
    await page.getByRole('textbox', { name, exact: true }).fill(wert);
    await page.keyboard.press('Enter');
  };
  await fuelle('Eigener Beitrag im Monat', '100');
  await expect(page.getByText(/Ohne sie rechnen wir auch keinen Steuervorteil/)).toBeVisible();
  await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
  const vorteil = page.locator('.fe', { hasText: 'Steuervorteil im Jahr' });
  await expect(vorteil).toContainText('keiner');
  await fuelle('Zulagen im Jahr', '175');
  await expect(vorteil).toContainText(/etwa [1-9]\d0 €/);
  await expect(page.getByText(/Ohne sie rechnen wir auch keinen Steuervorteil/)).toHaveCount(0);
  // Ins Depot oder ausgeben: Nur im ersten Fall steht im Alter mehr zur Verfügung
  const gesamt = async () => {
    await reiter(page, 'Übersicht');
    const x = Number(await grosserBetrag(page));
    await detail(page, 'Riester-Vertrag');
    return x;
  };
  const mitDepot = await gesamt();
  await page.getByLabel('Steuererstattung').selectOption('ausgeben');
  expect(await gesamt()).toBeLessThan(mitDepot);
  await page.getByLabel('Steuererstattung').selectOption('depot');
  await fuelle('Summe der Beiträge', '9000');
  await fuelle('Summe der Zulagen', '1500');
  await fuelle('Garantierte Rente im Monat', '200');
  // 200 € auf 10.500 €, dazu die künftigen Beiträge: mehr als 200 € brutto sind zugesagt
  expect(Number(await grosserBetrag(page))).toBeGreaterThan(150);
  await dazu('Altersvorsorgedepot (AVD)');
  await detail(page, 'Riester-Vertrag');
  await expect(page.getByRole('textbox', { name: 'Zulagen im Jahr' })).toHaveCount(0);
  await expect(page.getByText(/Neben deinem AVD gilt auch hier die neue Förderung/)).toBeVisible();
  await reiter(page, 'Aktuell');
  await expect(page.getByText(/gilt auch für deinen Riester-Vertrag die neue Förderung/)).toBeVisible();
});
