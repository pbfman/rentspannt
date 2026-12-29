// Erzeugt alle Bilder für den Play Store nach play-store/: Symbol (512), Titelgrafik (1024 × 500) und Bildschirmfotos (1080 × 2160).
// Vorher bauen (npm run build). Aufruf: node tools/store-bilder.mjs
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const ZIEL = 'play-store';
const PORT = 4186;
const U = `http://localhost:${PORT}/`;
const warte = ms => new Promise(ok => setTimeout(ok, ms));
mkdirSync(ZIEL, { recursive: true });
const schrift = (n, d) =>
  `@font-face{font-family:${n};font-weight:600;src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${d}/files/${d}-latin-600-normal.woff2`).toString('base64')})}`;
const stil = `${schrift('Outfit', 'outfit')}*{box-sizing:border-box;margin:0}body{font-family:Outfit;-webkit-font-smoothing:antialiased}`;
const TYP = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
};
const liefere = (ordner, port) =>
  createServer((q, a) => {
    const f = join(ordner, new URL(q.url, U).pathname.replace(/\/$/, '/index.html'));
    try {
      const x = readFileSync(f);
      a.setHeader('Content-Type', TYP[extname(f)] ?? 'application/octet-stream').end(x);
    } catch {
      a.writeHead(404).end();
    }
  }).listen(port, '127.0.0.1');
const server = liefere('dist', PORT);
// Den Bereich „Schutz auf diesem Gerät“ gibt es nur in der Android-Fassung
const androidDist = mkdtempSync(join(tmpdir(), 'rentspannt-'));
execFileSync('node', ['node_modules/.bin/vite', 'build', '--outDir', androidDist, '--emptyOutDir'], {
  stdio: 'ignore',
  env: { ...process.env, VITE_PLATTFORM: 'android' },
});
const server2 = liefere(androidDist, PORT + 1);
await warte(300);
const b = await chromium.launch();
const bild = async (html, w, h, name) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await p.setContent(`<style>${stil}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  writeFileSync(`${ZIEL}/${name}.png`, await p.screenshot());
  await p.context().close();
  console.log(name);
};

