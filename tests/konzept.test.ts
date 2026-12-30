// Weitere Regeln aus docs/rechnung.md: Kindererziehung, Steuer im AVD, Leitplanken und mehr
import { describe, expect, it } from 'vitest';
import {
  leereSimulation,
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuerPlan,
  neuesIch,
  neuesRiester,
  type Plan,
} from '../src/daten/modell';
import { auszahlwege, grenzen, grenzenVon, lohntSich, rechne, spanne, vorschlaege, wirkungBav } from '../src/rechnung';
import { auftrag } from '../src/rechnung/auftrag';
import { jahreswerte, weltAufbauen } from '../src/rechnung/annahmen';
import { laufe } from '../src/rechnung/schleife';
import { lage } from '../src/daten/welt';
import { gueltigeWerte, tabelle } from '../src/gesetz';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan, e = 1) => rechne(p, 'aktuell', e, HEUTE);
const REFORM = ['reform.abschlagLang35@2028', 'reform.monateJeJahrgang@2028'];
const mitReform = (p: Plan): Plan => ({ ...p, gesetz: { ...p.gesetz, entwuerfe: REFORM } });
const ich = (t = {}) => neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, ...t });

describe('Rentenreform (Entwurf vom 27.11.2026)', () => {
  const R = { abschlagLang35: 0.004, monateJeJahrgang: 0.6 };
  it('Altersgrenzen: bis 1967 bleibt 67, danach etwa sechs Monate in zehn Jahren, in vollen Monaten', () => {
    expect(grenzen(1967, R).regel).toBe(67);
    expect(grenzen(1968, R).regel).toBe(67);
    expect(grenzen(1969, R).regel).toBeCloseTo(67 + 1 / 12);
    expect(grenzen(1977, R).regel).toBeCloseTo(67.5);
    expect(grenzen(1992, R).regel).toBeCloseTo(68.25);
  });
  it('nach 35 Jahren drei, nach 45 Jahren zwei, mit Schwerbehinderung fünf Jahre vorher', () => {
    const g = grenzen(1992, R);
    expect(g.lang35).toBeCloseTo(65.25);
    expect(g.lang45).toBeCloseTo(66.25);
    expect(g.sb).toBeCloseTo(63.25);
    expect(g.sbVoll).toBeCloseTo(66.25);
  });
  it('0,4 % Abschlag nur nach 35 Jahren und für Geburten nach dem 30.6.1965', () => {
    expect(grenzen('1965-06-30', R).abschlagLang35).toBeCloseTo(0.3);
    expect(grenzen('1965-07-01', R).abschlagLang35).toBeCloseTo(0.4);
    expect(grenzen('1992-01-01', R).abschlag).toBeCloseTo(0.3);
  });
  it('ist aus, bis sie zugeschaltet wird, und senkt dann die Rente mit 67', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 10 })] });
    expect(grenzenVon('1992-03-14', p).regel).toBe(67);
    expect(grenzenVon('1992-03-14', mitReform(p)).regel).toBeCloseTo(68.25);
    // 15 Monate früher × 0,4 % = 6 % weniger, die Punkte bis 67 bleiben die aus dem Brief
    expect(r(mitReform(p)).rente).toMatchObject({ art: 'lang35' });
    expect(r(mitReform(p)).rente!.prozent).toBeCloseTo(-6);
    expect(r(mitReform(p)).rente!.punkte).toBeCloseTo(r(p).rente!.punkte, 6);
    // Mit 45 Jahren bleibt es ohne Abschlag, zwei Jahre vor der neuen Grenze (66 Jahre und 3 Monate)
    expect(
      r(mitReform({ ...p, vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 14 })] })).rente,
    ).toMatchObject({ art: 'lang45', prozent: 0 });
  });
});

