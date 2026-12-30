// Einzelne Rechenstellen von Hand nachgerechnet. Anlass war ein Probelauf mit absichtlich verfälschten Formeln.
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  planBisZu,
  type Avd,
  type Plan,
} from '../src/daten/modell';
import {
  altersText,
  besteAufteilung,
  gleichmaessig,
  grenzen,
  hochgerechnet,
  isoDatum,
  mitBeginn,
  nettoHeute,
  nettoKostenBav,
  rateAufbrauchen,
  rechne,
  spanne,
  vorschlaege,
  wirkungBav,
} from '../src/rechnung';
import { auftrag } from '../src/rechnung/auftrag';
import { istKinderlos, sozialabgaben } from '../src/rechnung/abgaben';
import { jahreswerte, weltAufbauen } from '../src/rechnung/annahmen';
import { laufe } from '../src/rechnung/schleife';
import { lage } from '../src/daten/welt';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan) => rechne(p, 'aktuell', 1, HEUTE);
const roh = (p: Plan) => laufe(auftrag(p, lage(p, 'aktuell'), p.entnahmen[0]!, HEUTE));
const ich = (t = {}) => neuesIch({ geburtsdatum: '1991-12-15', brutto: 4200, ...t });
// Tarif 2026 von Hand (§ 32a EStG)
const est = (x: number) => {
  x = Math.floor(x);
  if (x <= 12348) return 0;
  if (x <= 17799) {
    const y = (x - 12348) / 1e4;
    return (914.51 * y + 1400) * y;
  }
  if (x <= 69878) {
    const z = (x - 17799) / 1e4;
    return (173.1 * z + 2397) * z + 1034.87;
  }
  return 0.42 * x - 11135.63;
};

describe('Selbstständige', () => {
  it('zahlen Kranken- und Pflegekasse ganz selbst, sonst nichts', () => {
    // 4.000 € im Monat: 14,0 % ohne Krankengeld + 2,9 % + 3,6 %; der Beitrag mindert die Steuer, dazu 36 € Pauschale
    const beitrag = 48000 * (0.14 + 0.029 + 0.036);
    const netto = nettoHeute(neuesIch({ status: 'selbst', brutto: 4000, kinder: 1 }), neuerPlan(), 0, 2026);
    expect(Math.abs(netto - (48000 - beitrag - est(48000 - beitrag - 36)) / 12)).toBeLessThan(0.1);
  });
  it('kinderlos kommen 0,6 % dazu, mit vier Kindern 0,75 % weniger', () => {
    const n = (kinder: number) => {
      const b = 48000 * (0.14 + 0.029 + 0.036 + (kinder ? -0.0025 * Math.max(0, kinder - 1) : 0.006));
      return (48000 - b - est(48000 - b - 36)) / 12;
    };
    for (const k of [0, 2, 4])
      expect(
        Math.abs(nettoHeute(neuesIch({ status: 'selbst', brutto: 4000, kinder: k }), neuerPlan(), 0, 2026) - n(k)),
      ).toBeLessThan(0.1);
  });
});

describe('Riester', () => {
  const mitPause = (pause?: { ab: number; jahre: number; beitrag: number }) =>
    r(
      planMit({
        ich: ich({ geburtsdatum: '1991-07-01', arbeitBis: 60 }),
        vorsorgen: [
          neuesRiester({
            id: 'r',
            verwendung: 'behalten',
            beitrag: 100,
            zulageImJahr: 0,
            rendite: 0,
            kosten: 0,
            beginn: 67,
            pause,
          }),
        ],
      }),
    ).posten[0]!.kapitalGarantiert;
  it('Beitragspause: zwei Jahre ohne 100 € im Monat sind 2.400 € weniger', () =>
    expect(mitPause() - mitPause({ ab: 45, jahre: 2, beitrag: 0 })).toBeCloseTo(2400, 6));
  it('eine Pause nach dem Arbeitsende ändert nichts', () =>
    expect(mitPause({ ab: 60, jahre: 3, beitrag: 0 })).toBeCloseTo(mitPause(), 6));
  it('ins AVD übertragen, ohne eigenes AVD: wächst mit 5,5 % und zahlt bis 95', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neuesRiester({ id: 'r', verwendung: 'uebertragen', staende: stand(10000), wechselkosten: 300, beginn: 67 }),
        ],
      }),
    );
    // Januar 2027 bis Dezember 2058: 32 Jahre
    expect(e.posten[0]!.kapital).toBeCloseTo(9700 * 1.055 ** 32, 0);
    expect(e.posten[0]!.brutto).toBeCloseTo((9700 * 1.055 ** 32) / 28 / 12, 1);
  });
  it('zugesagt sind die Einzahlungen mal Rentenfaktor', () => {
    const x = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neuesRiester({
            id: 'r',
            verwendung: 'ruhen',
            staende: stand(8000),
            eingezahlt: 9000,
            rendite: 3,
            rentenfaktor: 30,
          }),
        ],
      }),
    ).posten[0]!;
    expect(x.garantiert).toBeCloseTo(27, 9);
    expect(x.kapitalGarantiert).toBe(9000);
    expect(x.kapital).toBeCloseTo(8000 * 1.03 ** 32, 4);
    expect(x.brutto).toBeCloseTo(((8000 * 1.03 ** 32) / 1e4) * 30, 6);
  });
  it('ein späterer Riester-Beginn verschiebt „alles läuft“, ein übertragener Vertrag nicht', () => {
    const p = (t: object) =>
      r(
        planMit({
          ich: ich(),
          vorsorgen: [
            neueGesetzliche({ id: 'g', beginn: 67 }),
            neuesRiester({ id: 'r', beginn: 70, staende: stand(5000), ...t }),
            neuesAvd({ id: 'a', beginn: 67 }),
          ],
        }),
      ).vollAlter;
    expect(p({ verwendung: 'ruhen' })).toBe(70);
    expect(p({ verwendung: 'behalten' })).toBe(70);
    expect(p({ verwendung: 'uebertragen' })).toBe(67);
  });
});