try {
  // Symbol: volle Fläche, die runden Ecken macht Google
  const zeichen = readFileSync('public/icon.svg', 'utf8').replace('rx="15"', 'rx="0"');
  // Google verlangt 32 Bit mit Transparenzkanal, den schreibt nur die Zeichenfläche
  {
    const p = await b.newPage();
    const d = await p.evaluate(
      async x => {
        const i = new Image();
        i.src = `data:image/svg+xml;base64,${x}`;
        await i.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        c.getContext('2d').drawImage(i, 0, 0, 512, 512);
        return c.toDataURL('image/png');
      },
      Buffer.from(zeichen.replace('<svg ', '<svg width="512" height="512" ')).toString('base64'),
    );
    writeFileSync(`${ZIEL}/symbol.png`, Buffer.from(d.split(',')[1], 'base64'));
    await p.close();
    console.log('symbol');
  }
  // Titelgrafik: die Landschaft der Website
  await bild(
    `<svg width="1024" height="500" viewBox="0 0 1024 500" style="position:absolute"><defs><linearGradient id="h" x2="0" y2="1"><stop offset="0" stop-color="#6bbdec"/><stop offset=".6" stop-color="#a9daf4"/><stop offset="1" stop-color="#f3f1df"/></linearGradient></defs><rect width="1024" height="500" fill="url(#h)"/><circle cx="800" cy="215" r="120" fill="#ffc24d"/>
    <path fill="#dcb04a" d="M0 440C260 440 330 240 600 240H1024V500H0z"/><path fill="#2b7fb3" d="M0 470C280 470 350 340 620 340H1024V500H0z"/><path fill="#10223a" d="M0 492C300 492 370 410 640 410H1024V500H0z"/></svg>
    <div style="position:absolute;left:72px;top:92px;color:#10223a"><div style="font-size:92px;line-height:1">Rentspannt</div><div style="font-size:38px;margin-top:16px">Was habe ich im Alter?</div></div>`,
    1024,
    500,
    'titelgrafik',
  );

  const HOCH = 742;
  const seite = async (farbe, tun, port = PORT) => {
    const c = await b.newContext({
      viewport: { width: 390, height: HOCH },
      deviceScaleFactor: 2.3,
      colorScheme: farbe,
      locale: 'de-DE',
    });
    const p = await c.newPage();
    p.setDefaultTimeout(20_000);
    if (port !== PORT) await p.addInitScript(() => localStorage.setItem('rentspannt-sperre', 'aus'));
    await p.goto(U.replace(PORT, port));
    await p.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).click();
    await p
      .getByText(/von 100 Verläufen/)
      .first()
      .waitFor();
    const tab = n => p.locator('#tabs').getByRole('button', { name: n, exact: true }).click();
    const oben = async t => {
      await p.evaluate(x => {
        const m = document.querySelector('#seite');
        const e = [...m.querySelectorAll('h2,h3,.auf b')].find(q => q.textContent.trim().startsWith(x));
        m.scrollTop += e.getBoundingClientRect().top - m.getBoundingClientRect().top - 16;
      }, t);
    };
    await tun(p, tab, oben);
    await p.mouse.move(1, 1);
    await p.waitForTimeout(700);
    const png = await p.screenshot();
    await c.close();
    return png.toString('base64');
  };
  const tafel = (
    titel,
    foto,
    dunkel,
  ) => `<div style="width:1080px;height:2160px;overflow:hidden;background:linear-gradient(${dunkel ? '#08131f,#123049 55%,#24506e' : '#6bbdec,#a9daf4 55%,#f3f1df'});color:${dunkel ? '#e9f2fa' : '#10223a'};display:grid;grid-template-rows:380px 1fr;justify-items:center">
    <div style="align-self:center;text-align:center;font-size:84px;line-height:1.08;padding:30px 60px 0;text-wrap:balance">${titel}</div>
    <img src="data:image/png;base64,${foto}" style="width:900px;border-radius:64px;border:14px solid ${dunkel ? '#33475d' : '#0a1624'};box-shadow:0 30px 90px rgb(16 34 58/.35)"></div>`;
  const TAFELN = [
    ['Netto im Alter, in heutiger Kaufkraft', 'light', async () => {}],
    [
      'Auch wenn die Börse schwankt',
      'dark',
      async (p, tab, oben) => {
        await oben('Wenn die Börse');
      },
    ],
    [
      'Früher in Rente? Mehr sparen? Probier es aus',
      'light',
      async p => {
        await p.getByRole('button', { name: /Altersvorsorgedepot mit 150 €/ }).click();
        await p
          .getByText(/reicht in \d+ von 100/)
          .first()
          .waitFor();
        await p.waitForTimeout(6500);
      },
    ],
    [
      'Was deine Betriebsvorsorge wirklich bringt'.replace('Betriebsvorsorge', 'betriebliche Altersvorsorge'),
      'light',
      async (p, tab, oben) => {
        await tab('Aktuell');
        await p.locator('button.po', { hasText: 'Betriebliche' }).click();
        await p
          .locator('tr', { hasText: 'Im Monat, vor Abzügen' })
          .locator('td')
          .nth(2)
          .filter({ hasNotText: '…' })
          .waitFor();
        await oben('Einzahlung im Monat');
      },
    ],
    [
      'Wie lange reicht das Depot?',
      'dark',
      async (p, tab, oben) => {
        await tab('Entnahme');
        await p.getByText(/Volle Rate bis/).waitFor();
        await oben('Das kommt heraus');
      },
    ],
    [
      'Jede Zahl zum Nachrechnen',
      'light',
      async (p, tab, oben) => {
        await tab('Aktuell');
        await p.locator('button.po', { hasText: 'Gesetzliche' }).click();
        await p.getByRole('button', { name: /^So gerechnet/ }).click();
        await p.locator('.zr summary', { hasText: 'Krankenkasse' }).click();
        await oben('So gerechnet');
      },
    ],
    [
      'Gesperrt, verschlüsselt, nur auf deinem Handy',
      'dark',
      async (p, tab, oben) => {
        await tab('Mehr');
        await p.getByLabel('App-Sperre').selectOption('0');
        await oben('Schutz auf diesem Gerät');
      },
      PORT + 1,
    ],
  ];
  for (const [i, [titel, farbe, tun, port]] of TAFELN.entries())
    await bild(tafel(titel, await seite(farbe, tun, port), farbe === 'dark'), 1080, 2160, `bild-${i + 1}`);
} finally {
  await b.close();
  server.close();
  server2.close();
}
