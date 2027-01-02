// Riester-Verträge und das Altersvorsorgedepot: übertragen, daneben behalten, beides vergleichen. Die Zahlen sind von Hand gerechnet.
import { describe, expect, it } from 'vitest';
import {
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Avd,
  type Ich,
  type Plan,
  type Riester,
  type Vorsorge,
} from '../src/daten/modell';
import { rechne, riesterVergleich } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

// Wird im Januar 2059 67: Von Januar 2027 bis Dezember 2058 sind es genau 32 Jahre
const ich = (t: Partial<Ich> = {}) =>
  neuesIch({ geburtsdatum: '1992-01-01', brutto: 4000, kinder: 0, inflation: 0, ...t });
const plan = (vorsorgen: Vorsorge[], i: Partial<Ich> = {}): Plan => planMit({ ich: ich(i), vorsorgen });
const r = (p: Plan, heute = HEUTE) => rechne(p, 'aktuell', 1, heute);
const riester = (t: Partial<Riester> = {}) =>
  neuesRiester({ id: 'r', verwendung: 'ruhen', rendite: 0, kosten: 0, rentenfaktor: 30, ...t });
const avd = (t: Partial<Avd> = {}) => neuesAvd({ id: 'a', beitrag: 0, rendite: 0, kosten: 0, beginn: 67, ...t });
const zeile = (e: ReturnType<typeof r>, jahr: number, id: string) =>
  e.jahre.find(j => j.jahr === jahr)!.posten.find(p => p.id === id)!;

describe('Übertrag ins Altersvorsorgedepot', () => {
  // Aus der Jahresmitteilung reicht das gebildete Kapital mit seinem Datum (§ 92 Nr. 5 EStG)
  const mitteilung = neuesRiester({
    id: 'r',
    verwendung: 'uebertragen',
    staende: [{ betrag: 20000, am: '2025-12-27' }],
  });
  it('Guthaben und Datum reichen: bis heute 1,7 %, dann 300 € Kosten, ab da die Rendite des Depots', () => {
    const e = r(plan([mitteilung, avd({ staende: stand(5000), rendite: 6, kosten: 0.5 })]));
    expect(e.posten.map(p => p.id)).toEqual(['a']);
    expect(e.posten[0]!.kapital).toBeCloseTo((20000 * 1.017 - 300 + 5000) * 1.055 ** 32, 3);
  });
  it('zählt wie eigenes Guthaben: keine Zulage darauf, kein Steuervorteil, voll steuerpflichtig', () => {
    const mit = r(plan([mitteilung, avd({ beitrag: 150, staende: stand(5000), rendite: 6 })]));
    const ohne = r(plan([avd({ beitrag: 150, staende: stand(5000 + 20000 * 1.017 - 300), rendite: 6 })]));
    for (const j of ohne.jahre) {
      const a = mit.jahre.find(x => x.jahr === j.jahr)!.posten.find(p => p.id === 'a')!;
      const b = j.posten.find(p => p.id === 'a')!;
      for (const k of ['stand', 'zulage', 'brutto', 'netto', 'steuer'] as const) expect(a[k]).toBeCloseTo(b[k], 6);
    }
  });
  it('der alte Beginn hält die Beiträge ins AVD nicht auf, auch ohne gesetzliche Rente', () => {
    const e = r(plan([neuesRiester({ ...mitteilung, beginn: 62 }), avd({ beitrag: 100 })]));
    expect(zeile(e, 2058, 'a').einzahlung).toBe(1200);
  });
  it('bei mehreren Verträgen kostet jeder Übertrag', () => {
    const zwei = [1, 2].map(n => neuesRiester({ ...mitteilung, id: `r${n}`, staende: stand(1000) }));
    expect(r(plan([...zwei, avd()])).posten[0]!.kapital).toBeCloseTo(2 * 700, 6);
  });
});