describe('Leitplanken', () => {
  const p = (t: object) =>
    r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1960-01-01', arbeitBis: 66 }),
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 0, kosten: 0, beginn: 67, staende: stand(400000), einstand: 400000 }),
        ],
        entnahmen: [neueEntnahme(1, { art: 'leitplanken', betrag: 1000, untergrenze: 500, obergrenze: 3000, ...t })],
      }),
    )
      .jahre.filter(j => j.posten[0]!.brutto > 0)
      .map(j => j.posten[0]!.brutto / j.preisindex);
  it('Obergrenze: Die Rate steigt mit dem Depot, aber nie darüber', () => {
    const x = p({ rendite: 9, obergrenze: 1300 });
    expect(x[0]).toBeCloseTo(1000, 6);
    expect(Math.max(...x)).toBeCloseTo(1300, 6);
    expect(Math.max(...p({ rendite: 9 }))).toBeGreaterThan(1500);
  });
  it('Untergrenze: Die Rate sinkt, aber nie darunter, solange Geld da ist', () => {
    const x = p({ rendite: 0, betrag: 1500, untergrenze: 1200 }).filter((_, i) => i < 12);
    expect(Math.min(...x)).toBeCloseTo(1200, 6);
    expect(Math.min(...p({ rendite: 0, betrag: 1500 }).filter((_, i) => i < 12))).toBeLessThan(1200);
  });
  it('Schritte von genau 10 %', () => {
    const x = p({ rendite: 9 });
    const s = x
      .slice(1)
      .map((v, i) => v / x[i]!)
      .filter(q => Math.abs(q - 1) > 1e-9);
    expect(s.length).toBeGreaterThan(1);
    for (const q of s) expect(q).toBeCloseTo(1.1, 9);
  });
});

describe('AVD: zwölf Jahre zählen ab dem ersten Beitrag', () => {
  const p = (ab: number) =>
    planMit({
      ich: ich({ ereignisse: [{ id: 'e', art: 'sparrate', ab, wert: 500, vorsorge: 'a', an: true }] }),
      vorsorgen: [neuesAvd({ id: 'a', beitrag: 0, kosten: 0, rendite: 6, erstattung: 'ausgeben', beginn: 67 })],
    });
  // Beginn 2059. Der Anteil des Gewinns ist bei 13 und 11 Jahren ähnlich, die Steuer darauf halb oder ganz
  const pflicht = (ab: number) => {
    const d = roh(p(ab)).detail.get('a')!;
    return d.steuerpflichtig / d.vollBrutto;
  };
  // „Alter“ zählt nach Kalenderjahr: ab 57 heißt ab 2048, bis 2059 also elf Jahre
  it('mit 14 Jahren Laufzeit weniger steuerpflichtig als mit 11', () =>
    expect(pflicht(54)).toBeLessThan(pflicht(57) - 0.05));
});

describe('Beste Aufteilung', () => {
  const p = planMit({
    vorsorgen: [
      neueBetriebliche({ id: 'b', eigen: 200, zuschuss: 50, staende: stand(3000) }),
      neuesAvd({ id: 'a', beitrag: 80 }),
      neuesDepot({ id: 'd', sparrate: 300, staende: stand(10000) }),
    ],
  });
  const b = besteAufteilung(p, 1, HEUTE)!;
  it('Aufwand: Sparrate + AVD + was die bAV netto kostet', () => {
    expect(b.budget).toBe(Math.round(300 + 80 + 200 * nettoKostenBav(p, 200, 2026)));
    expect(b.jetzt).toMatchObject({ depot: 300, avd: 80, bavEigen: 200, bavGesamt: 250 });
  });
  it('jede Aufteilung kostet gleich viel', () => {
    const f = nettoKostenBav(p, 200, 2026);
    for (const x of [b.beste, b.nurDepot])
      expect(Math.abs(x.depot + x.avd + x.bavEigen * f - b.budget)).toBeLessThan(3);
  });
});

describe('Betriebliche Altersvorsorge', () => {
  it('älterer Stand: 50 % Fonds mit 6 %, Rest 3 %, 1 % Kosten, dazu die Beiträge', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neueGesetzliche({ id: 'g' }),
        neueBetriebliche({
          id: 'b',
          eigen: 80,
          zuschuss: 20,
          kosten: 1,
          staende: [{ betrag: 10000, am: '2024-12-27' }],
        }),
      ],
    });
    expect(r(p).posten[1]!.standJetzt).toBeCloseTo(10000 * 1.035 ** 2 + 2400 * 1.035, 6); // 24 Beiträge, im Mittel ein Jahr verzinst
  });
  it('Beginn mit 63: erwarteter und zugesagter Rentenfaktor je Jahr 3 % niedriger', () => {
    const x = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueBetriebliche({
            id: 'b',
            eigen: 0,
            zuschuss: 0,
            beginn: 63,
            rentenfaktor: 30,
            rentenfaktorGarantiert: 20,
            garantie: 80,
            staende: stand(10000),
            fondsanteil: 0,
            renditeRest: 1,
            kosten: 1,
          }),
        ],
      }),
    ).posten[0]!;
    expect(x.brutto).toBeCloseTo(30 * 0.88, 9);
    expect(x.garantiert).toBeCloseTo(0.8 * 20 * 0.88, 9);
  });
});

describe('Arbeitslos', () => {
  const p = (status: 'angestellt' | 'alg', pause?: { ab: number; jahre: number; beitrag: number }) =>
    r(
      planMit({
        ich: ich({ status }),
        vorsorgen: [
          neueGesetzliche({ id: 'g', pauseAnteil: 80, ...(pause ? { pause } : {}) }),
          neuesAvd({ id: 'a' }),
          neuesDepot({ id: 'd', sparrate: 0 }),
        ],
      }),
    );
  const zufluss = (e: ReturnType<typeof r>, j: number) =>
    e.jahre.find(x => x.jahr === j)!.posten.find(q => q.id === 'd')!.zufluss;
  it('nach der Pause zählt wieder das volle Gehalt, auch für die Steuer', () => {
    const a = p('angestellt');
    const b = p('alg', { ab: 35, jahre: 2, beitrag: 0 });
    expect(zufluss(b, 2031)).toBeCloseTo(zufluss(a, 2031), 6);
    expect(zufluss(b, 2027)).toBe(0);
  });
});

describe('Formeln', () => {
  it('ohne Zins ist die Rate Kapital durch Monate', () => {
    expect(rateAufbrauchen(12000, 0, 12)).toBeCloseTo(1000, 9);
    expect(rateAufbrauchen(12000, 1e-12, 24)).toBeCloseTo(500, 6);
  });
  it('Hochrechnen: ein Jahr mit 12 %', () => {
    expect(hochgerechnet(100, 0, 0.12, 12)).toBeCloseTo(112, 9);
    expect(hochgerechnet(0, 10, 0.21, 24)).toBeCloseTo(240 * 1.21, 9);
  });
  it('Rentenreform, Jahrgang 1968: nach 35 Jahren frühestens mit 64, davor bleibt es bei 63', () => {
    const R = { abschlagLang35: 0.004, monateJeJahrgang: 0.6 };
    expect(grenzen(1968, R)).toMatchObject({ regel: 67, lang35: 64 });
    expect(grenzen(1967, R)).toMatchObject({ regel: 67, lang35: 63 });
  });
});

