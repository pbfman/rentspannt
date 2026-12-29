// Prüft die Version einer Sicherung oder eines gespeicherten Plans. Ändert sich das Format einmal, werden ältere hier umgebaut.
import { planAus } from './angleichen';
import type { Plan } from './modell';

export const VERSION = 1;

export function migriere(roh: unknown): Plan {
  const version = (roh as { version?: unknown } | null)?.version;
  if (typeof version !== 'number') throw new Error('Das ist keine Sicherung von Rentspannt.');
  if (version > VERSION)
    throw new Error('Diese Sicherung stammt aus einer neueren Version. Bitte zuerst die App aktualisieren.');
  return planAus(roh);
}
