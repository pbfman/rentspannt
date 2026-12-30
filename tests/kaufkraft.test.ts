// „Heutige Kaufkraft“ gilt ab dem Monat, ab dem gerechnet wird. Preise steigen das ganze Jahr über, nicht nur an Neujahr.
import { describe, expect, it } from 'vitest';
import { beispielPlan } from '../src/daten/beispiel';
import { neueEinnahme, neueGesetzliche, neuesDepot, neuesIch, type Plan } from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { planMit } from './hilfen';

const depotplan = (heute: string, inflation = 2): Plan =>
  planMit({
    ich: neuesIch({ geburtsdatum: '1991-12-15', brutto: 4200, inflation }),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1500 }),
      neuesDepot({ id: 'd', sparrate: 300, dynamik: 0, staende: [{ betrag: 50000, am: heute }], einstand: 50000 }),
    ],
  });
const real = (p: Plan, heute: string) => {
  const e = rechne(p, 'aktuell', 1, heute);
  return e.nettoImMonat / e.preisindex;
};
const index = (heute: string, jahr: number, inflation = 2) =>
  rechne(depotplan(heute, inflation), 'aktuell', 1, heute).jahre.find(j => j.jahr === jahr)!.preisindex;

describe('Heutige Kaufkraft', () => {
  it('rechnet die Inflation bis zur Mitte des Auszahlungsjahres heraus, auf den Monat genau', () => {
    // Ende Dezember 2026 wird ab Januar 2027 gerechnet: bis Mitte 2060 sind es 33,5 Jahre
    expect(index('2026-12-30', 2060)).toBeCloseTo(1.02 ** 33.5, 9);
    // Ab 1. Januar 2027 wird ab Februar gerechnet, ein Monat weniger
    expect(index('2027-01-01', 2060)).toBeCloseTo(1.02 ** (33.5 - 1 / 12), 9);
    expect(index('2027-06-15', 2060)).toBeCloseTo(1.02 ** 33, 9);
  });
  it('im angebrochenen Jahr zählt die Mitte der restlichen Monate, nie die Vergangenheit', () => {
    // Mitte Juni 2027 bleiben Juli bis Dezember, im Mittel drei Monate
    expect(index('2027-06-15', 2027)).toBeCloseTo(1.02 ** (3 / 12), 9);
    expect(index('2027-11-15', 2027)).toBeCloseTo(1.02 ** (0.5 / 12), 9);
  });
  it('ohne Inflation ändert sich nichts', () => {
    for (const jahr of [2027, 2060]) expect(index('2027-06-15', jahr, 0)).toBe(1);
  });
  it('entspricht dem Mittel der Preise in allen Monaten der Auszahlung', () => {
    const monate = Array.from({ length: 12 }, (_, m) => 1.03 ** ((2050 * 12 + m + 0.5 - (2027 * 12 + 4)) / 12));
    const mittel = monate.reduce((a, b) => a + b) / 12;
    expect(index('2027-04-10', 2050, 3) / mittel).toBeCloseTo(1, 3);
  });
});

describe('Zum Jahreswechsel springt nichts', () => {
  const TAGE = ['2026-11-30', '2026-12-31', '2027-01-01', '2027-02-01', '2027-06-30', '2027-07-01'];
  it('derselbe Plan ändert sich von einem Tag zum nächsten um höchstens ein Viertelprozent', () => {
    for (const [a, b] of [
      ['2026-12-31', '2027-01-01'],
      ['2027-12-31', '2028-01-01'],
      ['2027-06-30', '2027-07-01'],
    ] as const)
      expect(Math.abs(real(depotplan(a), b) / real(depotplan(a), a) - 1)).toBeLessThan(0.0025);
  });
  it('das Beispiel mit Gehalt und Dynamik ändert sich um höchstens ein halbes Prozent', () => {
    // Was erst im neuen Jahr steigt (Gehalt, Sparrate), beginnt an Neujahr wieder beim eingetragenen Wert. Der Rest bleibt klein.
    expect(
      Math.abs(real(beispielPlan('2026-12-31'), '2027-01-01') / real(beispielPlan('2026-12-31'), '2026-12-31') - 1),
    ).toBeLessThan(0.005);
  });
  it('eine Einnahme, die mit den Preisen wächst, bleibt in heutiger Kaufkraft gleich viel wert', () => {
    for (const heute of TAGE) {
      const p = planMit({
        ich: neuesIch({ geburtsdatum: '1970-05-15', brutto: 0, status: 'ohne', arbeitBis: 60, inflation: 2 }),
        vorsorgen: [neueEinnahme({ id: 'e', betrag: 1000, waechst: 2, beginn: 60, steuerpflichtig: false })],
      });
      const e = rechne(p, 'aktuell', 1, heute);
      const zehn = e.jahre.filter(j => j.alter > 61 && j.alter < 72).map(j => j.posten[0]!.brutto / j.preisindex);
      expect(zehn).toHaveLength(10);
      for (const x of zehn) expect(x).toBeCloseTo(1000, 6);
    }
  });
});
