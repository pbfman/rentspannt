// Bedient die echte App in einem Android-Emulator (oder am angeschlossenen Handy mit USB-Debugging):
//   node tests-android/geraet.mjs pfad/zur/app-debug.apk
// Prüft Start, Abstand zu Statusleiste und Kamera, verschlüsselten Speicher, Neustart, Zurück-Taste und App-Sperre mit PIN.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { _android } from 'playwright-core';

const APK = process.argv[2];
const PAKET = 'rentspannt.pbfman.de';
const PIN = '1234';
const bilder = 'test-results/android';
mkdirSync(bilder, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7 });
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const foto = n =>
  writeFileSync(`${bilder}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));
const oberflaeche = () => {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
    return adb('shell', 'cat', '/sdcard/ui.xml');
  } catch {
    return '';
  }
};
let nr = 0;
const ok = (was, bedingung, mehr = '') => {
  console.log(`${bedingung ? '✓' : '✗'} ${was}${mehr ? ` (${mehr})` : ''}`);
  if (!bedingung) {
    foto(`fehler-${++nr}`);
    process.exitCode = 1;
  }
};
const bis = async (f, ms) => {
  for (const ende = Date.now() + ms; Date.now() < ende; await warte(100)) if (await f()) return true;
  return false;
};
const starte = () => adb('shell', 'am', 'start', '-W', '-n', `${PAKET}/.MainActivity`);
const stoppe = () => adb('shell', 'am', 'force-stop', PAKET);

const [geraet] = await _android.devices();
if (!geraet) throw new Error('Kein Android-Gerät gefunden (adb devices).');
geraet.setDefaultTimeout(60_000);
// Nach einem Neustart kennt Playwright kurz noch das Fenster des beendeten Prozesses. Deshalb zählt nur das des laufenden.
const prozess = () => {
  try {
    return Number(adb('shell', 'pidof', PAKET).trim().split(' ')[0]);
  } catch {
    return 0;
  }
};
const seite = async () => {
  for (const ende = Date.now() + 60_000; Date.now() < ende; await warte(250)) {
    const pid = prozess();
    const w = pid && geraet.webViews().find(x => x.pkg() === PAKET && x.pid() === pid);
    if (w) return w.page();
  }
  throw new Error(`Kein Fenster der App. Abstürze: ${adb('logcat', '-d', '-b', 'crash').slice(0, 1500) || 'keine'}`);
};

try {
  adb('uninstall', PAKET);
} catch {
  /* war nicht installiert */
}
adb('install', '-r', APK);
adb('logcat', '-c');
// Ein Handy mit Kamera in der Statusleiste, wie es fast alle haben
try {
  adb('shell', 'cmd', 'overlay', 'enable', '--user', '0', 'com.android.internal.display.cutout.emulation.tall');
  await warte(3000);
} catch (e) {
  console.log(`  Keine Aussparung für die Kamera: ${String(e.message).split('\n')[0]}`);
}

// 1 Erster Start
starte();
const web = Number(/Current WebView package.*?, (\d+)\./.exec(adb('shell', 'dumpsys', 'webviewupdate'))?.[1] ?? 0);
console.log(`WebView ${web}`);
if (web && web < 111) {
  // Zu alt für die App: Statt einer leeren Seite erscheint die Bitte um ein Update
  const alt = await seite();
  await warte(3000);
  ok(
    'alte WebView: Hinweis statt leerer Seite',
    (await alt.locator('body').textContent()).includes('Bitte aktualisiere dein Gerät'),
  );
  foto('alte-webview');
  await geraet.close();
  process.exit();
}
let p = await seite();
const fehler = [];
const horche = q => q.on('pageerror', e => fehler.push(e.message));
horche(p);

// Nichts darf unter Statusleiste, Kamera oder Navigationsleiste liegen. Gemessen wird in Bildschirmpunkten, wie Android es meldet:
// Neuere WebViews (ab 140) überlassen den Abstand der Seite, bei älteren rückt Android das ganze Fenster ein.
const leisten = () => {
  const l = { oben: 0, unten: Infinity, links: 0, rechts: Infinity };
  const [b, h] = /cur=(\d+)x(\d+)/
    .exec(adb('shell', 'dumpsys', 'window', 'displays'))
    .slice(1)
    .map(Number);
  const quellen =
    /type=(statusBars|navigationBars|displayCutout) frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] visible=true/g;
  for (const [, , ...z] of adb('shell', 'dumpsys', 'window').matchAll(quellen)) {
    const [x1, y1, x2, y2] = z.map(Number);
    if (x2 - x1 >= b && y1 <= 0 && y2 < h / 2) l.oben = Math.max(l.oben, y2);
    else if (x2 - x1 >= b && y2 >= h && y1 > h / 2) l.unten = Math.min(l.unten, y1);
    else if (y2 - y1 >= h && x1 <= 0 && x2 < b / 2) l.links = Math.max(l.links, x2);
    else if (y2 - y1 >= h && x2 >= b && x1 > b / 2) l.rechts = Math.min(l.rechts, x1);
  }
  return l;
};
const stelle = text => {
  const m = new RegExp(`(?:text|content-desc)="${text}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`).exec(
    oberflaeche(),
  );
  return m?.slice(1).map(Number);
};
const frei = async (wo, ...texte) => {
  let l;
  let lagen = [];
  const passt = () => {
    l = leisten();
    lagen = texte.map(stelle);
    // Ein CSS-Pixel sind hier fast drei Bildschirmpunkte, so viel darf das Runden ausmachen
    l = { oben: l.oben - 3, unten: l.unten + 3, links: l.links - 3, rechts: l.rechts + 3 };
    return (
      l.oben > 0 &&
      lagen.every(r => r && r[0] >= l.links && r[1] >= l.oben && r[2] <= l.rechts && r[3] <= l.unten && r[3] > r[1])
    );
  };
  const gut = await bis(passt, 15_000);
  const zeige = texte.map((x, i) => `${x} ${lagen[i] ?? 'fehlt'}`).join(', ');
  ok(`${wo}: frei von Statusleiste, Kamera und Navigation`, gut, `${zeige}; Leisten ${Object.values(l)}`);
};
// Bildschirmfotos dieser Stellen, dafür kurz ohne den Schutz davor
const schutz = an => p.evaluate(x => window.Capacitor.Plugins.PrivacyScreen[x ? 'enable' : 'disable'](), an);
const blicke = async n => {
  await schutz(false);
  await warte(800);
  foto(n);
  await schutz(true);
};
// Farbe des Bildschirms ganz oben links, neben der Uhr: unkomprimiertes Bildschirmfoto, vier Zahlen am Anfang, dann RGBA
const eckfarbe = () => {
  const roh = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 5e7 });
  const b = roh.readUInt32LE(0);
  const anfang = roh.length - b * roh.readUInt32LE(4) * 4;
  const stelleImBild = anfang + (40 * b + 20) * 4;
  return [...roh.subarray(stelleImBild, stelleImBild + 3)];
};
await p.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).waitFor();
await frei('Startseite', 'Rentspannt', 'Nutzungsbedingungen');
await blicke('leiste-start');
await p.getByRole('button', { name: 'Mit Beispieldaten ansehen' }).click();
await p.getByText('Woher das Geld kommt').waitFor();
const betrag = async q => (await q.locator('.big').first().textContent()).replace(/\D/g, '');
const vorher = await betrag(p);
ok('App startet und rechnet', Number(vorher) > 1000, `${vorher} €`);
const t = Date.now();
await p
  .getByText(/von 100 Verläufen/)
  .first()
  .waitFor();