describe('Kindererziehungszeiten', () => {
  const p = (t: object, k: object) =>
    r(planMit({ ich: ich(k), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670, ...t })] })).rente!.punkte -
    1670 / 42.52;
  it('0,0833 Punkte je Monat bis zum dritten Geburtstag', () => {
    expect(p({ erziehungsjahre: 3 }, { kinder: 1, alterJuengstes: 1, brutto: 3000 })).toBeCloseTo(24 * 0.0833, 4);
    expect(p({ erziehungsjahre: 3 }, { kinder: 1, alterJuengstes: 3 })).toBeCloseTo(0);
    expect(p({ erziehungsjahre: 0 }, { kinder: 1, alterJuengstes: 1 })).toBeCloseTo(0);
  });
  it('geteilt: wer 1,5 von 3 Jahren bekommt, bekommt die Hälfte der restlichen Punkte (§ 56 Abs. 2 SGB VI)', () => {
    expect(p({ erziehungsjahre: 1.5 }, { kinder: 1, alterJuengstes: 1, brutto: 3000 })).toBeCloseTo(12 * 0.0833, 4);
  });
  it('ohne Kind mit Kindergeld gibt es keine', () =>
    expect(p({ erziehungsjahre: 3 }, { kinder: 0, alterJuengstes: 1, brutto: 3000 })).toBeCloseTo(0));
  it('höchstens bis zur Beitragsgrenze (Anlage 2b)', () => {
    expect(p({ erziehungsjahre: 3 }, { kinder: 1, alterJuengstes: 1 })).toBeCloseTo(
      (24 * (101400 - 50400)) / 51944 / 12,
      4,
    );
    expect(p({ erziehungsjahre: 3 }, { kinder: 1, alterJuengstes: 1, brutto: 9000 })).toBeCloseTo(0, 6);
  });
});

describe('Annahmen als Test', () => {
  it('Zulagen und Steuervorteil enden im gewählten Jahr', () => {
    const e = r(
      planMit({
        ich: ich({ avdFoerderungBis: 2030 }),
        vorsorgen: [neuesAvd({ id: 'a' }), neuesDepot({ id: 'd', sparrate: 0 })],
      }),
    );
    const z = (j: number) => e.jahre.find(x => x.jahr === j)!.posten.find(q => q.id === 'a')!.zulage;
    expect(z(2030)).toBeCloseTo(540);
    expect(z(2031)).toBe(0);
    expect(e.jahre.find(x => x.jahr === 2031)!.posten.find(q => q.id === 'd')!.zufluss).toBe(0);
  });
  it('eigener Zusatzbeitrag der Krankenkasse', () => {
    const kv = (z: number | null) =>
      r(planMit({ ich: ich({ zusatzbeitrag: z }), vorsorgen: [neueGesetzliche({ id: 'g' })] })).krankenkasse;
    expect(kv(4.9)).toBeGreaterThan(kv(null));
    expect(kv(2.9)).toBeCloseTo(kv(null), 9);
  });
});

describe('Jahr für Jahr', () => {
  const plan = (rendite: number, kosten: number) =>
    planMit({
      ich: ich(),
      vorsorgen: [
        neueBetriebliche({ id: 'b', staende: stand(9000), renditeFonds: rendite, renditeRest: rendite, kosten }),
        neuesAvd({ id: 'a', rendite, kosten }),
        neuesDepot({ id: 'd', rendite, kosten, sparrate: 300, staende: stand(20000), einstand: 5000 }),
      ],
    });
  it('ohne Rendite und Kosten steht dort null', () => {
    for (const j of r(plan(0, 0)).jahre)
      for (const q of j.posten) {
        expect(Math.abs(q.rendite)).toBeLessThan(0.01);
        expect(q.kosten).toBe(0);
      }
  });
  it('Rendite passt zum Satz und Kosten zum Stand', () => {
    const e = r(plan(6, 1));
    const a = e.jahre[9]!;
    const b = e.jahre[10]!;
    for (const id of ['a', 'b', 'd']) {
      const x = a.posten.find(q => q.id === id)!;
      const y = b.posten.find(q => q.id === id)!;
      const m = (x.stand + y.stand) / 2;
      expect(y.rendite / m).toBeGreaterThan(0.055);
      expect(y.rendite / m).toBeLessThan(0.065);
      expect(y.kosten / m).toBeCloseTo(0.01, 6);
    }
  });
});

