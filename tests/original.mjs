// Prüft, dass das Original unverändert ist, und lässt seine 263 Prüfungen laufen (Paket 1).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const kern = fileURLToPath(new URL('../kern/vorsorgeplan/', import.meta.url));
const soll = new Map(
  readFileSync(join(kern, '../pruefsummen.txt'), 'utf8')
    .trim()
    .split('\n')
    .map(z => {
      const [s, f] = z.split(/\s+/);
      return [f.replace(/^\.\//, ''), s];
    }),
);
const dateien = ordner =>
  readdirSync(ordner).flatMap(n =>
    statSync(join(ordner, n)).isDirectory() ? dateien(join(ordner, n)) : [join(ordner, n)],
  );
const da = dateien(kern).map(f => relative(kern, f));
const fehler = [];
for (const f of da) if (!soll.has(f)) fehler.push(`zusätzliche Datei: ${f}`);
for (const [f, s] of soll) {
  if (!da.includes(f)) fehler.push(`fehlt: ${f}`);
  else if (
    createHash('sha256')
      .update(readFileSync(join(kern, f)))
      .digest('hex') !== s
  )
    fehler.push(`verändert: ${f}`);
}
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}
console.log(`Prüfsummen stimmen (${soll.size} Dateien).`);

// CI=1 ist der Schalter des Originals für langsamere Rechner: Er hebt nur die Zeitgrenze von 200 auf 400 ms.
const lauf = spawnSync('node', ['test/run-tests.mjs'], {
  cwd: kern,
  encoding: 'utf8',
  env: { ...process.env, CI: '1' },
});
process.stdout.write(lauf.stdout);
process.stderr.write(lauf.stderr);
const m = lauf.stdout.match(/(\d+) Prüfungen bestanden, (\d+) fehlgeschlagen/);
if (lauf.status !== 0 || !m || Number(m[1]) !== 263 || Number(m[2]) !== 0) {
  console.error('Erwartet: 263 bestandene Prüfungen.');
  process.exit(1);
}
