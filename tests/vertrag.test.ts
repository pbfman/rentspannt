// Betriebliche Altersvorsorge wie im Jahresbrief: eine Rendite für den ganzen Vertrag, garantierte Mindestrente, Abgleich mit der Modellrechnung.
// Alle Zahlen sind erfunden, der Aufbau folgt den üblichen Jahresbriefen.
import { describe, expect, it } from 'vitest';
import { exportiere, importiere } from '../src/daten/austausch';
import {
  neueBetriebliche,
  neueGesetzliche,
  neuesDepot,
  neuesIch,
  type Betrieblich,
  type Plan,
} from '../src/daten/modell';
import { auszahlwege, ausVertrag, lohntSich, rechne } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const bav = (t: Partial<Betrieblich> = {}) =>
  neueBetriebliche({ id: 'b', eigen: 200, zuschuss: 40, staende: stand(20000), beginn: 67, dynamik: 0, ...t });
const plan = (t: Partial<Betrieblich> = {}, rest: object[] = []): Plan =>
  planMit({
    ich: neuesIch({ geburtsdatum: '1991-12-15', brutto: 4500 }),
    vorsorgen: [neueGesetzliche({ id: 'g', rente: 1800 }), bav(t), ...(rest as never[])],
  });
const b = (p: Plan) => rechne(p, 'aktuell', 1, HEUTE).posten.find(x => x.id === 'b')!;
// Monat für Monat, unabhängig von der App: 32 Jahre von Januar 2027 bis Dezember 2058
const fv = (k: number, monat: number, r: number, monate = 384) => {
  const m = (1 + r) ** (1 / 12);
  for (let i = 0; i < monate; i++) k = (k + monat) * m;
  return k;
};

describe('Eine Rendite für den ganzen Vertrag', () => {
  it('ersetzt Fondsanteil und getrennte Renditen', () => {
    const x = b(plan({ gesamtrendite: 5, kosten: 1.2, fondsanteil: 30, renditeFonds: 9, renditeRest: 1 }));
    expect(x.kapital / fv(20000, 240, 0.038)).toBeCloseTo(1, 2);
    expect(b(plan({ gesamtrendite: 5, kosten: 1.2, fondsanteil: 80 })).kapital).toBeCloseTo(x.kapital, 6);
  });
  it('ohne Angabe bleibt es bei Fonds und Rest', () =>
    expect(
      b(plan({ gesamtrendite: null, fondsanteil: 50, renditeFonds: 6, renditeRest: 3, kosten: 1 })).kapital /
        fv(20000, 240, 0.035),
    ).toBeCloseTo(1, 2));
});

describe('Garantierte Rente', () => {
  const garantiekapital = 20000 + 240 * 384;
  it('Mindestrente aus dem Vertrag zählt, wenn sie höher ist als Garantiekapital × garantierter Faktor', () => {
    const x = b(plan({ rentenfaktorGarantiert: 15, mindestrente: 330, garantiekapital }));
    expect(x.garantiert).toBeCloseTo(330, 0);
    expect(b(plan({ rentenfaktorGarantiert: 15 })).garantiert).toBeCloseTo((garantiekapital / 1e4) * 15, 0);
  });
  it('halbe Beiträge, entsprechend weniger Mindestrente', () => {
    const x = b(plan({ eigen: 100, zuschuss: 20, rentenfaktorGarantiert: 15, mindestrente: 330, garantiekapital }));
    expect(x.garantiert).toBeCloseTo((330 * (20000 + 120 * 384)) / garantiekapital, 0);
  });
  it('die Rente fällt nie unter die garantierte', () => {
    const x = b(
      plan({
        gesamtrendite: 0,
        kosten: 1,
        rentenfaktor: 20,
        rentenfaktorGarantiert: 15,
        mindestrente: 330,
        garantiekapital,
      }),
    );
    expect(x.brutto).toBeCloseTo(330, 0);
  });
});

describe('Abgleich mit der Modellrechnung', () => {
  const zeile = { entwicklung: 5, kapital: fv(20000, 240, 0.0385), rente: (fv(20000, 240, 0.0385) / 1e4) * 29.5 };
  it('findet Rentenfaktor und Kosten und trifft danach Kapital und Rente', () => {
    const x = ausVertrag(plan(), 'b', 240, zeile, HEUTE)!;
    expect(x.rentenfaktor).toBeCloseTo(29.5, 1);
    expect(Math.abs(x.kosten - 1.15)).toBeLessThan(0.06);
    const y = b(plan({ gesamtrendite: 5, kosten: x.kosten, rentenfaktor: x.rentenfaktor }));
    expect(y.kapital / zeile.kapital).toBeCloseTo(1, 2);
    expect(y.brutto / zeile.rente).toBeCloseTo(1, 2);
    expect(x.kapital / zeile.kapital).toBeCloseTo(1, 2);
  });
  it('gilt auch, wenn der Plan früheres Arbeitsende, Steigerung und Pause hat', () => {
    const p = plan({ dynamik: 3, pause: { ab: 45, jahre: 3, beitrag: 0 } });
    p.ich.arbeitBis = 60;
    expect(Math.abs(ausVertrag(p, 'b', 240, zeile, HEUTE)!.kosten - 1.15)).toBeLessThan(0.06);
  });
  it('anderer Beginn: der Faktor wird auf 67 umgerechnet', () => {
    const p = plan({ beginn: 65 });
    const k = fv(20000, 240, 0.0385, 360);
    const x = ausVertrag(p, 'b', 240, { entwicklung: 5, kapital: k, rente: (k / 1e4) * 27 }, HEUTE)!;
    expect(x.rentenfaktor * 0.94).toBeCloseTo(27, 1);
  });
  it('unmögliche Angaben ergeben nichts', () => {
    expect(ausVertrag(plan(), 'b', 240, { entwicklung: 5, kapital: 5e6, rente: 900 }, HEUTE)).toBeNull();
    expect(ausVertrag(plan(), 'b', 240, { entwicklung: 5, kapital: 0, rente: 900 }, HEUTE)).toBeNull();
  });
});