describe('Pause mit Arbeitslosengeld und zwei betrieblichen Verträgen', () => {
  it('80 % der Punkte vom Brutto ohne beide eigenen Anteile', () => {
    // Von 45 bis 47 zählen 80 % von (4.200 − 100 − 60) × 12 ÷ 51.944; der Brief hatte dafür 100 % gerechnet
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g', rente: 1700.8, pauseAnteil: 80, pause: { ab: 45, jahre: 2, beitrag: 0 } }),
          neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 0 }),
          neueBetriebliche({ id: 'c', eigen: 60, zuschuss: 0 }),
        ],
      }),
    );
    expect(e.rente!.punkte).toBeCloseTo(40 - (2 * 0.2 * 4040 * 12) / 51944, 6);
  });
});

describe('Beste Aufteilung, Grenzen', () => {
  const p = planMit({
    ich: ich({ brutto: 8000 }),
    vorsorgen: [
      neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 100, rentenfaktor: 45, kosten: 0 }),
      neuesDepot({ id: 'd', sparrate: 900, rendite: 1 }),
    ],
  });
  const b = besteAufteilung(p, 1, HEUTE)!;
  it('der eigene Anteil bleibt im beitragsfreien Rahmen (4 % der Beitragsgrenze), der Zuschuss kommt dazu', () => {
    expect(b.beste.bavEigen).toBeGreaterThan(280);
    expect(b.beste.bavEigen).toBeLessThanOrEqual((101400 * 0.04) / 12 + 5);
    expect(b.beste.bavGesamt).toBe(b.beste.bavEigen * 2);
  });
  it('der Zuschuss wächst im selben Verhältnis mit', () => {
    const q = planMit({
      ich: ich({ brutto: 8000 }),
      vorsorgen: [
        neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 50, rentenfaktor: 45, kosten: 0 }),
        neuesDepot({ id: 'd', sparrate: 900, rendite: 1 }),
      ],
    });
    const x = besteAufteilung(q, 1, HEUTE)!.beste;
    expect(x.bavEigen).toBeGreaterThan(0);
    expect(x.bavGesamt).toBe(x.bavEigen + Math.round(x.bavEigen * 0.5));
  });
});

describe('Vergleich über die ganze Rentenzeit', () => {
  it('gleichwertiger Betrag: Netto je Jahr mit der realen Rendite des Depots abgezinst, bis 95', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 1500 }),
        neuesDepot({ id: 'd', sparrate: 200, rendite: 7, kosten: 0.5 }),
      ],
      entnahmen: [neueEntnahme(1, { bis: 88 })],
    });
    const e = r({ ...p, entnahmen: [neueEntnahme(1, { bis: 95 })] });
    const v = 1.02 / 1.065;
    const j0 = e.jahre.find(j => j.preisindex === e.preisindex)!.jahr;
    let wert = 0;
    let faktor = 0;
    for (const j of e.jahre.filter(x => x.jahr >= j0 && x.alter <= 95)) {
      wert += (j.netto / j.preisindex) * v ** (j.jahr - j0);
      faktor += v ** (j.jahr - j0);
    }
    expect(besteAufteilung(p, 1, HEUTE)!.jetzt.netto).toBeCloseTo(wert / faktor, 6);
  });
  it('Auszahlplan: jedes Jahr Guthaben durch restliche Monate, wie es § 1 Abs. 1 Satz 1 Nr. 4 b AltZertG vorschreibt', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [neuesAvd({ id: 'a', beginn: 67, planBis: 95, kosten: 0, erstattung: 'ausgeben' })],
      }),
    );
    const j = e.jahre.filter(x => x.alter >= 69 && x.alter < 94);
    // Guthaben × 1,06 abzüglich der Raten, geteilt durch zwölf Monate weniger: Die Rate wächst mit der Rendite
    for (let i = 1; i < j.length; i++) {
      const q = j[i]!.posten[0]!.brutto / j[i - 1]!.posten[0]!.brutto;
      expect(q).toBeGreaterThan(1.055);
      expect(q).toBeLessThan(1.09);
    }
  });
  it('jede Welt gleichmäßig verteilt: wie bei der besten Aufteilung, eine Simulation ab ihrem eigenen Beginn', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 1500 }),
        neuesDepot({ id: 'd', sparrate: 200, rendite: 7, kosten: 0.5 }),
      ],
      entnahmen: [neueEntnahme(1, { bis: 100 })],
      simulationen: [
        { id: 'A', ich: {}, vorsorgen: {}, dazu: [neuesAvd({ id: 'a', beitrag: 150 })] },
        { id: 'B', ich: {}, vorsorgen: { g: { beginn: 70 }, d: { beginn: 70 } }, dazu: [] },
      ],
    });
    expect(gleichmaessig(p, 'aktuell', 1, HEUTE).netto).toBeCloseTo(besteAufteilung(p, 1, HEUTE)!.jetzt.netto, 6);
    expect(gleichmaessig(p, 'aktuell', 1, HEUTE).bis).toBe(100);
    // Der Auszahlplan beginnt niedrig: im ersten Jahr weniger, als er über die ganze Rente wert ist
    const a = rechne(p, 'A', 1, HEUTE);
    const erst = a.nettoImMonat / a.preisindex;
    const hoch = Math.max(...a.jahre.map(j => j.netto / j.preisindex));
    const g = gleichmaessig(p, 'A', 1, HEUTE).netto;
    expect(g).toBeGreaterThan(erst);
    expect(g).toBeLessThan(hoch);
    // Von Hand nachgerechnet, ab dem Jahr, in dem bei B alles läuft
    const b = rechne(p, 'B', 1, HEUTE);
    const v = 1.02 / 1.065;
    const j0 = b.jahre.find(j => j.preisindex === b.preisindex)!.jahr;
    expect(b.vollAlter).toBeGreaterThanOrEqual(70);
    let wert = 0;
    let faktor = 0;
    for (const j of b.jahre.filter(x => x.jahr >= j0 && x.alter <= 100)) {
      wert += (j.netto / j.preisindex) * v ** (j.jahr - j0);
      faktor += v ** (j.jahr - j0);
    }
    expect(gleichmaessig(p, 'B', 1, HEUTE).netto).toBeCloseTo(wert / faktor, 6);
  });
  it('neue Auszahlpläne reichen so weit wie das Depot, mindestens bis 95, höchstens bis 105', () => {
    for (const [bis, soll] of [
      [80, 95],
      [95, 95],
      [100, 100],
      [110, 105],
    ] as const) {
      const p = planMit({ ich: ich({ wunsch: 3000 }), entnahmen: [neueEntnahme(1), neueEntnahme(2, { bis })] });
      expect((vorschlaege(p, 2, HEUTE).find(x => x.id === 'avd')!.aenderung.dazu[0] as Avd).planBis).toBe(soll);
      expect(planBisZu(bis)).toBe(soll);
    }
  });
  it('bringt das Depot weniger als die Inflation, wird nicht aufgezinst', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 1500 }),
        neuesDepot({ id: 'd', sparrate: 200, rendite: 0, kosten: 0.5 }),
      ],
    });
    const e = r(p);
    const z = e.jahre.filter(x => x.preisindex >= e.preisindex && x.alter <= 95).map(j => j.netto / j.preisindex);
    expect(besteAufteilung(p, 1, HEUTE)!.jetzt.netto).toBeCloseTo(z.reduce((a, b) => a + b, 0) / z.length, 6);
  });
});

