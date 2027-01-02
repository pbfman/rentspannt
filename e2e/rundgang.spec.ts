// Ungewöhnliche Pläne durch jede Seite, alles aufgeklappt: keine kaputten Zahlen, keine Fehler, nichts steht über
import type { Page } from '@playwright/test';
import {
  neueBetriebliche,
  neueEinnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Ich,
  type Vorsorge,
} from '../src/daten/modell';
import { expect, HEUTE, istHandy, reiter, test } from './hilfen';

const stand = (betrag: number) => [{ betrag, am: HEUTE }];
const plan = (ich: Partial<Ich>, vorsorgen: Vorsorge[]) =>
  neuerPlan({ ich: neuesIch({ brutto: 4000, wunsch: 2500, ...ich }), vorsorgen });

const PLAENE = {
  'ohne Vorsorge': plan({ geburtsdatum: '1990-05-05' }, []),
  'überall null': plan({ geburtsdatum: '1980-01-01', brutto: 0, wunsch: 0, inflation: 0 }, [
    neueGesetzliche({ id: 'g', rente: 0 }),
    neueBetriebliche({ id: 'b', eigen: 0, zuschuss: 0 }),
    neuesAvd({ id: 'a', beitrag: 0 }),
    neuesDepot({ id: 'd', sparrate: 0 }),
  ]),
  'Riester neben dem AVD und einer im Übertrag': plan({ geburtsdatum: '1980-06-10', kinder: 1 }, [
    neuesAvd({ id: 'a', beitrag: 100 }),
    neuesRiester({
      id: 'r',
      verwendung: 'behalten',
      beitrag: 80,
      staende: stand(9000),
      eingezahlt: 9500,
      zulagen: 1500,
      garantierteRente: 31,
    }),
    neuesRiester({ id: 'r2', name: 'Riester bei der Bank', verwendung: 'uebertragen', staende: stand(7000) }),
  ]),
  'nur ein übertragener Riester': plan({ geburtsdatum: '1975-02-28' }, [
    neuesRiester({ id: 'r', verwendung: 'uebertragen', staende: stand(12000) }),
  ]),
  'nur eine Einnahme': plan({ geburtsdatum: '1980-02-29' }, [neueEinnahme({ id: 'e', betrag: 700 })]),
  'sehr jung': plan({ geburtsdatum: '2008-12-31', brutto: 900 }, [neuesDepot({ id: 'd', sparrate: 25 })]),
  'schon lange in Rente': plan({ geburtsdatum: '1934-06-15' }, [
    neueGesetzliche({ id: 'g', rente: 1500, beginn: 63 }),
    neuesDepot({ id: 'd', staende: stand(100000), beginn: 66 }),
  ]),
  'sehr große Zahlen und Namen': plan({ geburtsdatum: '1985-07-07', brutto: 95000, wunsch: 20000, inflation: 8 }, [
    neueGesetzliche({ id: 'g', rente: 3500 }),
    neuesDepot({
      id: 'd',
      name: 'Ein sehr langer Name für ein Depot bei einer Bank mit langem Namen',
      sparrate: 20000,
      staende: stand(9_000_000),
      rendite: 12,
    }),
  ]),
};

async function pruefe(page: Page, wo: string) {
  const zu = page.locator('#app button[aria-expanded=false]:visible');
  for (let i = 0; i < 40 && (await zu.count()); i++) await zu.first().click();
  const text = await page.locator('#root').innerText();
  expect(text, wo).not.toMatch(/NaN|Infinity|undefined|∞|\[object|\bnull\b|[−-]0 €|[−-]−/);
  expect(text, wo).not.toContain('schiefgegangen');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), wo).toBe(true);
}

for (const [name, p] of Object.entries(PLAENE))
  test(`Rundgang: ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('./');
    await page
      .locator('input[type=file]')
      .first()
      .setInputFiles({
        name: 'plan.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ app: 'rentspannt', plan: p })),
      });
    await expect(page.locator('#tabs')).toBeVisible();
    for (const r of ['Übersicht', 'Simulation', 'Entnahme', 'Aktuell', 'Mehr']) {
      await reiter(page, r);
      await pruefe(page, r);
    }
    await reiter(page, 'Aktuell');
    for (let i = 0; i < p.vorsorgen.length; i++) {
      await reiter(page, 'Aktuell');
      await page.locator('button.po').nth(i).click();
      if (istHandy(page)) await expect(page.locator('#kopf .bk')).toBeVisible();
      await pruefe(page, `Vorsorge ${i + 1}`);
    }
  });