describe('Garantien aus der Jahresmitteilung', () => {
  const posten = (t: Partial<Riester>) => r(plan([riester(t)])).posten[0]!;
  it('Beiträge und Zulagen sind zum Beginn sicher, getrennt oder zusammen eingetragen', () => {
    const getrennt = posten({ staende: stand(8000), eingezahlt: 7500, zulagen: 1500 });
    expect(getrennt.kapitalGarantiert).toBe(9000);
    expect(getrennt.brutto).toBeCloseTo(0.9 * 30, 9);
    expect(posten({ staende: stand(8000), eingezahlt: 9000 }).brutto).toBeCloseTo(getrennt.brutto, 9);
  });
  it('liegt das Guthaben darüber, ist trotzdem nur die Summe der Einzahlungen sicher', () => {
    const p = posten({ staende: stand(12000), eingezahlt: 7500, zulagen: 1500 });
    expect(p.kapitalGarantiert).toBe(9000);
    expect(p.garantiert).toBeCloseTo(27, 9);
    expect(p.brutto).toBeCloseTo(36, 9);
  });
  it('die garantierte Rente ist die Untergrenze', () => {
    const p = posten({ staende: stand(8000), eingezahlt: 9000, rentenfaktor: 20, garantierteRente: 27 });
    expect(p.garantiert).toBeCloseTo(27, 9);
    expect(p.brutto).toBeCloseTo(27, 9);
    const hoch = posten({ staende: stand(20000), eingezahlt: 9000, rentenfaktor: 20, garantierteRente: 27 });
    expect(hoch.brutto).toBeCloseTo(40, 9);
  });
  it('weitere Beiträge erhöhen sie im selben Verhältnis', () => {
    // 27 € auf 9.000 € sind 30 € je 10.000 €. Dazu kommen 32 Jahre mit je 1.200 €.
    const p = posten({
      verwendung: 'behalten',
      beitrag: 100,
      staende: stand(9000),
      eingezahlt: 9000,
      rentenfaktor: 20,
      garantierteRente: 27,
    });
    expect(p.garantiert).toBeCloseTo(((9000 + 32 * 1200) / 1e4) * 30, 6);
  });
  it('was seit der Mitteilung eingezahlt wurde, ist auch sicher', () => {
    // Ein Jahr alt: 12 Monate mit 100 € und 15 € Zulage, danach noch 32 Jahre
    const p = posten({
      verwendung: 'behalten',
      beitrag: 100,
      zulageImJahr: 180,
      staende: [{ betrag: 5000, am: '2025-12-27' }],
      eingezahlt: 9000,
    });
    expect(p.kapitalGarantiert).toBeCloseTo(9000 + 33 * 12 * 115, 6);
  });
  it('sie zählt zum sicheren Teil, eine nur angenommene Rente nicht', () => {
    const sicher = (t: Partial<Riester>) => posten({ staende: stand(20000), rentenfaktor: 20, ...t }).sicher;
    expect(sicher({ eingezahlt: 9000, garantierteRente: 27 })).toBeCloseTo(27, 6);
    expect(sicher({ eingezahlt: 9000 })).toBe(0);
    expect(sicher({ eingezahlt: 9000, garantierteRente: 27, verwendung: 'uebertragen' })).toBe(0);
  });
  it('ohne Summe der Einzahlungen gilt sie für das Guthaben', () =>
    expect(posten({ staende: stand(8000), rentenfaktor: 20, garantierteRente: 27 }).brutto).toBeCloseTo(27, 9));
});

