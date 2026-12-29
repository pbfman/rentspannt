// Die Rechnung an anderen Tagen und für Menschen, die schon Rente beziehen.
import { describe, expect, it } from 'vitest';
import { neueBetriebliche, neueGesetzliche, neuesAvd, neuesDepot, neuesIch } from '../src/daten/modell';
import { gueltigeWerte, KEINE_WAHL } from '../src/gesetz';
import { rechne, schaetzeRente } from '../src/rechnung';
import { HEUTE, planMit } from './hilfen';

const st = (betrag: number, am = HEUTE) => [{ betrag, am }];

describe('Schon in Rente', () => {
  const ich = neuesIch({
    geburtsdatum: '1951-06-10',
    brutto: 0,
    kinder: 1,
    inflation: 0,
    lohnPlus: 0,
    rentenPlus: 0,
    wunsch: 1500,
  });
  const e = rechne(
    planMit({ ich, vorsorgen: [neueGesetzliche({ id: 'g', rente: 1500, beginn: 66, versicherungsjahre: 45 })] }),
    'aktuell',
    1,
    HEUTE,
  );
  it('der eingetragene Betrag ist die heutige Bruttorente, ohne Zuschlag', () => {
    expect(e.bruttoImMonat).toBeCloseTo(1500, 6);
    expect(e.rente).toMatchObject({ art: 'laeuft', prozent: 0, ab: 66 });
    expect(e.vollAlter).toBe(75);
  });
  it('Kranken- und Pflegekasse von Hand nachgerechnet', () => {
    // halber Beitrag (14,6 % + 2,9 %) und ganze Pflege 3,6 %, dazu die kleinen Steigerungen des Originals für jedes Jahr nach 2027, dem letzten beschlossenen
    const j = e.jahre.find(x => x.posten[0]!.brutto === e.posten[0]!.brutto)!.jahr - 2027;
    expect(e.krankenkasse).toBeCloseTo(1500 * ((0.146 + 0.029 + 0.0003 * j) / 2 + 0.036 + 0.0002 * j), 2);
  });
  it('Besteuerung nach dem Jahr des wirklichen Beginns (2017: 74 %)', () => {
    // 18.000 € × 74 % − 102 − 36 − Kasse liegt unter dem Grundfreibetrag
    expect(e.steuer).toBe(0);
    const hoch = rechne(
      planMit({ ich, vorsorgen: [neueGesetzliche({ id: 'g', rente: 3000, beginn: 66 })] }),
      'aktuell',
      1,
      HEUTE,
    );
    const kasse = hoch.krankenkasse * 12;
    const zvE = Math.floor(36000 * 0.74 - 102 - 36 - kasse);
    const z = (zvE - 17799) / 1e4;
    expect(hoch.steuer * 12).toBeCloseTo((173.1 * z + 2397) * z + 1034.87, -1);
  });
  it('mitten im Jahr gerechnet ist es dieselbe Rente', () => {
    const m = rechne(
      planMit({ ich, vorsorgen: [neueGesetzliche({ id: 'g', rente: 3000, beginn: 66 })] }),
      'aktuell',
      1,
      '2027-06-30',
    );
    const v = rechne(
      planMit({ ich, vorsorgen: [neueGesetzliche({ id: 'g', rente: 3000, beginn: 66 })] }),
      'aktuell',
      1,
      HEUTE,
    );
    expect(Math.abs(m.nettoImMonat / v.nettoImMonat - 1)).toBeLessThan(0.005);
    expect(Math.abs(m.jahre[0]!.netto / m.jahre[1]!.netto - 1)).toBeLessThan(0.005);
  });
});

