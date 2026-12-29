import { expect, test as basis, type Page } from '@playwright/test';

// Der Tag, an dem die Tests spielen. Sonst ändern sich mit jedem Monat die Beträge.
// Mit E2E_HEUTE=2027-07-01 lässt sich prüfen, ob die App auch an anderen Tagen läuft.
export const HEUTE = process.env.E2E_HEUTE ?? '2026-12-29';

// Stellt nur das Datum um. Die Uhr von Playwright würde auch die Zeitmessung des Browsers ersetzen, die eine Seite der App ausliest.
export const aufTag = (page: Page, tag: string) =>
  page.addInitScript(t => {
    const Echt = Date;
    const versatz = new Echt(`${t}T10:00:00`).getTime() - Echt.now();
    window.Date = new Proxy(Echt, {
      construct: (_, a) => (a.length ? Reflect.construct(Echt, a) : new Echt(Echt.now() + versatz)),
      get: (d, k) => (k === 'now' ? () => Echt.now() + versatz : Reflect.get(d, k)),
    });
  }, tag);

// Jeder Test schlägt fehl, wenn die Seite Fehler meldet oder etwas von fremden Servern lädt.
export const test = basis.extend<{ waechter: void }>({
  waechter: [
    async ({ page, baseURL }, use) => {
      const fehler: string[] = [];
      const fremd: string[] = [];
      page.on('pageerror', e => fehler.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error') fehler.push(m.text());
      });
      page.on('request', r => {
        const u = r.url();
        if (!u.startsWith(baseURL!) && !u.startsWith('data:') && !u.startsWith('blob:')) fremd.push(u);
      });
      await aufTag(page, HEUTE);
      await use();
      expect(fehler, 'Fehler in der Seite').toEqual([]);
      expect(fremd, 'Anfragen an fremde Server').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const reiter = (page: Page, name: string) =>
  page.locator('#tabs').getByRole('button', { name, exact: true }).click();
export async function beispiel(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).click();
  await expect(page.getByText('Woher das Geld kommt')).toBeVisible();
}
export const istHandy = (page: Page) => page.viewportSize()!.width < 820;
export const grosserBetrag = async (page: Page) =>
  (await page.locator('.big').first().textContent())!.replace(/[^\d]/g, '');