describe('Ein Riester-Vertrag neben dem Altersvorsorgedepot (§ 52 Abs. 50a Satz 6 EStG)', () => {
  const behalten = (t: Partial<Riester> = {}) =>
    riester({ verwendung: 'behalten', beitrag: 100, zulageImJahr: 175, ...t });
  // Einzahlung samt Zulage im Riester-Vertrag und Zulage im AVD, für ein volles Jahr
  const jahr = (v: Vorsorge[], i: Partial<Ich> = {}, j = 2028) => {
    const e = r(plan(v, i));
    return [zeile(e, j, 'r').einzahlung, e.posten.some(p => p.id === 'a') ? zeile(e, j, 'a').zulage : null];
  };
  it('ohne AVD gilt die bisherige Zulage weiter', () => expect(jahr([behalten()])).toEqual([1200 + 175, null]));
  it('mit AVD gilt für beide die neue Förderung, zusammen auf höchstens 1.800 €', () => {
    // 50 % auf 360 € und 25 % auf 1.440 € sind 540 €, verteilt nach den Beiträgen (§ 87 Abs. 1 EStG)
    const [a, b] = jahr([behalten(), avd({ beitrag: 100 })]);
    expect(a).toBeCloseTo(1200 + 270, 9);
    expect(b).toBeCloseTo(270, 9);
    const [c, d] = jahr([behalten({ beitrag: 50 }), avd({ beitrag: 150 })]);
    expect(c).toBeCloseTo(600 + 135, 9);
    expect(d).toBeCloseTo(405, 9);
  });
  it('die Kinderzulage gibt es einmal', () => {
    const [a, b] = jahr([behalten(), avd({ beitrag: 100 })], { kinder: 1, alterJuengstes: 5 });
    expect(a).toBeCloseTo(1200 + 270 + 150, 9);
    expect(b).toBeCloseTo(270 + 150, 9);
  });
  it('der Mindestbeitrag von 120 € zählt über beide Verträge', () => {
    const [a, b] = jahr([behalten({ beitrag: 5 }), avd({ beitrag: 5 })]);
    expect(a).toBeCloseTo(60 + 30, 9);
    expect(b).toBeCloseTo(30, 9);
    expect(jahr([behalten({ beitrag: 0 }), avd({ beitrag: 5 })])).toEqual([0, 0]);
  });
  it('unter 120 € gibt es auch keine Kinderzulage', () =>
    expect(jahr([behalten({ beitrag: 4 }), avd({ beitrag: 5 })], { kinder: 2, alterJuengstes: 5 })).toEqual([48, 0]));
  it('nach dem Arbeitsende fließen weder Beiträge noch Zulagen, mit und ohne AVD', () => {
    expect(jahr([behalten()], { arbeitBis: 60 }, 2055)[0]).toBe(0);
    expect(jahr([behalten(), avd({ beitrag: 100 })], { arbeitBis: 60 }, 2055)).toEqual([0, 0]);
  });
  it('ruht der Riester-Vertrag, bekommt das AVD die ganze Zulage', () =>
    expect(jahr([behalten({ verwendung: 'ruhen' }), avd({ beitrag: 150 })])).toEqual([0, 540]));
  it('ein ausgeblendetes AVD ändert nichts', () =>
    expect(jahr([behalten(), avd({ beitrag: 100, aus: true })])[0]).toBe(1200 + 175));
  it('auch ein zweiter, übertragener Vertrag ist ein neuer Vertrag', () => {
    const e = r(plan([behalten(), riester({ id: 'u', verwendung: 'uebertragen', staende: stand(5000) })]));
    // 50 % auf 360 € und 25 % auf 840 €
    expect(zeile(e, 2028, 'r').einzahlung).toBeCloseTo(1200 + 390, 9);
  });
  it('vor 2027 gilt noch die bisherige Zulage', () => {
    const e = r(plan([behalten(), avd({ beitrag: 100 })]), '2026-06-15');
    expect(zeile(e, 2026, 'r').einzahlung).toBeCloseTo(6 * (100 + 175 / 12), 9);
    expect(zeile(e, 2027, 'r').einzahlung).toBeCloseTo(1200 + 270, 9);
  });
  it('streicht der Staat die Förderung, fällt sie in beiden Verträgen weg', () =>
    expect(jahr([behalten(), avd({ beitrag: 100 })], { avdFoerderungBis: 2030 }, 2031)).toEqual([1200, 0]));
  it('der Steuervorteil gilt nur für den Teil im AVD, der gefördert ist', () => {
    // 1.800 € im AVD neben 1.800 € im Riester-Vertrag: gefördert ist je die Hälfte, der Rest wird nur mit dem Gewinn besteuert
    const e = r(plan([behalten({ beitrag: 150 }), avd({ beitrag: 150, auszahlung: 'rente' })]));
    const x = e.posten.find(p => p.id === 'a')!;
    expect(x.kapital).toBeCloseTo(32 * (1800 + 270), 6);
    expect(zeile(e, 2028, 'a').zulage).toBeCloseTo(270, 9);
  });
});