describe('AVD über 1.800 € im Jahr: ungeförderter Teil', () => {
  // Ohne Rendite gibt es dort keinen Gewinn. Gefördert sind 1.800 € + 540 € Zulage von 3.600 € + 540 € im Jahr.
  const plan = (t: object, geb = '1991-12-15') =>
    planMit({
      ich: neuesIch({ geburtsdatum: geb, brutto: 4200 }),
      vorsorgen: [neuesAvd({ id: 'a', beitrag: 300, kosten: 0, erstattung: 'ausgeben', ...t })],
    });
  const pflicht = (p: Plan) => {
    const e = laufe(auftrag(p, lage(p, 'aktuell'), p.entnahmen[0]!, HEUTE));
    const d = e.detail.get('a')!;
    return d.steuerpflichtig / d.vollBrutto;
  };
  it('Auszahlplan: eigene Beiträge ohne Förderung sind steuerfrei', () =>
    expect(pflicht(plan({ rendite: 0 }))).toBeCloseTo(2340 / 4140, 6));
  it('Auszahlplan nach zwölf Jahren ab 62: nur der halbe Gewinn (§ 22 Nr. 5 Satz 2 c, § 20 Abs. 1 Nr. 6 Satz 2 EStG)', () => {
    // Fast gleichmäßige Beiträge: Anteil gefördert f wie oben, ungeförderter Teil u = 1 − f mit Gewinnanteil g
    const p = plan({ rendite: 5 });
    const e = laufe(auftrag(p, lage(p, 'aktuell'), p.entnahmen[0]!, HEUTE));
    const d = e.detail.get('a')!;
    const f = 2340 / 4140;
    const beitraege = d.einzahlungen / 2;
    const g = 1 - beitraege / (d.kapitalBeginn * (1 - f));
    expect(g).toBeGreaterThan(0.4);
    expect(Math.abs(pflicht(p) - (f + ((1 - f) * g) / 2))).toBeLessThan(0.01); // ganzer Gewinn wären 0,83
  });
  it('kürzer als zwölf Jahre: der ganze Gewinn', () => {
    const alt = pflicht(plan({ rendite: 5 }, '1964-12-15'));
    const lang = 2340 / 4140;
    expect(alt).toBeGreaterThan(lang + (1 - lang) * 0.06);
  });
  it('lebenslange Rente: nur der Ertragsanteil, mit 67 sind es 17 %', () =>
    expect(pflicht(plan({ rendite: 0, auszahlung: 'rente' }))).toBeCloseTo((2340 + 1800 * 0.17) / 4140, 6));
});

describe('Entnahme beginnt mitten im Jahr', () => {
  // Geboren am 14.7., Entnahme ab August: sieben Monate Sparraten und Wachstum zählen noch mit
  const p = (e: object) =>
    planMit({
      ich: neuesIch({ geburtsdatum: '1968-07-14' }),
      vorsorgen: [
        neuesDepot({
          id: 'd',
          sparrate: 700,
          dynamik: 0,
          kosten: 0,
          beginn: 61,
          staende: stand(20000),
          einstand: 20000,
        }),
      ],
      entnahmen: [neueEntnahme(1, e)],
    });
  it('das Guthaben zum Beginn stimmt mit der Zinsformel', () => {
    const m = 31;
    const i = 1.06 ** (1 / 12);
    const von_hand = 20000 * i ** m + (700 * i ** 0.5 * (i ** m - 1)) / (i - 1); // Januar 2027 bis Juli 2029
    expect(Math.abs(r(p({})).entnahme!.kapital / von_hand - 1)).toBeLessThan(0.003); // Rest: Vorabpauschale
  });
  it('Kapital erhalten: Die Kaufkraft bleibt gleich', () => {
    const e = r(p({ art: 'erhalten' }));
    const s = e.jahre.filter(j => j.alter >= 62 && j.alter < 95).map(j => j.posten[0]!.stand / j.preisindex);
    expect(Math.max(...s) / Math.min(...s)).toBeLessThan(1.02);
    expect(Math.abs(s[0]! / (e.entnahme!.kapital / e.entnahme!.preisindex) - 1)).toBeLessThan(0.02);
  });
});

