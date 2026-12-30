// Reine Formeln: Zinsrechnung, Entnahme, Kaufkraft, Zufallsreihen.
export const P = (prozent: number) => prozent / 100;

export const monatszins = (imJahr: number) => Math.pow(1 + imJahr, 1 / 12) - 1;

// Höchste gleichbleibende Monatsentnahme, bei der das Kapital nach „monate“ aufgebraucht ist (nachschüssig).
export function rateAufbrauchen(kapital: number, imJahr: number, monate: number): number {
  if (monate <= 0 || kapital <= 0) return Math.max(0, kapital);
  const m = monatszins(imJahr);
  return Math.abs(m) < 1e-9 ? kapital / monate : (kapital * m) / (1 - Math.pow(1 + m, -monate));
}
export const rateErhalten = (kapital: number, imJahr: number) => Math.max(0, kapital * monatszins(imJahr));

export const spaeterWert = (heute: number, inflation: number, jahre: number) => heute * Math.pow(1 + inflation, jahre);

// Guthaben nach „monate“ mit gleichmäßigen Beiträgen
export function hochgerechnet(stand: number, beitrag: number, imJahr: number, monate: number): number {
  if (monate <= 0) return stand;
  return stand * Math.pow(1 + imJahr, monate / 12) + beitrag * monate * Math.pow(1 + imJahr, monate / 24);
}

// Bisherige Rendite pro Jahr aus gleichmäßigen Monatsbeiträgen (ab einem Stand von 0)
export function bisherigeRendite(beitrag: number, monate: number, stand: number): number | null {
  if (!(beitrag > 0 && monate > 0 && stand > 0)) return null;
  const endwert = (r: number) => {
    const i = monatszins(r);
    return Math.abs(i) < 1e-9 ? beitrag * monate : (beitrag * (Math.pow(1 + i, monate) - 1)) / i;
  };
  let lo = -0.6;
  let hi = 1;
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2;
    if (endwert(m) < stand) lo = m;
    else hi = m;
  }
  return lo;
}

// Normalverteilte Zufallszahlen mit festem Startwert: gleiche Eingaben, gleiche Ergebnisse
export function zufallsreihen(anzahl: number, laenge: number, start = 7): Float64Array[] {
  let s = start;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: anzahl }, () =>
    Float64Array.from(
      { length: laenge },
      () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()),
    ),
  );
}
export function quantil(werte: ArrayLike<number>, p: number): number {
  const s = Float64Array.from(werte).sort();
  return s.length ? s[Math.floor(p * (s.length - 1))]! : 0;
}