describe('Steuervorteil auf laufende Riester-Beiträge (§ 10a EStG)', () => {
  // Bei 7.600 € brutto liegt das zu versteuernde Einkommen in der 42-%-Zone und noch unter der Grenze für den Soli
  const verdient = { brutto: 7600, gehaltPlus: 0, lohnPlus: 0 };
  const weiter = (t: Partial<Riester> = {}) =>
    riester({ verwendung: 'behalten', beitrag: 1925 / 12, zulageImJahr: 175, ...t });
  const depot = () => neuesDepot({ id: 'd', sparrate: 0 });
  const insDepot = (v: Vorsorge[], i: Partial<Ich> = {}) =>
    zeile(r(plan([...v, depot()], { ...verdient, ...i })), 2028, 'd').zufluss;
  it('42 % auf Beitrag und Zulage, abzüglich der Zulage, fließen ins Depot', () =>
    expect(insDepot([weiter()])).toBeCloseTo(0.42 * 2100 - 175, 0));
  it('mehr als 2.100 € im Jahr samt Zulage zählen nicht', () =>
    expect(insDepot([weiter({ beitrag: 250 })])).toBeCloseTo(0.42 * 2100 - 175, 0));
  it('hohe Kinderzulagen zehren ihn auf, weniger als nichts gibt es nicht', () => {
    expect(insDepot([weiter({ beitrag: 1325 / 12, zulageImJahr: 775 })])).toBeCloseTo(0.42 * 2100 - 775, 0);
    expect(insDepot([weiter({ beitrag: 100 / 12, zulageImJahr: 775 })])).toBe(0);
  });
  it('wer ihn ausgibt, legt nichts ins Depot', () => expect(insDepot([weiter({ erstattung: 'ausgeben' })])).toBe(0));
  it('ohne Zulage oder ohne weitere Beiträge gibt es keinen', () => {
    expect(insDepot([weiter({ zulageImJahr: 0 })])).toBe(0);
    expect(insDepot([weiter({ verwendung: 'ruhen' })])).toBe(0);
    expect(insDepot([weiter()], { arbeitBis: 35 })).toBe(0);
  });
  it('zwei Verträge teilen sich den Höchstbetrag, jeder mit seiner Wahl', () => {
    const halb = { beitrag: 1925 / 24, zulageImJahr: 87.5 };
    expect(insDepot([weiter(halb), weiter({ ...halb, id: 'r2' })])).toBeCloseTo(0.42 * 2100 - 175, 0);
    expect(insDepot([weiter(halb), weiter({ ...halb, id: 'r2', erstattung: 'ausgeben' })])).toBeCloseTo(
      (0.42 * 2100 - 175) / 2,
      0,
    );
  });
  it('neben dem AVD gilt der neue Höchstbetrag für beide zusammen: 1.800 € und die Zulage', () => {
    const je = { beitrag: 75, erstattung: 'depot' } as const;
    const ganz = 0.42 * (1800 + 540) - 540;
    expect(insDepot([weiter(je), avd(je)])).toBeCloseTo(ganz, 0);
    expect(insDepot([weiter(je), avd({ ...je, erstattung: 'ausgeben' })])).toBeCloseTo(ganz / 2, 0);
    expect(insDepot([weiter({ ...je, beitrag: 150 }), avd({ ...je, beitrag: 150 })])).toBeCloseTo(ganz, 0);
  });
  it('die Zeile des Vertrags nennt seinen Anteil, auch wenn er ausgegeben wird', () => {
    const e = r(plan([weiter({ erstattung: 'ausgeben' })], verdient));
    expect(zeile(e, 2028, 'r').steuervorteil).toBeCloseTo(0.42 * 2100 - 175, 0);
  });
  it('ohne Depot zählt er nicht mit, und die App sagt es', () => {
    const hinweis = /Steuervorteil/;
    expect(r(plan([weiter()], verdient)).hinweise.some(x => hinweis.test(x))).toBe(true);
    expect(r(plan([weiter(), depot()], verdient)).hinweise.some(x => hinweis.test(x))).toBe(false);
    expect(r(plan([weiter({ erstattung: 'ausgeben' })], verdient)).hinweise.some(x => hinweis.test(x))).toBe(false);
  });
});

