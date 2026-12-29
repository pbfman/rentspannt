// Kurze Kennung der eigenen Zahlen, um zu erkennen, ob sich seit der letzten Sicherung etwas geändert hat (FNV-1a).
import type { Plan } from './modell';

// Gleiche Reihenfolge der Felder, damit Speichern und Laden nichts ausmacht
const geordnet = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(geordnet)
    : x && typeof x === 'object'
      ? Object.fromEntries(
          Object.entries(x)
            .filter(([, v]) => v !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, v]) => [k, geordnet(v)]),
        )
      : x;

export function fingerabdruck({ ich, vorsorgen, simulationen, entnahmen }: Plan): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(geordnet({ ich, vorsorgen, simulationen, entnahmen })))
    h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
  return (h >>> 0).toString(36);
}