ok('500 Verläufe rechnen im Hintergrund', true, `${Date.now() - t} ms`);

await frei('Übersicht', 'Übersicht', 'Mehr');
await blicke('leiste-uebersicht');
await p.locator('#tabs').getByRole('button', { name: 'Mehr' }).click();
await p.getByRole('button', { name: 'Datenschutz', exact: true }).click();
await p.getByRole('dialog').waitFor();
await frei('Blatt', 'Datenschutz');
await blicke('leiste-blatt');
await p.keyboard.press('Escape');
await p.locator('#tabs').getByRole('button', { name: 'Übersicht' }).click();
adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0');
adb('shell', 'settings', 'put', 'system', 'user_rotation', '1');
await warte(3000);
await frei('Querformat', 'Übersicht', 'Mehr');
await blicke('leiste-quer');
adb('shell', 'settings', 'put', 'system', 'user_rotation', '0');
await warte(3000);

// 2 Ändern, beenden, neu starten
await p.locator('#tabs').getByRole('button', { name: 'Aktuell' }).click();
await p.locator('.po').filter({ hasText: 'Depot' }).first().click();
const feld = p.getByLabel('Sparrate im Monat', { exact: true });
await feld.fill('777');
await feld.press('Enter');
// Ist die Tastatur noch offen, schließt „Zurück“ zuerst sie (so macht es Android überall). Deshalb erst abwarten, dann einmal drücken.
const tastatur = () => /mInputShown=true/.test(adb('shell', 'dumpsys', 'input_method'));
await warte(1500);
const warOffen = tastatur();
ok(
  'Tastatur schließt sich nach der Eingabe',
  await bis(() => !tastatur(), 10_000),
  warOffen ? 'war nach 1,5 s noch offen' : 'sofort',
);
await warte(500);
const kopf = () => p.locator('#kopf h1').textContent();
// Welches Fenster bekommt den Tastendruck?
const fokus = () => /FocusedWindows:\s*([^\n]*)/.exec(adb('shell', 'dumpsys', 'input'))?.[1] ?? 'unbekannt';
const davor = await kopf();
const fokusDavor = fokus();
const t0 = Date.now();
adb('shell', 'input', 'keyevent', 'BACK');
const zurueck = await bis(async () => (await kopf()) === 'Aktuell', 8000);
ok('Zurück-Taste schließt die Unterseite', zurueck, `${davor} → ${await kopf()}, ${Date.now() - t0} ms`);
if (!zurueck) {
  console.log(`  Fokus vorher ${fokusDavor}, jetzt ${fokus()}, Tastatur ${tastatur() ? 'offen' : 'zu'}`);
  const wichtig = /ANR in|not responding|ActivityTaskManager|ImeTracker|BackNav/;
  const zeilen = adb('logcat', '-d', '-t', '4000').split('\n');
  console.log(
    zeilen
      .filter(z => wichtig.test(z))
      .slice(-60)
      .join('\n'),
  );
  await p.evaluate(() => document.querySelector('.bk')?.click());
}
// Unter Last: 25-mal öffnen, Wert ändern und fast sofort „Zurück“, während die App noch rechnet
const dauer = [];
let haengt = 0;
for (let i = 0; i < 25; i++) {
  await p.locator('.po').filter({ hasText: 'Depot' }).first().click();
  await p.getByRole('button', { name: 'Sparrate im Monat mehr' }).click();
  await warte((i * 37) % 300);
  const t1 = Date.now();
  adb('shell', 'input', 'keyevent', 'BACK');
  if (await bis(async () => (await kopf()) === 'Aktuell', 10_000)) dauer.push(Date.now() - t1);
  else {
    haengt++;
    await p.evaluate(() => document.querySelector('.bk')?.click());
    await warte(500);
  }
}
ok('Zurück-Taste unter Last, 25-mal', haengt === 0, `${haengt} hängen, längste Dauer ${Math.max(...dauer)} ms`);
await p.locator('.po').filter({ hasText: 'Depot' }).first().click();
{
  const f = p.getByLabel('Sparrate im Monat', { exact: true });
  await f.fill('777');
  await f.press('Enter');
}
await warte(1500);
stoppe();
await warte(1000);
starte();
p = await seite();
horche(p);
await p.getByText('Woher das Geld kommt').waitFor();
await p.locator('#tabs').getByRole('button', { name: 'Aktuell' }).click();
ok(
  'Eingaben überstehen den Neustart',
  (await p.locator('.po').filter({ hasText: 'Depot' }).first().textContent()).includes('777 €'),
);

