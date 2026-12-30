// Altersgrenzen und Abschläge der gesetzlichen Rente (§§ 36 bis 38, 77, 235 SGB VI). Das Original kennt nur die Regelrente.
export interface Grenzen {
  regel: number;
  lang35: number;
  lang45: number;
  sb: number;
  sbVoll: number;
  abschlag: number;
  abschlagLang35: number;
  zuschlag: number;
}
export type Rentenart = 'laeuft' | 'regel' | 'spaeter' | 'lang45' | 'lang35' | 'sb' | 'nein';
export interface Rentenbeginn {
  art: Rentenart;
  prozent: number;
  geht: boolean;
}

export interface Reform {
  abschlagLang35: number;
  monateJeJahrgang: number;
}

// geburt: Jahrgang oder Datum. reform: Entwurf des Ersten ASK-Umsetzungsgesetzes (27.11.2026), nur wenn zugeschaltet
export function grenzen(
  geburt: number | string,
  reform: Reform | null = null,
  regelAb1964 = 67,
  abschlag = 0.003,
  zuschlag = 0.005,
): Grenzen {
  const jahrgang = typeof geburt === 'number' ? geburt : Number(geburt.slice(0, 4));
  const tag = typeof geburt === 'number' ? `${geburt}-07-01` : geburt;
  // Übergang für ältere Jahrgänge nach § 235 Abs. 2 SGB VI
  let regel =
    jahrgang >= 1964
      ? regelAb1964
      : jahrgang >= 1959
        ? 66 + (2 * (jahrgang - 1958)) / 12
        : jahrgang >= 1947
          ? 65 + Math.min(12, jahrgang - 1946) / 12
          : 65;
  let lang35 = 63;
  let abschlagLang35 = abschlag;
  if (reform && jahrgang >= 1968) {
    regel = regelAb1964 + Math.floor(reform.monateJeJahrgang * (jahrgang - 1967) + 1e-9) / 12; // volle Monate, § 35 Abs. 3 des Entwurfs
    lang35 = regel - 3; // § 36: drei Jahre vor der Regelaltersgrenze
  }
  if (reform && tag > '1965-06-30') abschlagLang35 = reform.abschlagLang35; // § 77 Abs. 5
  return {
    regel,
    lang35,
    lang45: regel - 2,
    sb: regel - 5,
    sbVoll: regel - 2,
    abschlag: abschlag * 100,
    abschlagLang35: abschlagLang35 * 100,
    zuschlag: zuschlag * 100,
  };
}

// Was beim gewünschten Beginn gilt. jahre: Versicherungsjahre bis dahin
export function rentenart(ab: number, jahre: number, schwerbehindert: boolean, g: Grenzen): Rentenbeginn {
  const eps = 1e-6;
  const spaet = Math.max(0, ab - g.regel) * 12;
  const frueh = Math.max(0, g.regel - ab) * 12;
  if (frueh < eps) return { art: spaet > eps ? 'spaeter' : 'regel', prozent: spaet * g.zuschlag, geht: true };
  if (jahre >= 45 - eps && ab >= g.lang45 - eps) return { art: 'lang45', prozent: 0, geht: true };
  if (schwerbehindert && jahre >= 35 - eps && ab >= g.sb - eps)
    return { art: 'sb', prozent: -Math.max(0, g.sbVoll - ab) * 12 * g.abschlag, geht: true };
  if (jahre >= 35 - eps && ab >= g.lang35 - eps)
    return { art: 'lang35', prozent: -frueh * g.abschlagLang35, geht: true };
  return { art: 'nein', prozent: 0, geht: false };
}
