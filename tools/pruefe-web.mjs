// Prüft einen fertigen Ordner der Webversion: Gibt es jede Datei, auf die sich Startseite und Service Worker verlassen?
// Fehlt eine, richtet der Browser den Betrieb ohne Netz gar nicht erst ein. Aufruf: node tools/pruefe-web.mjs ORDNER
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ordner = process.argv[2] ?? 'dist';
const lies = f => readFileSync(join(ordner, f), 'utf8');
const fehler = [];
const vorrat = JSON.parse(/DATEIEN = (\[.*?\]);/.exec(lies('sw.js'))[1]).map(
  f => f.replace(/^\.\//, '') || 'index.html',
);
const seite = [...lies('index.html').matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map(x => x[1]);
for (const f of new Set([...vorrat, ...seite])) if (!existsSync(join(ordner, f))) fehler.push(`fehlt: ${f}`);
for (const f of [...seite, ...readdirSync(join(ordner, 'assets')).map(x => `assets/${x}`)])
  if (!vorrat.includes(f)) fehler.push(`nicht im Vorrat für den Betrieb ohne Netz: ${f}`);
if (!seite.length) fehler.push('Die Startseite lädt kein Programm.');
if (fehler.length) {
  console.error([...new Set(fehler)].join('\n'));
  process.exit(1);
}
console.log(`Webversion vollständig: ${vorrat.length} Dateien für den Betrieb ohne Netz.`);