describe('Anderer Tag im Jahr', () => {
  it('im ersten Jahr wächst alles nur für die restlichen Monate', () => {
    const h = '2027-06-30';
    const e = rechne(
      planMit({
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 0, einstand: 100000, staende: st(100000, h) }),
          neuesAvd({ id: 'a', beitrag: 0, staende: st(100000, h) }),
          neueBetriebliche({ id: 'b', eigen: 0, zuschuss: 0, staende: st(100000, h) }),
        ],
      }),
      'aktuell',
      1,
      h,
    );
    const s = (id: string) => e.jahre[0]!.posten.find(p => p.id === id)!.stand;
    expect(s('d')).toBeCloseTo(100000 * 1.058 ** 0.5, 0);
    expect(s('a')).toBeCloseTo(100000 * 1.055 ** 0.5, 0);
    expect(s('b')).toBeCloseTo(100000 * 1.035 ** 0.5, 0);
  });
  it('das Ergebnis springt nicht, wenn ein Tag, ein Monat oder ein Jahreswechsel vergeht', () => {
    const real = (h: string) => {
      const e = rechne(
        planMit({
          vorsorgen: [
            neueGesetzliche({ id: 'g', rente: 1670 }),
            neuesDepot({ id: 'd', sparrate: 300, einstand: 19000, staende: st(25000) }),
            neueBetriebliche({ id: 'b', staende: st(9000) }),
            neuesAvd({ id: 'a' }),
          ],
        }),
        'aktuell',
        1,
        h,
      );
      return e.nettoImMonat / e.preisindex;
    };
    const tage = [
      '2026-12-28',
      '2026-12-31',
      '2027-01-01',
      '2027-01-31',
      '2027-03-15',
      '2027-06-30',
      '2027-07-01',
      '2027-11-30',
      '2027-12-31',
    ].map(real);
    for (let i = 1; i < tage.length; i++)
      expect(Math.abs(tage[i]! / tage[i - 1]! - 1), `Schritt ${i}: ${tage[i - 1]} → ${tage[i]}`).toBeLessThan(0.025);
  });
  it('ein neuer Rentenbrief zählt mit dem letzten bekannten Rentenwert', () => {
    for (const h of ['2026-12-28', '2027-03-01', '2027-12-01'])
      expect(
        rechne(
          planMit({ vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670, briefJahr: +h.slice(0, 4) })] }),
          'aktuell',
          1,
          h,
        ).rente!.punkte,
        h,
      ).toBeCloseTo(1670 / 42.52, 6);
  });
  it('Aufbrauchen geht auch auf, wenn die Entnahme mitten im Jahr schon läuft', () => {
    const h = '2027-08-31';
    const e = rechne(
      planMit({
        ich: neuesIch({ geburtsdatum: '1955-03-10' }),
        vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, beginn: 65, einstand: 300000, staende: st(300000, h) })],
      }),
      'aktuell',
      1,
      h,
    );
    expect(e.entnahme!.leerAlter).toBeNull();
    expect(e.jahre.find(j => j.alter === 95)!.posten[0]!.stand).toBeLessThan(1500);
  });
});

describe('Alter Stand wird hochgerechnet', () => {
  it('Sparraten seit dem Stand sind kein Gewinn', () => {
    const steuer = (einstand: number, am: string, betrag: number) =>
      rechne(
        planMit({
          ich: neuesIch({ geburtsdatum: '1961-01-10' }),
          vorsorgen: [
            neueGesetzliche({ id: 'g', rente: 2500, beginn: 66 }),
            neuesDepot({
              id: 'd',
              sparrate: 5000,
              rendite: 0,
              kosten: 0,
              dynamik: 0,
              beginn: 66,
              einstand,
              freistellung: 0,
              staende: st(betrag, am),
            }),
          ],
        }),
        'aktuell',
        1,
        HEUTE,
      ).posten.find(p => p.id === 'd')!.steuer;
    expect(steuer(10000, '2021-12-27', 10000)).toBeCloseTo(0, 6);
  });
});

describe('Schätzwerte', () => {
  it('kommen aus der Wertedatei, nicht aus der Oberfläche', () => {
    // 4.000 € × 12 ÷ 51.944 × 40,5 Jahre × 42,52 €
    expect(schaetzeRente(4000, { gesetz: KEINE_WAHL }, HEUTE)).toBeCloseTo(((4000 * 12) / 51944) * 40.5 * 42.52, -1);
  });
  it('wer alle Werte ablehnt, rechnet mit dem ältesten weiter', () =>
    expect(
      gueltigeWerte({ ...KEINE_WAHL, abgelehnt: [2023, 2024, 2025, 2026].map(j => `rentenwert@${j}`) }).has(
        'rentenwert@2023',
      ),
    ).toBe(true));
});