describe('Rente vor 67', () => {
  // Der Brief unterstellt Beiträge bis 67. Wer mit 63 geht, dem fehlen von Anfang an vier Jahre: 4 × 50.400 ÷ 51.944 Punkte
  const p = planMit({
    ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200 }),
    vorsorgen: [neueGesetzliche({ id: 'g', rente: 1700.8, beginn: 63, versicherungsjahre: 14 })],
  });
  const e = r(p);
  const punkte = 40 - (4 * 50400) / 51944;
  const wert = (j: number) => {
    let w = 42.52;
    for (let x = 2027; x <= j; x++) w *= x <= 2040 ? 1.028 : 1.026;
    return w;
  };
  it('die Punkte stehen beim Beginn fest', () => expect(e.rente!.punkte).toBeCloseTo(punkte, 6));
  it('schon im ersten Jahr fehlen alle vier Beitragsjahre, dazu 14,4 % Abschlag', () => {
    for (const j of e.jahre.filter(x => x.alter >= 64 && x.alter <= 75))
      expect(j.posten[0]!.brutto).toBeCloseTo((punkte * 0.856 * (wert(j.jahr - 1) + wert(j.jahr))) / 2, 4);
  });
});

describe('Älterer Stand', () => {
  const alt = [{ betrag: 10000, am: '2025-12-27' }];
  const von = (v: Plan['vorsorgen'][number], i = {}) =>
    r(planMit({ ich: ich(i), vorsorgen: [neueGesetzliche({ id: 'g' }), v] })).posten.find(p => p.id === v.id)!
      .standJetzt;
  it('mit Beiträgen, solange welche fließen', () => {
    expect(von(neuesRiester({ id: 'r', verwendung: 'behalten', beitrag: 100, rendite: 0, staende: alt }))).toBeCloseTo(
      11200,
    );
    expect(von(neuesDepot({ id: 'd', sparrate: 100, rendite: 0, kosten: 0, staende: alt }))).toBeCloseTo(11200);
  });
  it('ruhende Verträge und beendetes Sparen: nur die Rendite', () => {
    expect(von(neuesRiester({ id: 'r', verwendung: 'ruhen', beitrag: 100, rendite: 0, staende: alt }))).toBeCloseTo(
      10000,
    );
    expect(von(neuesDepot({ id: 'd', sparrate: 100, sparBis: 30, rendite: 5, kosten: 0, staende: alt }))).toBeCloseTo(
      10500,
    );
    expect(
      von(neuesDepot({ id: 'd', sparrate: 100, rendite: 0, kosten: 0, staende: alt }), {
        geburtsdatum: '1955-03-14',
        arbeitBis: 66,
      }),
    ).toBeCloseTo(10000);
  });
});

describe('Datum des Rentenbriefs', () => {
  const punkte = (briefJahr: number, briefHalbjahr: 1 | 2) =>
    r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1700.8, briefJahr, briefHalbjahr })] }))
      .rente!.punkte;
  it('Rentenwert vom 1. Juli bis 30. Juni', () => {
    expect(punkte(2026, 2)).toBeCloseTo(1700.8 / 42.52, 9);
    expect(punkte(2026, 1)).toBeCloseTo(1700.8 / 40.79, 9);
    expect(punkte(2025, 1)).toBeCloseTo(1700.8 / 39.32, 9);
    expect(punkte(2024, 1)).toBeCloseTo(1700.8 / 37.6, 9);
  });
  it('laufende Rente im Frühjahr: noch der Rentenwert vom letzten Juli', () => {
    const p = planMit({
      ich: neuesIch({ geburtsdatum: '1955-03-14' }),
      vorsorgen: [neueGesetzliche({ id: 'g', rente: 1500, beginn: 66 })],
    });
    const w = rechne(p, 'aktuell', 1, '2026-03-10').rechenweg.g!;
    expect(w.find(z => z.label.startsWith('Rentenpunkte'))!.formel).toContain('40,79');
    expect(
      rechne(p, 'aktuell', 1, '2026-08-10').rechenweg.g!.find(z => z.label.startsWith('Rentenpunkte'))!.formel,
    ).toContain('42,52');
  });
});

