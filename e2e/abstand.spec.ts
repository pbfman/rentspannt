// Statusleiste, Kamera und Navigationsleiste: Hintergründe reichen bis zum Rand, Text und Knöpfe nie.
// So kommt es auf Android an (Capacitor setzt --safe-area-inset-…) und im Browser (env(safe-area-inset-…)).
import type { Page } from '@playwright/test';
import { beispiel, expect, reiter, test } from './hilfen';

type Rand = { top: number; right: number; bottom: number; left: number };
const setze = {
  Android: async (page: Page, r: Rand) => {
    await page.addInitScript(rand => {
      const tu = () => {
        if (!document.documentElement) return;
        waechter.disconnect();
        for (const [k, v] of Object.entries(rand))
          document.documentElement.style.setProperty(`--safe-area-inset-${k}`, `${v}px`);
      };
      const waechter = new MutationObserver(tu);
      waechter.observe(document, { childList: true });
      tu();
    }, r);
  },
  Browser: async (page: Page, r: Rand) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: r });
  },
};

// Was ist im Rand zu sehen? Gefragt wird, was an jedem Punkt wirklich oben liegt, also ohne Weggescrolltes.
const imRand = (page: Page, r: Rand) =>
  page.evaluate(({ top, right, bottom, left }) => {
    const [b, h] = [innerWidth, innerHeight];
    const raus = new Set<string>();
    const wandern = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const pruefe = (e: Element, q: DOMRect, was: string) => {
      // Der sichtbare Teil, nach allen Vorfahren, die abschneiden
      let [x1, y1, x2, y2] = [q.left, q.top, q.right, q.bottom];
      for (let p = e.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.overflowY === 'visible' && s.overflowX === 'visible') continue;
        const c = p.getBoundingClientRect();
        x1 = Math.max(x1, c.left + p.clientLeft);
        y1 = Math.max(y1, c.top + p.clientTop);
        x2 = Math.min(x2, c.left + p.clientLeft + p.clientWidth);
        y2 = Math.min(y2, c.top + p.clientTop + p.clientHeight);
      }
      if (x2 - x1 < 1 || y2 - y1 < 1 || y1 >= h || y2 <= 0) return;
      const unten = e.closest('#seite, .sheet, .breit #tabs') ? h : h - bottom; // läuft beim Scrollen darunter durch
      if (y1 < top - 0.5 || x1 < left - 0.5 || x2 > b - right + 0.5 || y2 > unten + 0.5)
        raus.add(`${was} ${[x1, y1, x2, y2].map(Math.round)}`);
    };
    while (wandern.nextNode()) {
      const t = wandern.currentNode;
      if (!t.textContent?.trim() || !t.parentElement?.checkVisibility()) continue;
      const bereich = document.createRange();
      bereich.selectNodeContents(t);
      pruefe(t.parentElement, bereich.getBoundingClientRect(), t.textContent.slice(0, 30));
    }
    for (const e of document.querySelectorAll('button, input, select, a, .logo'))
      if (e.checkVisibility()) pruefe(e, e.getBoundingClientRect(), `${e.tagName} ${e.textContent?.slice(0, 30)}`);
    return [...raus];
  }, r);

const hoch: Rand = { top: 52, right: 0, bottom: 24, left: 0 };
const quer: Rand = { top: 24, right: 48, bottom: 20, left: 52 };
for (const [name, breite, hoehe, r] of [
  ['hoch', 390, 844, hoch],
  ['schmal', 320, 600, hoch],
  ['quer', 915, 412, quer],
  ['quer, kleines Handy', 740, 360, quer],
  ['quer, flach', 820, 360, quer],
  ['Tablet', 1280, 800, { ...hoch, bottom: 48 }],
] as const)
  for (const art of ['Android', 'Browser'] as const)
    test(`Platz für Statusleiste und Kamera: ${name}, ${art}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'handy', 'die Größe steht im Test');
      await page.setViewportSize({ width: breite, height: hoehe });
      await setze[art](page, r);
      const pruefe = async (wo: string) => {
        await page.waitForTimeout(150);
        await page.screenshot({ path: `test-results/abstand/${name}-${art}-${wo}.png` });
        expect(await imRand(page, r), wo).toEqual([]);
      };
      const ansEnde = () =>
        page.evaluate(() => {
          for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight) e.scrollTop = 1e6;
          // Das Fenster selbst bleibt immer stehen, nur sein Inhalt läuft
          if (document.scrollingElement!.scrollTop || document.body.scrollTop) throw new Error('Das Fenster scrollt');
        });
      // Ganz nach unten gescrollt liegt auch das letzte Wort über der Navigationsleiste
      const fuss = async (wo: string, letztes: string) => {
        await ansEnde();
        await pruefe(`${wo} unten`);
        const k = (await page.locator(letztes).last().boundingBox())!;
        expect(k.y + k.height, `${wo}: letzte Zeile`).toBeLessThanOrEqual(hoehe - r.bottom + 0.5);
      };
      await page.goto('./');
      await pruefe('Startseite');
      await fuss('Startseite', '.start > *');
      await page.getByRole('button', { name: /Schritt für Schritt/ }).click();
      await pruefe('Assistent');
      await fuss('Assistent', '#seite button');
      await beispiel(page);
      await pruefe('Übersicht');
      // Alle fünf Bereiche sind ohne Scrollen ganz zu sehen
      const mehr = (await page.locator('#tabs').getByRole('button', { name: 'Mehr' }).boundingBox())!;
      expect(mehr.y + mehr.height, '„Mehr“ ganz sichtbar').toBeLessThanOrEqual(hoehe - r.bottom + 0.5);
      await fuss('Übersicht', '#seite p, #seite button');
      await reiter(page, 'Entnahme');
      await pruefe('Entnahme');
      await reiter(page, 'Mehr');
      await pruefe('Mehr');
      const zuBreit = await page.evaluate(() =>
        [...document.querySelectorAll('.seg button')]
          .filter(e => e.scrollWidth > e.clientWidth + 1)
          .map(e => e.textContent),
      );
      expect(zuBreit, 'Beschriftung ragt über ihren Knopf').toEqual([]);
      await reiter(page, 'Übersicht');
      await page.locator('#seite .i').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await pruefe('Blatt');
      await fuss('Blatt', '[role=dialog] > *');
      await page.keyboard.press('Escape');
      await page.evaluate(() => dispatchEvent(new Event('offline')));
      await expect(page.getByText(/Du bist offline/)).toBeVisible();
      await pruefe('Meldung');
    });
