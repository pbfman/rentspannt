// Prüft nach dem Veröffentlichen, ob die Seite wirklich in der neuen Fassung ausgeliefert wird: node tools/pruefe-live.mjs ORDNER ADRESSE
// Bewusst sparsam: jede Datei höchstens einmal und nacheinander. Viele Abrufe auf einmal hält der Server für einen Angriff und sperrt den Absender.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [ordner, adresse] = process.argv.slice(2);
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const hier = f => readFileSync(join(ordner, f));
const hole = async f => {
  const a = await fetch(new URL(f, adresse), { cache: 'no-store' });
  return { ok: a.ok, typ: a.headers.get('content-type') ?? '', inhalt: Buffer.from(await a.arrayBuffer()) };
};
const gleich = async f => {
  try {
    const a = await hole(f);
    return a.ok && a.inhalt.equals(hier(f));
  } catch {
    return false;
  }
};

let da = false;
for (let i = 0; i < 24 && !da; i++) {
  da = await gleich('sw.js');
  if (!da) await warte(10_000);
}
if (!da) {
  console.error('Nach vier Minuten liegt noch nicht die neue Fassung auf dem Server.');
  process.exit(1);
}
const fehler = [];
const dateien = JSON.parse(/DATEIEN = (\[.*?\]);/.exec(hier('sw.js').toString())[1])
  .map(f => f.replace(/^\.\//, ''))
  .filter(f => f && !f.endsWith('.woff2'));
for (const f of dateien) {
  if (!(await gleich(f))) fehler.push(f);
  await warte(300);
}
const geheim = await hole('.htaccess');
if (geheim.ok) fehler.push('.htaccess ist öffentlich lesbar');
if (fehler.length) {
  console.error(`Stimmt nicht mit dem Bau überein: ${fehler.join(', ')}`);
  process.exit(1);
}
console.log(`Live und vollständig: ${dateien.length} Dateien geprüft.`);