describe('Beitragssätze', () => {
  it('beschlossene Jahre gelten genau, danach steigen sie langsam', () => {
    const w = weltAufbauen(ich(), neuerPlan().gesetz);
    expect(jahreswerte(w, 2026).zus).toBeCloseTo(0.029, 9);
    expect(jahreswerte(w, 2027).zus).toBeCloseTo(0.029, 9);
    expect(jahreswerte(w, 2027).pv).toBeCloseTo(0.036, 9);
    expect(jahreswerte(w, 2037).zus).toBeCloseTo(0.032, 9);
    expect(jahreswerte(w, 2037).pv).toBeCloseTo(0.038, 9);
    expect(jahreswerte(weltAufbauen(ich({ zusatzbeitrag: 1.5 }), neuerPlan().gesetz), 2027).zus).toBeCloseTo(0.015, 9);
  });
  it('zwischen den Jahren der Vorausberechnung steigt der Rentenbeitrag gleichmäßig', () => {
    const satz = weltAufbauen(ich(), neuerPlan().gesetz).K.SV.rvSatz as Record<number, number>;
    const bekannt = Object.keys(tabelle(gueltigeWerte(), 'rv.beitragssatz')).map(Number);
    const von = bekannt.filter(j => j <= 2034).at(-1)!;
    const bis = bekannt.find(j => j > 2034)!;
    expect(satz[2034]).toBeCloseTo(satz[von]! + ((satz[bis]! - satz[von]!) * (2034 - von)) / (bis - von), 9);
    for (let j = 2027; j < 2045; j++) expect(satz[j + 1] ?? satz[2040]!).toBeGreaterThanOrEqual(satz[j] ?? 0);
  });
});

describe('Nachvollziehbar', () => {
  const p = planMit({
    ich: ich(),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1670 }),
      neueBetriebliche({ id: 'b', staende: stand(9000), auszahlung: 'kapital' }),
      neuesDepot({ id: 'd', sparrate: 300, staende: stand(20000), einstand: 15000 }),
      neuesAvd({ id: 'a' }),
    ],
  });
  it('die Summe im Rechenweg geht auf den Euro auf', () => {
    const w = r({ ...p, einstellungen: { ...p.einstellungen, kaufkraft: false } }).rechenweg;
    for (const id of ['b', 'd', 'a']) {
      const f = w[id]!.find(z => z.label.endsWith('zum Beginn') && z.formel.includes('Stand'))!.formel;
      const [links, rechts] = f.split(' = ') as [string, string];
      const z = (t: string) => Number(t.replace(/\./g, '').match(/\d+(?= €)/)![0]);
      const summe = links.split(/ (?=[+−] )/).reduce((s, t) => s + (t.startsWith('−') ? -1 : 1) * z(t), 0);
      expect(Math.abs(summe - z(rechts))).toBeLessThanOrEqual(2);
    }
  });
  it('ein abgelehnter Rentenwert macht den Rentenbrief nicht mehr wert', () => {
    const ohne = { ...p, gesetz: { ...p.gesetz, abgelehnt: ['rentenwert@2026'] } };
    expect(r(ohne).rente!.punkte).toBeCloseTo(r(p).rente!.punkte, 6);
    expect(r(ohne).nettoImMonat).toBeLessThan(r(p).nettoImMonat);
  });
});

