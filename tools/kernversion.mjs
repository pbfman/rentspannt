// Gibt es eine neue Version von Vorsorgeplan? Gibt die Version aus, wenn sie von unserer abweicht.
import { readFileSync } from 'node:fs';

const hier = JSON.parse(readFileSync(new URL('../kern/vorsorgeplan/package.json', import.meta.url), 'utf8')).version;
// Kurze Ausfälle beim Abruf werden ein paarmal wiederholt
let r;
for (let versuch = 1; versuch <= 4; versuch++) {
  r = await fetch('https://raw.githubusercontent.com/inazr/vorsorgeplan/HEAD/package.json', {
    headers: { 'User-Agent': 'rentspannt-wertesuche' },
  });
  if (r.ok || r.status < 500) break;
  await new Promise(ok => setTimeout(ok, versuch * 10_000));
}
if (!r.ok) throw new Error(`Original nicht erreichbar: HTTP ${r.status}`);
const dort = (await r.json()).version;
if (!/^\d+\.\d+\.\d+$/.test(dort)) throw new Error('Unerwartete Versionsangabe');
if (dort !== hier) console.log(dort);
else console.error(`Unverändert: ${hier}`);
