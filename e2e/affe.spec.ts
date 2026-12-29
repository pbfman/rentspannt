import type { ElementHandle } from '@playwright/test';
import { beispiel, test } from './hilfen';

// Klickt und tippt zufällig, aber wiederholbar. Jeder Seitenfehler lässt den Test scheitern (siehe hilfen.ts).
for (const start of [1, 2, 3, 4, 5, 6, 105, 112])
  test(`Affentest ${start}: 150 zufällige Aktionen ohne Fehler`, async ({ page }) => {
    test.setTimeout(120_000);
    let s = start * 7919;
    const z = () => (s = (s * 48271) % 2147483647) / 2147483647;
    await beispiel(page);
    const spur: string[] = [];
    for (let i = 0; i < 150; i++) {
      const wo = (await page.getByRole('dialog').count()) ? '[role=dialog]' : '#app';
      const liste = await page
        .locator(`${wo} button:visible:enabled, ${wo} input:visible:not([type=file]), ${wo} select:visible`)
        .elementHandles();
      if (!liste.length) {
        spur.push('leer');
        break;
      }
      // Genau dieses Element. Verschwindet es inzwischen (Meldungen gehen von selbst weg), geht es mit dem nächsten weiter.
      const el = liste[Math.floor(z() * liste.length)]! as ElementHandle<HTMLElement>;
      const weg = async (e: Error) => {
        if (await el.evaluate(x => x.isConnected)) throw e;
      };
      const art = await el.evaluate(
        e =>
          `${e.tagName} ${(e as HTMLInputElement).type} ${e.getAttribute('aria-label') ?? e.textContent?.slice(0, 40)}`,
      );
      if (/Endgültig löschen|Als Datei|CSV|suchen/.test(art)) continue;
      spur.push(art);
      if (art.startsWith('SELECT')) {
        const o = await el.evaluate(x => [...(x as HTMLSelectElement).options].map(e => e.value));
        await el.selectOption(o[Math.floor(z() * o.length)]!, { timeout: 5000 }).catch(weg);
      } else if (/^INPUT (text|date|password)/.test(art)) {
        await el
          .fill(
            art.includes('date')
              ? ['1960-02-29', '2008-12-31', '1935-01-01'][Math.floor(z() * 3)]!
              : ['0', '99999999', '-5', '1,5', 'abc', '', '67'][Math.floor(z() * 7)]!,
            { timeout: 5000 },
          )
          .then(() => el.press('Enter', { timeout: 5000 }))
          .catch(weg);
      } else await el.click({ timeout: 3000 }).catch(() => undefined);
      const boden = await page
        .locator('#root')
        .evaluate(e => e.childElementCount, undefined, { timeout: 8000 })
        .catch(() => {
          throw new Error(`Seite hängt nach: ${spur.slice(-10).join(' → ')}`);
        });
      if (!boden) throw new Error(`Seite leer nach: ${spur.slice(-6).join(' → ')}`);
      const text = await page.locator('#root').innerText();
      if (text.includes('Hier ist etwas schiefgegangen'))
        throw new Error('Fangnetz nach: ' + spur.slice(-8).join(' → '));
      if (/NaN|Infinity|undefined|∞/.test(text))
        throw new Error(
          `Unsinn auf der Seite nach: ${spur.slice(-6).join(' → ')}: ${/.{0,40}(NaN|Infinity|undefined|∞).{0,20}/.exec(text)?.[0]}`,
        );
    }
  });