describe('Jahr für Jahr', () => {
  it('Stand vorher + Zugänge + Rendite − Kosten − Auszahlung − Steuern = Stand nachher, auch bei hohen Steuern', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neuesDepot({
          id: 'd',
          sparrate: 0,
          ausschuettend: true,
          rendite: 6,
          kosten: 1,
          staende: stand(900000),
          einstand: 100000,
        }),
      ],
    });
    const e = r(p);
    let vor = 900000;
    for (const j of e.jahre.filter(x => x.alter < 66)) {
      const q = j.posten[0]!;
      expect(vor + q.einzahlung + q.zufluss + q.rendite - q.kosten - q.auszahlung - q.steuerJahr).toBeCloseTo(
        q.stand,
        4,
      );
      expect(Math.abs(q.rendite / ((vor + q.stand) / 2) - 0.06)).toBeLessThan(0.002);
      vor = q.stand; // 6 % vor Kosten, die Steuer steckt nicht in der Rendite
    }
  });
  it('Alter in Worten', () => {
    expect(altersText(67)).toBe('67');
    expect(altersText(66 + 10 / 12)).toBe('66 Jahren und 10 Monaten');
    expect(altersText(66 + 11 / 12)).toBe('66 Jahren und 11 Monaten');
    expect(altersText(65 + 1 / 12)).toBe('65 Jahren und 1 Monat');
  });
});

describe('Private Krankenkasse und Steuer bei laufender Rente', () => {
  const rentner = (t: object, rente = 2000) =>
    planMit({
      ich: neuesIch({ geburtsdatum: '1955-03-14', kinder: 1, ...t }),
      vorsorgen: [neueGesetzliche({ id: 'g', rente, beginn: 66 })],
    });
  it('eigener Beitrag abzüglich des halben allgemeinen Beitrags auf die Rente', () => {
    const e = r(rentner({ kvAlter: 'privat', pkvBeitrag: 600 }));
    const j = e.jahre[0]!; // 2027, gerechnet ab Januar: im Mittel ein halbes Jahr Inflation
    expect(j.posten[0]!.krankenkasse).toBeCloseTo(600 * 1.02 ** 0.5 - (j.posten[0]!.brutto * (0.146 + 0.029)) / 2, 6);
  });
  it('beginnt die Rechnung mitten im Jahr, gilt der Steuersatz des ganzen Jahres', () => {
    // Beginn 2021: 81 % steuerpflichtig. Juni bis Dezember 2026, gerechnet wird aufs Jahr
    const e = rechne(rentner({}, 3000), 'aktuell', 1, '2026-05-31');
    const q = e.jahre[0]!.posten[0]!;
    const m = 7;
    const frei = 3000 * 12 * 0.19;
    const jahr = ((q.brutto * m - (frei * m) / 12 - q.krankenkasse * m) * 12) / m - 102 - 36;
    expect(Math.abs(q.steuer * 12 - est(jahr))).toBeLessThan(1);
  });
});

describe('Sicherer Teil und Entnahme', () => {
  it('sicher ist an der bAV der Anteil der zugesagten Rente am Netto', () => {
    const x = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g' }),
          neueBetriebliche({ id: 'b', eigen: 300, zuschuss: 100, staende: stand(20000) }),
        ],
      }),
    ).posten[1]!;
    expect(x.sicher).toBeCloseTo((x.netto * x.garantiert) / x.brutto, 9);
    expect(x.sicher).toBeLessThan(x.netto * 0.8);
  });
  it('mit Einmalentnahme: Die Jahresrechnung geht auf, niedrigste und höchste Rate sind gleich, wenn keine Steuer anfällt', () => {
    const e = r(
      planMit({
        ich: ich({ inflation: 0 }),
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 0, rendite: 0, kosten: 0, staende: stand(120000), einstand: 120000 }),
        ],
        entnahmen: [neueEntnahme(1, { einmal: 8000, bis: 95 })],
      }),
    );
    const beginn = e.jahre.find(j => j.posten[0]!.auszahlung > 0)!;
    // 112.000 € auf 28 Jahre: 333,33 € im Monat
    expect(beginn.posten[0]!.auszahlung).toBeCloseTo(8000 + 112000 / 28, 6);
    expect(beginn.posten[0]!.stand).toBeCloseTo((112000 * 27) / 28, 6);
    expect(e.entnahme!.niedrigste).toBeCloseTo(1000 / 3, 6);
    expect(e.entnahme!.hoechste).toBeCloseTo(1000 / 3, 6);
    expect(e.entnahme!.aufEinmal).toMatchObject({ steuer: 0 });
    expect(e.entnahme!.aufEinmal.netto).toBeCloseTo(120000, 6);
  });
  it('Datum in der eigenen Zeitzone, auch kurz nach Mitternacht', () =>
    expect(isoDatum({ getTime: () => Date.UTC(2026, 11, 31, 23, 30), getTimezoneOffset: () => -60 } as Date)).toBe(
      '2027-01-01',
    ));
});

