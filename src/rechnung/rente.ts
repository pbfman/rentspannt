// Altersgrenzen und Abschläge der gesetzlichen Rente (§§ 36 bis 38, 77, 235 SGB VI). Das Original kennt nur die Regelrente.
export interface Grenzen { regel: number; lang35: number; lang45: number; sb: number; sbVoll: number; abschlag: number; zuschlag: number }
export type Rentenart = 'laeuft' | 'regel' | 'spaeter' | 'lang45' | 'lang35' | 'sb' | 'nein';
export interface Rentenbeginn { art: Rentenart; prozent: number; geht: boolean }

export function grenzen(jahrgang: number, regelAb1964 = 67, abschlag = 0.003, zuschlag = 0.005): Grenzen {
  // Übergang für ältere Jahrgänge nach § 235 Abs. 2 SGB VI
  const regel = jahrgang >= 1964 ? regelAb1964 : jahrgang >= 1959 ? 66 + (2 * (jahrgang - 1958)) / 12 : jahrgang >= 1947 ? 65 + Math.min(12, jahrgang - 1946) / 12 : 65;
  return { regel, lang35: 63, lang45: regel - 2, sb: regel - 5, sbVoll: regel - 2, abschlag: abschlag * 100, zuschlag: zuschlag * 100 };
}

// Was beim gewünschten Beginn gilt. jahre: Versicherungsjahre bis dahin
export function rentenart(ab: number, jahre: number, schwerbehindert: boolean, g: Grenzen): Rentenbeginn {
  const eps = 1e-6, spaet = Math.max(0, ab - g.regel) * 12, frueh = Math.max(0, g.regel - ab) * 12;
  if (frueh < eps) return { art: spaet > eps ? 'spaeter' : 'regel', prozent: spaet * g.zuschlag, geht: true };
  if (jahre >= 45 - eps && ab >= g.lang45 - eps) return { art: 'lang45', prozent: 0, geht: true };
  if (schwerbehindert && jahre >= 35 - eps && ab >= g.sb - eps) return { art: 'sb', prozent: -Math.max(0, g.sbVoll - ab) * 12 * g.abschlag, geht: true };
  if (jahre >= 35 - eps && ab >= g.lang35 - eps) return { art: 'lang35', prozent: -frueh * g.abschlag, geht: true };
  return { art: 'nein', prozent: 0, geht: false };
}