describe('Entscheidungshilfen', () => {
  const p = planMit({
    ich: ich(),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1670 }),
      neueBetriebliche({ id: 'b', eigen: 160, zuschuss: 40, staende: stand(9000) }),
      neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 }),
      neuesAvd({ id: 'a', beitrag: 100 }),
    ],
  });
  it('AVD oder Depot: mit der höchsten Zulage lohnt sich der erste Euro', () => {
    const l = lohntSich(p, 'a', 1, HEUTE)!;
    expect(l.zeilen.map(z => z.beitrag)).toEqual([10, 30, 60, 100, 150, 200, 300]);
    expect(l.zeilen[1]!.imVertrag).toBeGreaterThan(l.zeilen[1]!.imDepot);
    expect(l.bis).toBeGreaterThanOrEqual(30);
    for (let i = 1; i < l.zeilen.length; i++)
      expect(l.zeilen[i]!.imVertrag).toBeGreaterThan(l.zeilen[i - 1]!.imVertrag);
  });
  it('Entgeltumwandlung kostet netto weniger als sie kostet und senkt die Rente etwas', () => {
    const w = wirkungBav(p, 'b', HEUTE)!;
    expect(w.eigen).toBe(160);
    expect(w.kostetNetto).toBeGreaterThan(70);
    expect(w.kostetNetto).toBeLessThan(110);
    expect(w.renteWeniger).toBeGreaterThan(40);
    expect(w.renteWeniger).toBeLessThan(90);
  });
  it('Einmalbetrag und Rente nebeneinander', () => {
    const w = auszahlwege(p, 'b', 1, HEUTE)!;
    expect(w.rente.monatlich).toBeGreaterThan(0);
    expect(w.rente.einmalNetto).toBe(0);
    expect(w.einmal.monatlich).toBe(0);
    expect(w.einmal.einmalNetto).toBeLessThan(w.einmal.einmalBrutto * 0.85);
    const a = auszahlwege(p, 'a', 1, HEUTE)!;
    expect(a.teil).toBeCloseTo(30);
    expect(a.einmal.monatlich).toBeCloseTo(a.rente.monatlich * 0.7, -1);
  });
  it('sagt auch, wenn weniger reicht', () => {
    const q = { ...p, ich: ich({ wunsch: 2400 }) };
    const v = vorschlaege(q, 1, HEUTE).find(x => x.id === 'weniger')!;
    expect(v.netto).toBeGreaterThanOrEqual(2400);
    expect(v.netto).toBeLessThan(2430);
    expect(vorschlaege(p, 1, HEUTE).some(x => x.id === 'weniger')).toBe(r(p).luecke <= 0);
  });
  it('schlägt Rentnern nichts vor, was ihnen nichts bringt', () => {
    const q = planMit({
      ich: neuesIch({ geburtsdatum: '1951-06-10', wunsch: 3000 }),
      vorsorgen: [neueGesetzliche({ id: 'g', rente: 1500, beginn: 66 })],
    });
    expect(vorschlaege(q, 1, HEUTE)).toEqual([]);
  });
});

describe('Entnahme', () => {
  const p = (e: object) =>
    planMit({
      ich: ich(),
      vorsorgen: [neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 })],
      entnahmen: [neueEntnahme(1, e)],
    });
  it('niedrigster und höchster Monatsbetrag', () => {
    const a = r(p({})).entnahme!;
    const b = r(p({ art: 'prozent', prozent: 8 })).entnahme!;
    expect(a.niedrigste / a.hoechste).toBeGreaterThan(0.9);
    expect(b.niedrigste / b.hoechste).toBeLessThan(0.6);
  });
  it('alles auf einmal: Steuer auf den Gewinn abgezogen', () => {
    const a = r(p({})).entnahme!.aufEinmal;
    expect(a.steuer).toBeGreaterThan(0);
    expect(a.steuer).toBeLessThan(a.brutto * 0.7 * 0.27);
    expect(a.netto).toBeCloseTo(a.brutto - a.steuer);
  });
  it('eine Einmalentnahme gilt in heutiger Kaufkraft, wie die Monatsrate', () => {
    const j = r(p({ einmal: 10000, art: 'fest', betrag: 100 })).jahre.find(x => x.posten[0]!.auszahlung > 0)!;
    expect((j.posten[0]!.auszahlung - j.posten[0]!.brutto * 9) / j.preisindex).toBeCloseTo(10000, 0);
  });
});

describe('Zugesagt, schlecht, erwartet', () => {
  it('Guthaben und Rente je Vertrag', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [neueBetriebliche({ id: 'b', staende: stand(9000) }), neuesAvd({ id: 'a', garantie: 80 })],
    });
    const e = r(p);
    const s = spanne(p, 'aktuell', 1, HEUTE, 100);
    for (const id of ['a', 'b']) {
      const x = e.posten.find(q => q.id === id)!;
      expect(x.kapitalGarantiert).toBeGreaterThan(0);
      expect(x.kapitalGarantiert).toBeLessThan(x.kapital);
      expect(x.garantiert).toBeLessThan(x.brutto);
      expect(s.kapitalSchlecht[id]).toBeLessThan(x.kapital / x.kapitalIndex);
    }
  });
  it('eine Simulation übernimmt neue Felder', () => {
    const p = planMit({ simulationen: [{ ...leereSimulation('A'), ich: { zusatzbeitrag: 5 } }] });
    expect(rechne(p, 'A', 1, HEUTE).krankenkasse).toBeGreaterThan(r(p).krankenkasse);
  });
});