describe('Summen und Bänder', () => {
  const p = planMit({
    ich: ich(),
    vorsorgen: [
      neueBetriebliche({ id: 'b', beginn: 65, staende: stand(20000) }),
      neuesDepot({ id: 'd', beginn: 67, staende: stand(30000), einstand: 30000 }),
      neuesAvd({ id: 'a', beginn: 66 }),
    ],
  });
  it('Kapital ist die Summe der Guthaben zum jeweiligen Beginn, in Preisen desselben Jahres', () => {
    const e = r(p);
    expect(e.kapital / e.preisindex).toBeCloseTo(
      e.posten.reduce((s, x) => s + x.kapital / x.kapitalIndex, 0),
      6,
    );
    expect(e.kapital).toBeGreaterThan(Math.max(...e.posten.map(x => x.kapital)));
  });
  it('Band zum Beginn: umfasst die erwartete Summe der Guthaben', () => {
    const e = r(p);
    const k = spanne(p, 'aktuell', 1, HEUTE, 200).kapitalBeginn;
    const m = e.kapital / e.preisindex;
    expect(k.unten).toBeLessThan(m);
    expect(k.oben).toBeGreaterThan(m);
    expect(k.unten).toBeGreaterThan(m * 0.3);
  });
  it('das Depotband enthält nur Depots und liegt um den erwarteten Stand', () => {
    const e = r(p);
    const s = spanne(p, 'aktuell', 1, HEUTE, 200);
    const i = e.jahre.findIndex(j => j.alter === 60);
    const d = e.jahre[i]!.posten.find(x => x.id === 'd')!.stand;
    expect(s.depot[i]!.unten).toBeGreaterThan(0);
    expect(s.depot[i]!.unten).toBeLessThan(d);
    expect(s.depot[i]!.oben).toBeGreaterThan(d);
    expect(s.kapital[i]!.unten).toBeGreaterThan(s.depot[i]!.unten);
  });
});

describe('AVD, kurze Laufzeit', () => {
  it('die Hälfte gilt, sobald zwölf Jahre voll sind, auch während der Auszahlung', () => {
    // Geboren Dezember 1964, Beginn Januar 2032 mit fünf Jahren Laufzeit. Ab 2039 sind zwölf Jahre voll.
    const e = roh(
      planMit({
        ich: neuesIch({ geburtsdatum: '1964-12-15', brutto: 4200, inflation: 0, steuergrenzenWachsen: true }),
        vorsorgen: [
          neueGesetzliche({ id: 'g', rente: 2500, rentenPlus: null }),
          neuesAvd({ id: 'a', beitrag: 570, rendite: 6, kosten: 0, erstattung: 'ausgeben' }),
        ],
      }),
    );
    const quote = (j: number) => {
      const q = e.jahre.find(x => x.jahr === j)!.posten.find(x => x.id === 'a')!;
      return q.steuer / q.brutto;
    };
    expect(quote(2039)).toBeLessThan(quote(2038) * 0.97);
    expect(quote(2038)).toBeGreaterThan(quote(2037) * 0.98);
  });
});

describe('Einmalige Einzahlungen', () => {
  const p = (d: object, i = {}) =>
    r(
      planMit({
        ich: ich(i),
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 0, rendite: 0, kosten: 0, staende: stand(1000), einstand: 1000, ...d }),
          neuesDepot({ id: 'e', sparrate: 0, rendite: 0, kosten: 0, staende: stand(500), einstand: 500 }),
        ],
      }),
    );
  it('„Einmalig dazu“ zählt sofort und als eigene Einzahlung', () => {
    const x = p({ einmalig: 4000 });
    expect(x.posten[0]!.kapital).toBeCloseTo(5000, 6);
    expect(x.posten[0]!.standJetzt).toBeCloseTo(1000, 6);
    expect(x.entnahme!.aufEinmal.steuer).toBeCloseTo(0, 9);
  });
  it('Ereignis: genau einmal, nur im gewählten Jahr und nur in diesen Vertrag', () => {
    const e = p({}, { ereignisse: [{ id: 'x', art: 'einmalzahlung', ab: 50, wert: 700, vorsorge: 'd', an: true }] });
    const bei = (id: string, a: number) => e.jahre.find(j => j.alter === a)!.posten.find(q => q.id === id)!.stand;
    expect([bei('d', 49), bei('d', 50), bei('d', 51), bei('e', 51)].map(Math.round)).toEqual([1000, 1700, 1700, 500]);
  });
});

describe('Versicherungsjahre, spätere Rente, Rendite in der Entnahme', () => {
  const p = (t: object) =>
    r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', versicherungsjahre: 14, ...t })] })).rente!
      .versicherungsjahre;
  it('eine Pause ohne Beiträge zählt nicht mit, eine mit Arbeitslosengeld schon', () => {
    expect(p({})).toBeCloseTo(14 + 32, 9);
    expect(p({ pause: { ab: 45, jahre: 5, beitrag: 0 } })).toBeCloseTo(14 + 27, 9);
    expect(p({ pauseAnteil: 80, pause: { ab: 45, jahre: 5, beitrag: 0 } })).toBeCloseTo(14 + 32, 9);
  });
  it('Vorschlag „später“: drei Jahre, höchstens bis 70', () => {
    const v = (beginn: number) =>
      vorschlaege(
        planMit({
          ich: ich({ wunsch: 5000 }),
          vorsorgen: [neueGesetzliche({ id: 'g', beginn, versicherungsjahre: 14 }), neuesDepot({ id: 'd', beginn })],
        }),
        1,
        HEUTE,
      ).find(x => x.id === 'spaeter')!;
    expect(v(65).aenderung.vorsorgen).toEqual({ g: { beginn: 68 }, d: { beginn: 68 } });
    expect(v(68).aenderung.vorsorgen).toEqual({ g: { beginn: 70 }, d: { beginn: 70 } });
    expect(v(65).text).toBe('Alles erst ab 68 statt ab 65');
  });
  it('auch während der Entnahme steht in der Jahresrechnung die echte Rendite, trotz Steuern', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 6,
            kosten: 1,
            beginn: 60,
            staende: stand(500000),
            einstand: 50000,
          }),
        ],
      }),
    );
    let vor = 0;
    for (const j of e.jahre) {
      const q = j.posten[0]!;
      if (j.alter > 60 && j.alter < 85) expect(Math.abs(q.rendite / ((vor + q.stand) / 2) - 0.06)).toBeLessThan(0.002);
      vor = q.stand;
    }
  });
});