// Eigene Ansicht: App dunkel auf hellem Gerät. Uhr und Symbole der Statusleiste müssen dabei hell werden.
const dunkleSymbole = () => {
  const w =
    adb('shell', 'dumpsys', 'window', 'windows')
      .split(/\n(?=\s*Window #)/)
      .find(x => x.includes(`${PAKET}/`) && /mAttrs=/.test(x)) ?? '';
  return /apr=[A-Z_ ]*LIGHT_STATUS_BARS/.test(w);
};
const waehle = async n => {
  await p.locator('#tabs').getByRole('button', { name: 'Mehr' }).click();
  await p.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: n, exact: true }).click();
  await warte(1200);
};
const hintergrund = () => p.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
await waehle('Hell');
const hell = [await hintergrund(), dunkleSymbole()];
await waehle('Dunkel');
const dunkel = [await hintergrund(), dunkleSymbole()];
// Die Farbe unter der Uhr muss zur App gehören, nicht zum Gerät
await schutz(false);
await warte(800);
const ecke = eckfarbe();
foto('leiste-dunkel');
await schutz(true);
ok('dunkle App auf hellem Gerät: Uhr steht auf dunklem Grund', Math.max(...ecke) < 90, `Farbe ${ecke}`);
ok(
  'Ansicht umstellen, Statusleiste zieht mit',
  hell.join() === 'light,true' && dunkel.join() === 'dark,false',
  `hell ${hell}, dunkel ${dunkel}`,
);
let gehalten = 0;
for (let i = 0; i < 5; i++) {
  stoppe();
  await warte(200 + i * 300);
  starte();
  const pid = prozess();
  // Reißt nur die Verbindung zum Fenster ab, wird neu verbunden. Stirbt dabei die App, ändert sich ihr Prozess, und das ist ein Fehler.
  for (let versuch = 1; ; versuch++) {
    try {
      p = await seite();
      horche(p);
      await p.getByText('Woher das Geld kommt').waitFor();
      await warte(1500);
      await hintergrund();
      break;
    } catch (e) {
      console.log(
        `  Neustart ${i + 1}, Verbindung ${versuch} verloren: ${String(e.message).split('\n')[0]}; Prozess beim Start ${pid}, jetzt ${prozess()}`,
      );
      console.log(
        adb('logcat', '-d', '-t', '4000')
          .split('\n')
          .filter(z => /rentspannt|chromium|cr_|WebView|devtools|lowmemory|am_proc|libc|DEBUG/i.test(z))
          .slice(-40)
          .map(z => `    ${z.slice(0, 220)}`)
          .join('\n'),
      );
      if (versuch === 4) throw e;
      await warte(1000);
    }
  }
  if ((await hintergrund()) === 'dark' && !dunkleSymbole() && prozess() === pid) gehalten++;
  else
    console.log(
      `  Neustart ${i + 1}: ${await hintergrund()}, dunkle Symbole ${dunkleSymbole()}, Prozess ${pid} → ${prozess()}`,
    );
}
ok(
  'Ansicht übersteht den Neustart, 5-mal, und die App stirbt dabei nie',
  gehalten === 5 && !adb('logcat', '-d', '-b', 'crash').includes(PAKET),
  `${gehalten} von 5`,
);
await waehle('Automatisch');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const fassung = await p.getByText(/^Android-App/).textContent();
ok('Version mit Baunummer unter „Mehr“', new RegExp(`^Android-App ${version} \\(\\d+\\)$`).test(fassung), fassung);

