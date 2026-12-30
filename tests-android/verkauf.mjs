// Bedient die Verkaufsfassung im Emulator wie ein Mensch: nur über das, was auf dem Bildschirm steht.
// Sie ist verkleinert und nicht zum Untersuchen freigegeben, deshalb geht hier kein Zugriff über Playwright (siehe geraet.mjs).
//   node tests-android/verkauf.mjs pfad/zur/app-release.apk
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const APK = process.argv[2];
const PAKET = 'rentspannt.pbfman.de';
const bilder = 'test-results/android';
mkdirSync(bilder, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'ignore'] });
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const schirm = () => {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
    return adb('shell', 'cat', '/sdcard/ui.xml');
  } catch {
    return '';
  }
};
const starte = () => adb('shell', 'am', 'start', '-W', '-n', `${PAKET}/.MainActivity`);
let letzter = '';
let rot = 0;
const ok = (was, gut, mehr = '') => {
  console.log(`${gut ? '✓' : '✗'} Verkaufsfassung: ${was}${mehr ? ` (${mehr})` : ''}`);
  if (!gut) {
    rot++;
    writeFileSync(`${bilder}/verkauf-${rot}.xml`, letzter);
  }
};
const wartenAuf = async (text, ms = 60_000) => {
  for (const ende = Date.now() + ms; Date.now() < ende; await warte(1000)) {
    letzter = schirm();
    if (text.test(letzter)) return true;
  }
  return false;
};
const tippe = async text => {
  letzter = schirm();
  const m = new RegExp(
    `(?:text|content-desc)="[^"]*${text}[^"]*"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`,
  ).exec(letzter);
  if (!m) return false;
  const [x1, y1, x2, y2] = m.slice(1).map(Number);
  adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1));
  return true;
};

const web = Number(/Current WebView package.*?, (\d+)\./.exec(adb('shell', 'dumpsys', 'webviewupdate'))?.[1] ?? 0);
if (web && web < 111) {
  console.log(`WebView ${web} ist zu alt für die App, das prüft geraet.mjs.`);
  process.exit();
}
try {
  adb('uninstall', PAKET);
} catch {
  /* war nicht installiert */
}
adb('install', '-r', APK);
adb('logcat', '-c');
ok('ist nicht zum Untersuchen freigegeben', !/DEBUGGABLE/.test(adb('shell', 'dumpsys', 'package', PAKET)));
starte();
ok('startet', await wartenAuf(/Mit Beispieldaten ansehen/));
// Der Betrag hängt vom heutigen Datum ab, deshalb merkt sich der Test den ersten, der erscheint
const betrag = /\d\.\d{3} €/;
ok(
  'Beispiel lässt sich öffnen',
  (await tippe('Mit Beispieldaten ansehen')) && (await wartenAuf(/Woher das Geld kommt/)),
);
const vorher = betrag.exec(letzter)?.[0] ?? 'kein Betrag';
ok('rechnet', betrag.test(vorher), vorher);
await warte(2500);
adb('shell', 'am', 'force-stop', PAKET);
await warte(1000);
starte();
ok(
  'Zahlen liegen nach dem Neustart noch im verschlüsselten Speicher',
  (await wartenAuf(/Woher das Geld kommt/)) && letzter.includes(vorher) && !/Mit Beispieldaten ansehen/.test(letzter),
);
// Testfassungen schreiben jeden Aufruf mit, auch den Schlüssel der Datenbank. In der Verkaufsfassung darf davon nichts auftauchen.
const protokoll = adb('logcat', '-d');
ok(
  'schreibt weder Schlüssel noch Angaben ins Systemprotokoll',
  protokoll.includes(PAKET) && !/passphrase|setEncryptionSecret|sparrate|geburtsdatum/.test(protokoll),
);
const absturz = adb('logcat', '-d', '-b', 'crash');
ok('kein Absturz', !absturz.includes(PAKET), absturz.slice(0, 400));
adb('uninstall', PAKET);
process.exit(rot ? 1 : 0);