describe('Ruhen lassen oder übertragen?', () => {
  // Ohne weitere Einkünfte fällt keine Steuer an. Ohne Depot zählt ein Jahr später 5 % weniger.
  const v = 1 / 1.05;
  const summe = (jahre: number) => Array.from({ length: jahre }, (_, k) => v ** k).reduce((a, b) => a + b, 0);
  it('Rente bis zum Lebensende gegen Auszahlplan bis 95, als gleich bleibender Betrag', () => {
    const p = plan([riester({ staende: stand(12000), wechselkosten: 240 }), avd({ planBis: 95 })]);
    const w = riesterVergleich(p, 'r', 1, HEUTE)!;
    expect(w.bisAlter).toBe(95);
    expect(w.ruhen.kapital).toBeCloseTo(12000, 6);
    expect(w.ruhen.monatlich).toBeCloseTo(36, 6);
    expect(w.ruhen.garantiert).toBeCloseTo(36, 6);
    expect(w.uebertragen.kapital).toBeCloseTo(11760, 6);
    // 28 Jahre Auszahlung, im 29. Jahr kommt nichts mehr
    expect(w.uebertragen.monatlich).toBeCloseTo((11760 / 28 / 12) * (summe(28) / summe(29)), 6);
    expect(w.uebertragen.garantiert).toBe(0);
  });
  it('nennt die Rendite, bei der beides gleich viel bringt', () => {
    const p = plan([riester({ staende: stand(12000), rendite: 2 }), avd({ rendite: 6, kosten: 0.5 })]);
    const w = riesterVergleich(p, 'r', 1, HEUTE)!;
    const gleich = riesterVergleich(
      plan([p.vorsorgen[0]!, avd({ rendite: w.gleichBei! + 0.5, kosten: 0.5 })]),
      'r',
      1,
      HEUTE,
    )!;
    expect(gleich.uebertragen.monatlich).toBeCloseTo(gleich.ruhen.monatlich, 0);
    expect(w.gleichBei).toBeGreaterThan(0);
    expect(w.gleichBei).toBeLessThan(5.5);
    expect(w.avdRendite).toBeCloseTo(5.5, 9);
  });
  it('was schon im AVD liegt, zählt beim Vergleich nicht mit', () => {
    // So wenig Geld, dass nie Steuern anfallen
    const alt = riester({ staende: stand(3000), rendite: 2 });
    const leer = riesterVergleich(plan([alt, avd({ rendite: 6 })]), 'r', 1, HEUTE)!;
    const voll = riesterVergleich(plan([alt, avd({ rendite: 6, staende: stand(1000), beitrag: 10 })]), 'r', 1, HEUTE)!;
    expect(voll.uebertragen.kapital).toBeCloseTo(leer.uebertragen.kapital, 4);
    expect(voll.uebertragen.monatlich).toBeCloseTo(leer.uebertragen.monatlich, 4);
    expect(voll.gleichBei).toBeCloseTo(leer.gleichBei!, 1);
  });
  it('ohne AVD entsteht eines mit Startwerten, und die jetzige Wahl ändert am Vergleich nichts', () => {
    const wege = (['ruhen', 'uebertragen', 'behalten'] as const).map(verwendung =>
      riesterVergleich(plan([riester({ verwendung, beitrag: 50, staende: stand(12000) })]), 'r', 1, HEUTE)!,
    );
    expect(wege[0]!.uebertragen.kapital).toBeCloseTo((12000 - 300) * 1.055 ** 32, 3);
    for (const w of wege) {
      expect(w.ruhen.monatlich).toBeCloseTo(wege[0]!.ruhen.monatlich, 6);
      expect(w.uebertragen.monatlich).toBeCloseTo(wege[0]!.uebertragen.monatlich, 6);
    }
  });
  it('sagt, welche Garantie beim Übertrag wegfällt', () => {
    const p = plan([riester({ staende: stand(8000), eingezahlt: 7500, zulagen: 1500 })]);
    expect(riesterVergleich(p, 'r', 1, HEUTE)!.garantie).toBe(9000);
  });
  it('gibt es ohne Guthaben oder Riester-Vertrag nicht', () => {
    expect(riesterVergleich(plan([riester()]), 'r', 1, HEUTE)).toBeNull();
    expect(riesterVergleich(plan([avd()]), 'a', 1, HEUTE)).toBeNull();
    expect(riesterVergleich(plan([riester({ staende: stand(12000), aus: true })]), 'r', 1, HEUTE)).toBeNull();
  });
});