// 3 Datenbank ist wirklich verschlüsselt
const liste = adb('shell', 'run-as', PAKET, 'ls', 'databases')
  .split(/\s+/)
  .filter(f => f.endsWith('.db'));
const db = liste.length
  ? execFileSync('adb', ['exec-out', 'run-as', PAKET, 'cat', `databases/${liste[0]}`], { maxBuffer: 5e7 })
  : Buffer.alloc(0);
ok('Datenbank vorhanden', db.length > 0, liste.join());
ok(
  'Datenbank ist verschlüsselt',
  db.length > 0 &&
    !db.subarray(0, 16).toString('latin1').startsWith('SQLite format 3') &&
    !db.includes('sparrate') &&
    !db.includes('geburtsdatum'),
);

// 4 Ausgeblendet in Bildschirmfotos
const bild = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 });
writeFileSync(`${bilder}/geschuetzt.png`, bild);
ok(
  'Fenster ist gegen Bildschirmfotos geschützt',
  /FLAG_SECURE|SECURE/.test(
    adb('shell', 'dumpsys', 'window', 'windows').split(PAKET).slice(1).join(PAKET).slice(0, 6000),
  ),
);

// 5 App-Sperre mit Geräte-PIN. Die Abfrage gehört Android und liegt über der App. Eine Taste zählt erst, wenn sie offen ist: Vorher
// ginge „Zurück“ an die App und schöbe sie in den Hintergrund.
const abfrageOffen = () => bis(() => !fokus().includes(PAKET), 20_000);
// Das erste „Zurück“ schließt manchmal nur die Tastatur
const brichAb = async () => {
  let zu = false;
  for (let i = 0; i < 3 && !zu; i++) {
    adb('shell', 'input', 'keyevent', 'BACK');
    zu = await bis(() => fokus().includes(PAKET), 7000);
  }
  await warte(1000);
  return zu;
};
adb('shell', 'locksettings', 'set-pin', PIN);
try {
  stoppe();
  await warte(1000);
  starte();
  await warte(5000);
  p = await seite();
  horche(p);
  ok(
    'mit Geräte-PIN startet die App gesperrt',
    (await p.getByRole('heading', { name: 'Gesperrt' }).isVisible()) &&
      !(await p.getByText('Woher das Geld kommt').isVisible()),
  );
  ok('Android fragt nach der PIN', await abfrageOffen(), fokus());
  ok('PIN-Abfrage lässt sich abbrechen', await brichAb());
  await frei('Sperrbildschirm', 'Gesperrt', 'Entsperren');
  await blicke('leiste-sperre');
  await p.getByRole('button', { name: 'Entsperren' }).click();
  await abfrageOffen();
  await warte(1000);
  writeFileSync(`${bilder}/pin-abfrage.xml`, oberflaeche());
  adb('shell', 'input', 'text', PIN);
  adb('shell', 'input', 'keyevent', 'ENTER');
  await warte(4000);
  ok('richtige PIN entsperrt', await p.getByText('Woher das Geld kommt').isVisible());
  await warte(2000);
  ok('bleibt danach offen', !(await p.getByRole('heading', { name: 'Gesperrt' }).isVisible()));
  adb('shell', 'input', 'keyevent', 'HOME');
  await warte(2500);
  starte();
  await warte(4000);
  ok('sperrt nach dem Wechsel in den Hintergrund', await p.getByRole('heading', { name: 'Gesperrt' }).isVisible());
  await abfrageOffen();
  await brichAb();
  ok('abgebrochene PIN lässt die App gesperrt', await p.getByRole('heading', { name: 'Gesperrt' }).isVisible());
  await p.getByRole('button', { name: 'Entsperren' }).click();
  await abfrageOffen();
  await warte(1000);
  adb('shell', 'input', 'text', PIN);
  adb('shell', 'input', 'keyevent', 'ENTER');
  await warte(4000);
  ok('Knopf „Entsperren“ fragt erneut', !(await p.getByRole('heading', { name: 'Gesperrt' }).isVisible()));

  // 6 Sicherung teilen
  await p.locator('#tabs').getByRole('button', { name: 'Mehr' }).click();
  await p.getByRole('button', { name: 'Als Datei sichern' }).click();
  await warte(5000);
  const datei = adb('shell', 'run-as', PAKET, 'sh', '-c', "'cat cache/teilen/*.json'");
  ok('Sicherung liegt vollständig zum Teilen bereit', datei.includes('"app": "rentspannt"') && datei.includes('777'));
  ok(
    'Android bietet das Teilen an',
    /chooser|resolver|ChooserActivity/i.test(adb('shell', 'dumpsys', 'activity', 'activities')),
  );
} finally {
  adb('shell', 'locksettings', 'clear', '--old', PIN);
}

ok('keine Fehler in der Seite', fehler.length === 0, fehler.join('; '));
const absturz = adb('logcat', '-d', '-b', 'crash');
ok('kein Absturz', !absturz.includes(PAKET), absturz.slice(0, 300));
await geraet.close();
