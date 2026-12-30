// Mit Rendite, Kosten und Inflation 0 lässt sich alles mit Papier und Stift nachrechnen.
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEinnahme,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
} from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

// Geboren am 15.1.1964: 67 im Januar 2031, Zahlung ab Februar 2031. Von Januar 2027 bis Januar 2031 sind es 49 Beitragsmonate.
const ich = neuesIch({
  geburtsdatum: '1964-01-15',
  brutto: 3000,
  kinder: 1,
  inflation: 0,
  lohnPlus: 0,
  gehaltPlus: 0,
  rentenPlus: 0,
  wunsch: 1000,
});
const null0 = { rendite: 0, kosten: 0, dynamik: 0 };
const e = rechne(
  planMit({
    ich,
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1200, versicherungsjahre: 40 }),
      neueBetriebliche({
        id: 'b',
        eigen: 100,
        zuschuss: 50,
        staende: stand(10000),
        renditeFonds: 0,
        renditeRest: 0,
        kosten: 0,
        dynamik: 0,
      }),
      neuesAvd({ id: 'a', beitrag: 150, planBis: 85, erstattung: 'ausgeben', kinderzulage: 'anderer', ...null0 }),
      neuesDepot({ id: 'd', sparrate: 100, staende: stand(10000), einstand: 10000, ...null0 }),
      neuesRiester({ id: 'r', staende: stand(8000), eingezahlt: 9000, rendite: 0 }),
      neueEinnahme({ id: 'e', betrag: 250, waechst: 0 }),
    ],
  }),
  'aktuell',
  1,
  HEUTE,
);
const p = (id: string) => e.posten.find(x => x.id === id)!;

describe('Von Hand nachgerechnet', () => {
  it('gesetzliche Rente bleibt 1.200 €', () => expect(p('g').brutto).toBeCloseTo(1200, 6));
  it('bAV: 10.000 + 49 × 150 = 17.350 €, × 27 ÷ 10.000 = 46,85 €', () => {
    expect(p('b').kapital).toBeCloseTo(17350, 6);
    expect(p('b').brutto).toBeCloseTo(46.845, 6);
  });
  it('AVD: 49 × 150 + Zulagen 4 × 540 + 75 = 9.585 €, auf 216 Monate 44,38 €', () => {
    expect(p('a').kapital).toBeCloseTo(9585, 6);
    expect(p('a').brutto).toBeCloseTo(9585 / 216, 6);
  });
  it('Depot: 10.000 + 49 × 100 = 14.900 €, auf 336 Monate 44,35 €, kein Gewinn, keine Steuer', () => {
    expect(p('d').brutto).toBeCloseTo(14900 / 336, 4);
    expect(p('d').steuer).toBeCloseTo(0, 9);
  });
  it('Riester: mindestens die eingezahlten 9.000 €, × 27 ÷ 10.000 = 24,30 €', () =>
    expect(p('r').brutto).toBeCloseTo(24.3, 6));
  it('weitere Einnahme: 250 €', () => expect(p('e').brutto).toBeCloseTo(250, 6));
  it('Krankenkasse: nur auf die gesetzliche Rente, die bAV liegt unter dem Freibetrag', () => {
    expect(p('b').krankenkasse).toBe(0);
    expect(p('g').krankenkasse).toBeCloseTo(1200 * ((0.146 + 0.029 + 0.0003 * 5) / 2 + 0.036 + 0.0002 * 5), 4); // fünf Jahre nach den beschlossenen Werten für 2027
  });
  it('Einkommensteuer nach Tarif, verteilt nach steuerpflichtigem Betrag', () => {
    const grv = 1200 * 12 * 0.865; // Beginn 2031: 86,5 % steuerpflichtig
    const rest = (46.845 + 9585 / 216 + 24.3 + 250) * 12;
    const zvE = Math.floor(grv + rest - 102 - 36 - p('g').krankenkasse * 12);
    const y = (zvE - 12348) / 1e4;
    const steuer = zvE <= 12348 ? 0 : (914.51 * y + 1400) * y;
    expect(steuer).toBeGreaterThan(0);
    expect(e.steuer * 12).toBeCloseTo(steuer, 0);
    expect(p('e').steuer * 12).toBeCloseTo((steuer * 250 * 12) / (grv + rest), 0);
  });
});