describe('Abgaben und Einmalbeträge im Einzelnen', () => {
  it('Angestellte: abgezogen und steuerlich abziehbar (§ 10 Abs. 1 Nr. 3 EStG: ohne 4 % für das Krankengeld, ohne Arbeitslosenversicherung)', () => {
    const i = neuesIch({ kinder: 1, brutto: 4000 });
    const w = weltAufbauen(i, neuerPlan().gesetz);
    const s = sozialabgaben(w.K, jahreswerte(w, 2027), i, w.werte, 48000);
    expect(s.gesamt).toBeCloseTo(48000 * (0.0875 + 0.018 + 0.093 + 0.013), 6);
    expect(s.abziehbar).toBeCloseTo(48000 * (0.0875 * 0.96 + 0.018 + 0.093), 6);
    const sachsen = neuesIch({ kinder: 0, bundesland: 'Sachsen' });
    expect(sozialabgaben(w.K, jahreswerte(w, 2027), sachsen, w.werte, 48000).gesamt).toBeCloseTo(
      48000 * (0.0875 + 0.018 + 0.005 + 0.006 + 0.093 + 0.013),
      6,
    );
  });
  it('Riester: Kosten gehen auch in den kommenden Jahren von der Rendite ab', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [neuesRiester({ id: 'r', rendite: 3, kosten: 1, staende: stand(10000), beginn: 67 })],
      }),
    );
    expect(e.jahre.find(j => j.jahr === 2037)!.posten[0]!.stand).toBeCloseTo(10000 * 1.02 ** 11, 4);
  });
  it('Riester mit älterem Stand: Kosten gehen von der Rendite ab', () =>
    expect(
      r(
        planMit({
          ich: ich(),
          vorsorgen: [neuesRiester({ id: 'r', rendite: 3, kosten: 1, staende: [{ betrag: 10000, am: '2024-12-27' }] })],
        }),
      ).posten[0]!.standJetzt,
    ).toBeCloseTo(10404, 6));
  it('zwei Einmalbeträge im selben Jahr: gemeinsam versteuert, Abzüge nach Größe verteilt', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g' }),
          neueBetriebliche({ id: 'b', eigen: 0, zuschuss: 0, auszahlung: 'kapital', staende: stand(30000) }),
          neueBetriebliche({ id: 'c', eigen: 0, zuschuss: 0, auszahlung: 'kapital', staende: stand(10000) }),
        ],
      }),
    );
    const [b, c] = e.einmalig as [(typeof e.einmalig)[number], (typeof e.einmalig)[number]];
    expect(e.einmalig).toHaveLength(2);
    expect(b.brutto / c.brutto).toBeCloseTo(3, 9);
    expect(b.steuer / c.steuer).toBeCloseTo(3, 9);
    expect(b.krankenkasse / c.krankenkasse).toBeCloseTo(3, 9);
    const eins = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g' }),
          neueBetriebliche({ id: 'b', eigen: 0, zuschuss: 0, auszahlung: 'kapital', staende: stand(40000) }),
        ],
      }),
    ).einmalig[0]!;
    expect(b.steuer + c.steuer).toBeCloseTo(eins.steuer, 4);
    expect(b.krankenkasse + c.krankenkasse).toBeCloseTo(eins.krankenkasse, 4);
  });
  it('Entgeltumwandlung: Die Rente sinkt um die Punkte auf den eigenen Anteil', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [neueGesetzliche({ id: 'g', rente: 1700.8 }), neueBetriebliche({ id: 'b', eigen: 160, zuschuss: 40 })],
    });
    const e = r(p);
    const g = e.posten[0]!;
    // Der Brief kennt die Umwandlung schon. Ohne sie wären es 32 Jahre × 1.920 € ÷ 51.944 € Punkte mehr
    expect(wirkungBav(p, 'b', HEUTE)!.renteWeniger).toBeCloseTo(
      ((g.brutto / e.preisindex) * ((32 * 1920) / 51944)) / 40,
      4,
    );
  });
});

describe('Gemeinsamer Beginn in Simulationen', () => {
  it('AVD vor 65 nur zusammen mit der gesetzlichen Rente, bAV ab 62', () => {
    const a = neuesAvd({ id: 'a' });
    const g = neueGesetzliche({ id: 'g' });
    const b = neueBetriebliche({ id: 'b' });
    const d = neuesDepot({ id: 'd' });
    expect(mitBeginn([a, b, d], 60)).toEqual({ a: { beginn: 65 }, b: { beginn: 62 }, d: { beginn: 60 } });
    expect(mitBeginn([g, a], 63)).toEqual({ g: { beginn: 63 }, a: { beginn: 63 } });
    expect(mitBeginn([a, d], 74)).toEqual({ a: { beginn: 70 }, d: { beginn: 74 } });
  });
  it('geht die gesetzliche Rente mit 63 nicht, beginnt auch das AVD erst mit 65, mit Hinweis', () => {
    const p = (versicherungsjahre: number) =>
      r(
        planMit({
          ich: ich(),
          vorsorgen: [neueGesetzliche({ id: 'g', beginn: 63, versicherungsjahre }), neuesAvd({ id: 'a', beginn: 63 })],
        }),
      );
    expect(p(14).posten[1]!.beginn).toBe(63);
    expect(p(2).posten[1]!.beginn).toBe(65);
    expect(p(2).hinweise.join()).toContain('frühestens ab 65');
    expect(p(14).hinweise.join()).not.toContain('frühestens');
  });
});

