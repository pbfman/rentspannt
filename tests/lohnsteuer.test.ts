// Lohnsteuer und Soli gegen die Prüfschnittstelle des Bundesfinanzministeriums, alle Steuerklassen
import { describe, expect, it } from 'vitest';
import B from './bmf.json';
import { neuerPlan, neuesIch } from '../src/daten/modell';
import { KEINE_WAHL } from '../src/gesetz';
import { nettoHeute } from '../src/rechnung';
import { lohnsteuer, sozialabgaben } from '../src/rechnung/abgaben';
import { jahreswerte, weltAufbauen } from '../src/rechnung/annahmen';

describe('Lohnsteuer 2026 laut Finanzministerium', () => {
  it.each(B.faelle)('Steuerklasse %i, %i Kinder, %i € im Jahr', (klasse, kinder, brutto, lst, soli) => {
    const ich = neuesIch({ steuerklasse: klasse!, kinder: kinder!, brutto: brutto! / 12 });
    const welt = weltAufbauen(ich, KEINE_WAHL);
    const { K, werte } = welt;
    const L = jahreswerte(welt, 2026);
    const s = sozialabgaben(K, L, ich, werte, brutto!);
    expect(Math.abs(lohnsteuer(K, L, ich, werte, brutto!, s.pauschale) - lst! - soli!)).toBeLessThan(2); // € im Jahr: Das Ministerium rundet Zwischenschritte auf volle Euro, bei Klasse 3, 5 und 6 doppelt
  });
});
describe('Netto heute', () => {
  const n = (t: object) => nettoHeute(neuesIch({ brutto: 4200, ...t }), neuerPlan(), 0, 2026);
  it('Reihenfolge der Steuerklassen', () => {
    const [i, iii, iv, v, vi] = [1, 3, 4, 5, 6].map(k => n({ steuerklasse: k }));
    expect(iv).toBe(i);
    expect(iii!).toBeGreaterThan(i!);
    expect(v!).toBeLessThan(i!);
    expect(vi!).toBeLessThan(v!);
  });
  it('Selbstständige zahlen die ganze Krankenkasse selbst', () =>
    expect(n({ status: 'selbst' })).toBeLessThan(4200 - 4200 * 0.2));
});
