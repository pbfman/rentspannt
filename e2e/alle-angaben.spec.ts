import { beispiel, expect, istHandy, reiter, test } from './hilfen';

// Jede Art von Vorsorge mit allen Angaben öffnen, in „Aktuell“ und in der Simulation, einfach und als Experte
const ARTEN = [
  'Gesetzliche Rente',
  'Betriebliche Altersvorsorge',
  'Altersvorsorgedepot (AVD)',
  'Weiteres Depot',
  'Riester-Vertrag',
  'Weitere Einnahme',
];
for (const experte of [false, true])
  test(`Alle Angaben jeder Vorsorge lassen sich öffnen und ändern${experte ? ' (Experte)' : ''}`, async ({ page }) => {
    test.setTimeout(120_000);
    await beispiel(page);
    if (experte) {
      await reiter(page, 'Mehr');
      await page.getByRole('button', { name: 'Experte', exact: true }).click();
    }
    for (const art of ARTEN) {
      await reiter(page, 'Aktuell');
      await page.getByRole('button', { name: '+ Vorsorge hinzufügen' }).click();
      const knopf = page.getByRole('dialog').getByRole('button', { name: art });
      if (await knopf.isDisabled()) {
        await page.keyboard.press('Escape');
        await page
          .getByRole('button', { name: new RegExp(`^${art.replace(/[()]/g, '.')}`) })
          .first()
          .click();
      } else await knopf.click();
      if (!experte) await page.getByRole('button', { name: /^Weitere Angaben/ }).click();
      const pause = page.getByRole('button', { name: /^(Beitragspause|Sparpause|Zeit ohne volle Beiträge) mehr/ });
      if (await pause.count()) {
        await pause.click();
        await expect(page.getByRole('button', { name: /^(Pause ab Alter|Beginnt mit) mehr/ })).toBeVisible();
      } else expect(['Weitere Einnahme', 'Riester-Vertrag']).toContain(art);
      if (art === 'Riester-Vertrag') {
        // Nur wer weiter einzahlt, kann die Beiträge auch unterbrechen
        await page.getByLabel('Was damit passieren soll').selectOption('behalten');
        await page.getByRole('button', { name: 'Beitragspause mehr' }).click();
        await expect(page.getByRole('button', { name: 'Pause ab Alter mehr' })).toBeVisible();
      }
      if (istHandy(page)) await page.getByRole('button', { name: 'Zurück' }).click();
    }
    // Dieselben Angaben in der Simulation
    await reiter(page, 'Simulation');
    const details = page.getByRole('button', { name: /^Details / });
    const n = await details.count();
    expect(n).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < n; i++) {
      await details.nth(i).click();
      if (!experte)
        for (const w of await page.getByRole('button', { name: /^Weitere Angaben/, expanded: false }).all())
          await w.click();
      await expect(details.nth(i)).toHaveAttribute('aria-expanded', 'true');
    }
  });