describe('Barreserve', () => {
  const p = (e: object, d = {}, i = {}) =>
    r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1960-01-01', arbeitBis: 66, inflation: 0, ...i }),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 0,
            kosten: 0,
            beginn: 67,
            staende: stand(280000),
            einstand: 280000,
            ...d,
          }),
        ],
        entnahmen: [neueEntnahme(1, { barreserve: 2, ...e })],
      }),
    );
  const rate = (e: ReturnType<typeof p>, a: number) => e.jahre.find(j => j.alter === a)!.posten[0]!;
  it('ohne Zins ändert sie nichts: 280.000 € auf 336 Monate, am Ende ist alles weg', () => {
    const e = p({});
    expect(e.entnahme!.leerAlter).toBeNull();
    for (const a of [67, 80, 94]) expect(rate(e, a).brutto).toBeCloseTo(280000 / 336, 6);
    expect(rate(e, 94).stand).toBeCloseTo(0, 4);
  });
  it('mit Zins: Die letzten zwei Jahre kommen aus der Reserve, die Rate reicht genau bis 95', () => {
    // Barwert von 26 Jahresraten zur Jahresmitte mit 5 %, dazu zwei Jahresraten ohne Zins
    const e = p({}, { rendite: 5, einstand: 280000 });
    const bar = Array.from({ length: 26 }, (_, k) => 12 / 1.05 ** (k + 0.5)).reduce((a, b) => a + b, 0);
    expect(rate(e, 70).brutto).toBeCloseTo(280000 / (24 + bar), 2);
    expect(e.entnahme!.leerAlter).toBeNull();
    expect(rate(e, 94).stand).toBeLessThan(600);
  });
  it('im Crashjahr wird nichts verkauft, die Rate kommt aus der Reserve', () => {
    const ohne = p({ barreserve: 0, boerse: 'crash', crash: 40, crashAlter: 70 });
    const mit = p({ boerse: 'crash', crash: 40, crashAlter: 70 });
    const davor = rate(mit, 69).stand;
    // Vor dem Crash: 250.000 €, davon 20.000 € bar. Danach (230.000 × 0,6) + 10.000 €
    expect(davor).toBeCloseTo(250000, 4);
    expect(rate(mit, 70).stand).toBeCloseTo(230000 * 0.6 + 10000, 4);
    expect(rate(mit, 70).brutto).toBeCloseTo(280000 / 336, 6);
    expect(rate(mit, 70).stand).toBeGreaterThan(rate(ohne, 70).stand);
  });
  it('Kapital erhalten: Der Rest behält auch mit Reserve seine Kaufkraft', () => {
    const e = p({ art: 'erhalten' }, { rendite: 5 }, { inflation: 2 });
    const s = (a: number) =>
      (rate(e, a).stand -
        (rate(e, 70).brutto / e.jahre.find(j => j.alter === 70)!.preisindex) *
          24 *
          e.jahre.find(j => j.alter === 67)!.preisindex) /
      e.jahre.find(j => j.alter === a)!.preisindex;
    expect(Math.abs(s(93) / s(68) - 1)).toBeLessThan(0.02);
  });
});

describe('Arbeitszeit und mehrere Depots', () => {
  it('Teilzeit ab 50 halbiert die Punkte ab diesem Jahr', () => {
    // Alter nach Kalenderjahr: ab 50 heißt ab 2041, bis zum Beginn 2059 sind es 18 Jahre
    const e = r(
      planMit({
        ich: ich({ ereignisse: [{ id: 'x', art: 'arbeitszeit', ab: 50, wert: 50, an: true }] }),
        vorsorgen: [neueGesetzliche({ id: 'g', rente: 1700.8 })],
      }),
    );
    expect(e.rente!.punkte).toBeCloseTo(40 - (18 * 25200) / 51944, 6);
  });
  it('eine Einmalentnahme wird auf die Depots nach Größe verteilt', () => {
    const e = r(
      planMit({
        ich: ich({ inflation: 0 }),
        vorsorgen: [30000, 10000].map((b, k) =>
          neuesDepot({ id: `d${k}`, sparrate: 0, rendite: 0, kosten: 0, staende: stand(b), einstand: b }),
        ),
        entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 100, einmal: 4000 })],
      }),
    );
    const j = e.jahre.find(x => x.posten[0]!.auszahlung > 0)!;
    expect(j.posten.map(q => Math.round(q.auszahlung))).toEqual([3000 + 900, 1000 + 300]);
  });
});

describe('Das Depot geht genau auf', () => {
  it('die letzte Rate ist so hoch wie die erste, danach bleibt nichts übrig', () => {
    const e = r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1960-01-01', arbeitBis: 66, inflation: 0 }),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 5,
            kosten: 0,
            beginn: 67,
            staende: stand(280000),
            einstand: 280000,
          }),
        ],
      }),
    );
    const z = e.jahre.map(j => j.posten[0]!);
    expect(z[27]!.brutto).toBeCloseTo(z[0]!.brutto, 6);
    expect(z[27]!.stand).toBeLessThan(1);
    expect(e.entnahme!.niedrigste).toBeGreaterThan(0);
  });
  it('ein Einmalbetrag, der im selben Jahr ins leere Depot fließt, wird nicht doppelt gezählt', () => {
    const p = planMit({
      ich: ich({ inflation: 0 }),
      vorsorgen: [
        neueBetriebliche({
          id: 'b',
          eigen: 0,
          zuschuss: 0,
          auszahlung: 'kapital',
          fondsanteil: 0,
          renditeRest: 0,
          kosten: 0,
          staende: stand(100000),
        }),
        neuesDepot({ id: 'd', sparrate: 0, rendite: 0, kosten: 0, einstand: 0, staende: [] }),
      ],
    });
    const e = r(p);
    const ausgezahlt = e.jahre.reduce((s, j) => s + j.posten.find(q => q.id === 'd')!.auszahlung, 0);
    expect(ausgezahlt).toBeCloseTo(e.einmalig[0]!.netto, 2);
    const j = e.jahre.find(x => x.posten[1]!.auszahlung > 0)!.posten[1]!;
    expect(j.stand).toBeCloseTo(e.einmalig[0]!.netto - j.auszahlung, 4);
  });
});