describe('Entscheidungshilfen', () => {
  const mit = (t: Partial<Betrieblich> = {}, rendite = 6) =>
    plan(t, [neuesDepot({ id: 'd', sparrate: 300, staende: stand(20000), einstand: 15000, rendite, kosten: 0.2 })]);
  it('Einmal oder monatlich: ab wie vielen Jahren die Rente mehr bringt', () => {
    const w = auszahlwege(mit({ gesamtrendite: 5, kosten: 1 }), 'b', 1, HEUTE)!;
    // Von Hand: Die feste Rente verliert höchstens 2 % Kaufkraft im Jahr, netto etwas weniger, weil die Steuergrenzen mitwachsen
    let summe = 0;
    let monate = 0;
    while (summe < w.einmal.einmalNetto && monate < 900) {
      summe += w.rente.monatlich / 1.02 ** (monate / 12);
      monate++;
    }
    expect(w.jahre!.ohneZins!).toBeLessThanOrEqual(monate / 12 + 0.1);
    expect(w.jahre!.ohneZins!).toBeGreaterThanOrEqual(w.einmal.einmalNetto / w.rente.monatlich / 12);
    expect(w.jahre!.angelegt === null || w.jahre!.angelegt > w.jahre!.ohneZins!).toBe(true);
    expect(w.jahre!.rendite).toBeCloseTo(5.8, 6);
  });
  it('Mehr oder weniger: nennt die Depot-Rendite, bei der beides gleich viel bringt', () => {
    const l = lohntSich(mit({ gesamtrendite: 5, kosten: 1 }), 'b', 1, HEUTE)!;
    expect(l.vertragRendite).toBeCloseTo(4, 6);
    expect(l.depotRendite).toBeCloseTo(5.8, 6);
    expect(l.gleichBei!).toBeGreaterThan(1);
    expect(l.gleichBei!).toBeLessThan(6);
    // Die Grenze stimmt: Ein Depot mit einem Punkt mehr schlägt den Vertrag, mit einem Punkt weniger verliert es
    const bei = (nachKosten: number) =>
      lohntSich(mit({ gesamtrendite: 5, kosten: 1 }, nachKosten + 0.2), 'b', 1, HEUTE)!.zeilen.find(
        x => x.beitrag === 200,
      )!;
    expect(bei(l.gleichBei! + 1).imDepot).toBeGreaterThan(bei(l.gleichBei! + 1).imVertrag);
    expect(bei(l.gleichBei! - 1).imVertrag).toBeGreaterThan(bei(l.gleichBei! - 1).imDepot);
  });
  it('mit doppeltem Zuschuss und gleicher Rendite lohnt sich der Vertrag', () => {
    const l = lohntSich(mit({ gesamtrendite: 6, kosten: 0.2, zuschuss: 200 }), 'b', 1, HEUTE)!;
    expect(l.bis).not.toBeNull();
    expect(l.gleichBei!).toBeGreaterThan(l.depotRendite);
  });
});

it('Ältere Sicherungen: „bei mir“ wird zu drei Jahren, neue Felder überstehen Sichern und Laden', async () => {
  const p = plan({ gesamtrendite: 4.5, mindestrente: 330, garantiekapital: 110000 });
  expect((await importiere(await exportiere(p))).vorsorgen[1]).toMatchObject({
    gesamtrendite: 4.5,
    mindestrente: 330,
    garantiekapital: 110000,
  });
  const alt = JSON.parse(await exportiere(p));
  delete alt.plan.vorsorgen[0].erziehungsjahre;
  alt.plan.vorsorgen[0].erziehungszeiten = 'ich';
  alt.plan.simulationen[0].vorsorgen = { g: { erziehungszeiten: 'ich' } };
  const neu = await importiere(JSON.stringify(alt));
  expect(neu.vorsorgen[0]).toMatchObject({ erziehungsjahre: 3 });
  expect(neu.simulationen[0]!.vorsorgen.g).toMatchObject({ erziehungsjahre: 3 });
});
