// Gegenprobe zum Original: ein Fall, den auch Vorsorgeplan rechnen kann. Höchstens 1 % Abweichung.
import { describe, expect, it } from 'vitest';
import R from './referenzfaelle.json';
import { neueEntnahme, neueGesetzliche, neuesDepot, neuesIch } from '../src/daten/modell';
import { KEINE_WAHL } from '../src/gesetz';
import { neuerKern } from '../src/rechnung/kern';
import { hoechstesZiel } from '../src/rechnung';
import { weltAufbauen } from '../src/rechnung/annahmen';

// Weitere Fälle: [Jahresbrutto, Sparrate, Depotwert, Jahrgang, Rendite in %, Inflation in %]
const FAELLE = [
  [40000, 400, 5000, 1997, 7, 2],
  [30000, 100, 0, 2000, 6, 2],
  [55000, 800, 50000, 1985, 6, 2.5],
  [90000, 1500, 100000, 1975, 5, 2],
  [45000, 250, 20000, 1970, 4, 3],
] as const;

describe('Gegenprobe zum Original', () => {
  it.each(FAELLE)(
    'Brutto %i €, %i € im Monat, Stand %i €, Jahrgang %i: unter 1 %%',
    (brutto, sparrate, stand, jahrgang, rendite, inflation) => {
      const K = neuerKern();
      const klon = <T>(o: T): T => JSON.parse(JSON.stringify(o));
      const A = { ...klon(K.ASSUME), useDraft: false, ret: rendite / 100, inflation: inflation / 100 };
      const I = klon(K.DEFAULTS);
      I.person2On = false;
      I.persons = [I.persons[0]];
      I.married = false;
      I.children = [];
      I.budget = { monthly: sparrate, dyn: 0.02 };
      const p = I.persons[0];
      p.avd.on = false;
      p.income = brutto;
      p.by = jahrgang;
      p.etf = { startValue: stand, startCost: stand * 0.9, freistellung: 1000 };
      // Der erste Fall bleibt genau der aus den Referenzfällen (Rentenpunkte wie im Beispielhaushalt)
      if (brutto !== 40000) p.epNow = ((2026 - jahrgang - 22) * brutto) / 51944;
      I.depot.funds = [{ name: 'ETF', type: 'acc', tf: 0.3, ter: 0.002, divY: 0, from: 2027, to: 2199 }];
      I.depot.share = 1;
      const original = K.maxNet(I, A, 'B');

      const ich = neuesIch({
        geburtsdatum: `${jahrgang}-${String(p.bm).padStart(2, '0')}-15`,
        brutto: brutto / 12,
        gehaltPlus: p.incomeGrowth * 100,
        inflation,
      });
      // Punkte mit 67 wie im Original: heutiger Stand plus ein Jahr 2026 plus die Jahre ab 2027
      const beginn = (jahrgang + 67) * 12 + p.bm;
      const punkte = p.epNow + (Math.min(brutto, 101400) / 51944) * (1 + (beginn - 2027 * 12) / 12);
      const eigen = hoechstesZiel({
        ich,
        heute: '2026-12-27',
        welt: weltAufbauen(ich, KEINE_WAHL, true),
        referenz: { brutto: ich.brutto, gehaelter: 12, eigen: 0 },
        vorsorgen: [
          neueGesetzliche({ id: 'g', rente: punkte * 42.52, versicherungsjahre: 45 }),
          neuesDepot({
            id: 'd',
            sparrate,
            dynamik: 2,
            rendite,
            kosten: 0.2,
            einstand: stand * 0.9,
            staende: [{ betrag: stand, am: '2026-12-27' }],
          }),
        ],
        entnahme: neueEntnahme(1, { bis: 95 }),
      });
      // Das Original nennt Beträge in Preisen des Jahres 2026, also im Mittel von Mitte 2026. Die App nennt sie in Preisen von heute,
      // hier Anfang Januar 2027. Dazwischen liegt ein halbes Jahr Inflation.
      const inPreisen2026 = eigen / (1 + inflation / 100) ** 0.5;
      const abweichung = Math.abs(inPreisen2026 / original - 1);
      console.log(
        `Jahrgang ${jahrgang}: Original ${original.toFixed(2)} €, eigene Rechnung ${inPreisen2026.toFixed(2)} €, Abweichung ${(abweichung * 100).toFixed(3)} %`,
      );
      if (brutto === 40000) expect(original).toBeCloseTo(R.gegenprobeOriginal.nettoImMonat, 1);
      expect(abweichung).toBeLessThan(R.gegenprobeOriginal.abweichungHoechstens);
    },
  );
});
