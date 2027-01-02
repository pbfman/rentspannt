// Zulagen nach dem Recht ab 2027 (§§ 84 bis 87 EStG). Wer ein Altersvorsorgedepot neu abschließt, für den gilt es einheitlich auch für
// alle alten Riester-Verträge (§ 52 Abs. 50a Satz 6 EStG). Gefördert sind alle Beiträge zusammen nur bis 1.800 € im Jahr, und die Zulage
// verteilt sich nach den Beiträgen auf die Verträge (§ 87 Abs. 1 EStG).
import type { Kern } from './kern';

export const NEUES_RECHT = 2027 * 12; // ab diesem Monat gibt es Altersvorsorgedepots

export interface Anteil {
  gefoerdert: number;
  zulage: number;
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
    return { gefoerdert: gefoerdert * anteil, zulage: zulage * anteil };
  };
}