describe('Szenario beginnt mit der Entnahme, nicht am 1. Januar', () => {
  // Geboren am 15.9.1962, Entnahme ab Oktober 2029: 33 Monate mit 8 %, danach das Szenario
  const p = (e: object) =>
    r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1962-09-15', arbeitBis: 66, inflation: 0 }),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 8,
            kosten: 0,
            beginn: 67,
            staende: stand(40000),
            einstand: 40000,
          }),
        ],
        entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 0, ...e })],
      }),
    );
  const ende = (e: object, jahr = 2029) => p(e).jahre.find(j => j.jahr === jahr)!.posten[0]!.stand;
  const start = 40000 * 1.08 ** 2.75; // klein genug, dass keine Steuer anfällt
  it('Rendite im Alter', () => {
    expect(p({ rendite: 2 }).entnahme!.kapital).toBeCloseTo(start, 4);
    expect(ende({ rendite: 2 })).toBeCloseTo(start * 1.02 ** 0.25, 4);
    expect(ende({ rendite: 2 }, 2030)).toBeCloseTo(start * 1.02 ** 1.25, 4);
  });
  it('schwache Jahre', () =>
    expect(ende({ boerse: 'schwach', schwachRendite: 0, schwachJahre: 2 }, 2031)).toBeCloseTo(start * 1.08, 4));
  it('Crash im ersten Jahr: einmal der volle Verlust', () => {
    expect(ende({ boerse: 'crash', crash: 40, crashAlter: 67 })).toBeCloseTo(start * 0.6, 4);
    expect(ende({ boerse: 'crash', crash: 40, crashAlter: 67 }, 2030)).toBeCloseTo(start * 0.6 * 1.08, 4);
  });
  // Was am ersten Tag herausgeht, hat den Kurs dieses Tages: vor dem Crash und nach dem Wachstum bis dahin
  it('Einmalentnahme zu Beginn trifft der Crash nicht mehr', () => {
    expect(ende({ einmal: 5000, boerse: 'crash', crash: 40, crashAlter: 67 })).toBeCloseTo((start - 5000) * 0.6, 0);
    expect(ende({ einmal: 5000, boerse: 'schwach', schwachRendite: -20, schwachJahre: 2 })).toBeCloseTo(
      (start - 5000) * 0.8 ** 0.25,
      0,
    );
  });
  it('im Dezember geboren: Die Entnahme beginnt im Januar, der Crash trifft trotzdem', () => {
    const e = (t: object) =>
      r(
        planMit({
          ich: neuesIch({ geburtsdatum: '1962-12-15', arbeitBis: 66, inflation: 0 }),
          vorsorgen: [
            neuesDepot({ id: 'd', sparrate: 0, kosten: 0, beginn: 67, staende: stand(40000), einstand: 40000 }),
          ],
          entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 0, crash: 40, ...t })],
        }),
      ).jahre.find(j => j.jahr === 2030)!.posten[0]!.stand;
    expect(e({ boerse: 'crash', crashAlter: 67 })).toBeCloseTo((e({}) / 1.06) * 0.6, 0);
    expect(e({ boerse: 'crash', crashAlter: 60 })).toBeCloseTo((e({}) / 1.06) * 0.6, 0);
    expect(e({ boerse: 'crash', crashAlter: 69 })).toBeCloseTo(e({}), 4);
  });
});

describe('Leitplanken Jahr für Jahr', () => {
  it('dieselben Raten wie von Hand', () => {
    const e = r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1960-01-01', arbeitBis: 66, inflation: 2 }),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 9,
            kosten: 0,
            beginn: 67,
            staende: stand(400000),
            einstand: 400000,
          }),
        ],
        entnahmen: [neueEntnahme(1, { art: 'leitplanken', betrag: 1500, untergrenze: 500, obergrenze: 9000 })],
      }),
    );
    let wert = 400000;
    let rate = 1500;
    let start = 0;
    e.jahre
      .filter(j => j.alter < 95)
      .forEach((j, k) => {
        const preis = 1.02 ** (k + 0.5); // Mitte des Jahres, gerechnet ab Januar 2027
        const quote = (rate * 12) / (wert / preis);
        if (k === 0) start = quote;
        else if (quote > start * 1.2) rate *= 0.9;
        else if (quote < start * 0.8) rate *= 1.1;
        expect(j.posten[0]!.brutto / preis).toBeCloseTo(rate, 6);
        wert = wert * 1.09 - rate * preis * 12 * 1.09 ** 0.5;
        expect(Math.abs(j.posten[0]!.stand / wert - 1)).toBeLessThan(1e-9);
      });
    expect(rate).toBeGreaterThan(1500 * 1.1 ** 5);
  });
});

describe('Steuer bei privater Krankenkasse', () => {
  it('der eigene Beitrag mindert das zu versteuernde Einkommen', () => {
    const e = r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1955-03-14', kinder: 1, kvAlter: 'privat', pkvBeitrag: 500, inflation: 0 }),
        vorsorgen: [neueGesetzliche({ id: 'g', rente: 3500, beginn: 66, rentenPlus: null })],
      }),
    );
    const q = e.jahre[0]!.posten[0]!;
    const zvE = q.brutto * 12 - 3500 * 12 * 0.19 - 102 - 36 - q.krankenkasse * 12; // Beginn 2021: 19 % Freibetrag, fest aus der heutigen Rente
    expect(Math.abs(q.steuer * 12 - est(zvE))).toBeLessThan(1);
    expect(q.krankenkasse).toBeGreaterThan(100);
  });
});

// § 55 Abs. 3 SGB XI: Der Zuschlag für Kinderlose gilt nicht für Eltern, auch wenn die Kinder erwachsen sind
describe('Eltern erwachsener Kinder', () => {
  const plan = (t: object) =>
    planMit({
      ich: ich({ geburtsdatum: '1966-04-10', kinder: 0, ...t }),
      vorsorgen: [neueGesetzliche({ id: 'g', rente: 2000, versicherungsjahre: 40, beginn: 67 })],
    });
  const pflege = (t: object) => {
    const p = r(plan(t)).posten[0]!;
    return p.pflege / p.brutto;
  };
  it('zahlen auf die Rente keinen Zuschlag zur Pflegeversicherung', () => {
    expect(pflege({}) - pflege({ erwachseneKinder: true })).toBeCloseTo(0.006, 6);
    expect(pflege({ erwachseneKinder: true })).toBeCloseTo(pflege({ kinder: 1, alterJuengstes: 17 }), 9);
  });
  it('und auch nicht auf das Gehalt', () => {
    const netto = (t: object) => nettoHeute(plan(t).ich, plan(t), 0, 2027);
    const mehr = netto({ erwachseneKinder: true }) - netto({});
    // 0,6 % von 4.200 €, abzüglich der Steuer, die der höhere Beitrag gespart hätte
    expect(mehr).toBeGreaterThan(25.2 * 0.6);
    expect(mehr).toBeLessThan(25.2);
    expect(netto({ erwachseneKinder: true })).toBeCloseTo(netto({ kinder: 1 }), 6);
  });
  it('ohne Kinder zahlt erst ab 23, und nicht, wer vor 1940 geboren ist', () => {
    expect(istKinderlos(ich({ geburtsdatum: '2005-06-01' }), 2027)).toBe(false);
    expect(istKinderlos(ich({ geburtsdatum: '2004-06-01' }), 2027)).toBe(true);
    expect(istKinderlos(ich({ geburtsdatum: '1939-12-31' }), 2027)).toBe(false);
    expect(istKinderlos(ich({ geburtsdatum: '1940-01-01' }), 2027)).toBe(true);
  });
  it('der Rechenweg nennt den Zuschlag nur bei Kinderlosen', () => {
    const text = (t: object) => r(plan(t)).rechenweg.g!.find(s => s.label === 'Pflegeversicherung')!.formel;
    expect(text({})).toContain('Zuschlag für Kinderlose');
    expect(text({ erwachseneKinder: true })).not.toContain('Zuschlag');
  });
});
