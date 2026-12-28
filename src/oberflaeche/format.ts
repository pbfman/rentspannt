export const nf = (x: number, d = 0) => (Math.abs(x) < 1e-9 ? 0 : x).toLocaleString('de-DE', { maximumFractionDigits: d }).replace('-', '−');
export const eur = (x: number) => `${nf(Math.round(x))} €`;
export const r10 = (x: number) => Math.round(x / 10) * 10;
export const e10 = (x: number) => eur(r10(x));                               // Monatsbeträge auf 10 €
export const e1k = (x: number) => eur(Math.round(x / 1000) * 1000);          // Kapital auf 1.000 €
export const pm = (x: number) => `${x >= 0 ? '+' : '−'}${eur(Math.abs(x))}`;
export const tag = (d: string) => { const [j, m, t] = d.split('-'); return `${+t!}.${+m!}.${j}`; };
export { altersText as jm } from '../rechnung';                              // 68,25 → „68 Jahren und 3 Monaten“
export const dauer = (alter: number) => { const m = Math.round(alter * 12), r = m % 12; return `${Math.floor(m / 12)} Jahre${r ? ` und ${r} ${r === 1 ? 'Monat' : 'Monate'}` : ''}`; };
export const monatName = (absolut: number) => new Date(Math.floor(absolut / 12), absolut % 12, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
export const zahl = (t: string, lo: number, hi: number): number | null => {
  let s = t.replace('−', '-').replace(/[^\d.,-]/g, '');
  s = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/\.(?=\d{3}(\D|$))/g, '');
  const x = parseFloat(s);
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null;
};
