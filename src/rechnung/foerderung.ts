// Zulagen nach dem Recht ab 2027 (§§ 84 bis 87 EStG). Wer ein Altersvorsorgedepot neu abschließt, für den gilt es einheitlich auch für
// alle alten Riester-Verträge (§ 52 Abs. 50a Satz 6 EStG). Gefördert sind alle Beiträge zusammen nur bis 1.800 € im Jahr, und die Zulage
// verteilt sich nach den Beiträgen auf die Verträge (§ 87 Abs. 1 EStG).
import type { Kern } from './kern';

export const NEUES_RECHT = 2027 * 12; // ab diesem Monat gibt es Altersvorsorgedepots

export interface Anteil {
  gefoerdert: number;
  zulage: number;
  abzug: number; // Sonderausgaben: gefördert samt Zulage (§ 10a Abs. 1 EStG)
}
export const KEIN_ANTEIL: Anteil = { gefoerdert: 0, zulage: 0, abzug: 0 };

// Was ein Vertrag in einem Jahr zur Steuererklärung beiträgt
export interface Sonderausgabe {
  id: string;
  erstattung: 'depot' | 'ausgeben';
  zulage: number;
  abzug: number;
}
// Für Verträge von vor 2027 gilt ohne neuen Vertrag weiter: höchstens 2.100 € im Jahr samt Zulage, für alle zusammen (§ 10a Abs. 1 EStG in
// der Fassung bis 2026, § 52 Abs. 50a Satz 1 EStG)
export const ABZUG_BISHER = 2100;

// Die Steuer sinkt um den Abzug, dafür rechnet das Finanzamt die Zulage dagegen. Nur was darüber hinausgeht, ist ein Vorteil
// (§ 10a Abs. 2 EStG). Er verteilt sich nach den Beiträgen auf die Verträge (Abs. 4 Satz 2).
export function steuervorteile(liste: Sonderausgabe[], ersparnis: (abzug: number) => number): Map<string, number> {
  const abzug = liste.reduce((s, x) => s + x.abzug, 0);
  const zulage = liste.reduce((s, x) => s + x.zulage, 0);
  const vorteil = abzug ? Math.max(0, ersparnis(abzug) - zulage) : 0;
  return new Map(liste.map(x => [x.id, abzug ? (vorteil * x.abzug) / abzug : 0]));
}

export type Verteilung = (id: string) => Anteil;
// beitraege: eigene Beiträge des Jahres je Vertrag. gibtZulagen: im Test „Förderung endet“ fallen sie weg.
export function verteileZulage(
  K: Kern,
  beitraege: Map<string, number>,
  kinder: number,
  gibtZulagen = true,
): Verteilung {
  const alle = [...beitraege.values()].reduce((s, x) => s + x, 0);
  const gefoerdert = Math.min(alle, K.AVD.fMax);
  const jeKind = gefoerdert >= K.AVD.minEigen ? Math.min(gefoerdert, K.AVD.kindMax) : 0;
  const zulage = gibtZulagen ? K.zulageGrund(gefoerdert, K.AVD) + kinder * jeKind : 0;
  return id => {
    const anteil = alle ? (beitraege.get(id) ?? 0) / alle : 0;
    return {
      gefoerdert: gefoerdert * anteil,
      zulage: zulage * anteil,
      abzug: gibtZulagen ? (gefoerdert + zulage) * anteil : 0,
    };
  };
}
