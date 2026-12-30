// Zeitrechnung in „absoluten Monaten“: Jahr * 12 + Monat (0 bis 11).
export const teile = (datum: string) => {
  const [j, m, t] = datum.split('-').map(Number);
  return { jahr: j!, monat: m!, tag: t! };
};
export const monatVon = (datum: string) => {
  const d = teile(datum);
  return d.jahr * 12 + d.monat - 1;
};

// Eine Zahlung beginnt im Monat nach dem Geburtstag. Wer am Ersten geboren ist, beginnt im Geburtsmonat.
export const beginnMonat = (geburt: string, alter: number) =>
  monatVon(geburt) + Math.round(alter * 12) + (teile(geburt).tag === 1 ? 0 : 1);

export function alterAm(geburt: string, heute: string): number {
  const g = teile(geburt);
  const h = teile(heute);
  return h.jahr - g.jahr - (h.monat < g.monat || (h.monat === g.monat && h.tag < g.tag) ? 1 : 0);
}
export const monateZwischen = (von: string, bis: string) =>
  Math.max(0, monatVon(bis) - monatVon(von) - (teile(bis).tag < teile(von).tag ? 1 : 0));
export const isoDatum = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

// 68,25 → „68 Jahren und 3 Monaten“
export const altersText = (x: number) => {
  const m = Math.round(x * 12);
  const r = m % 12;
  return r ? `${Math.floor(m / 12)} Jahren und ${r} ${r === 1 ? 'Monat' : 'Monaten'}` : String(m / 12);
};
