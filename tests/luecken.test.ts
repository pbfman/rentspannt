// Lücken, die ein Probelauf mit absichtlich verfälschtem Code gezeigt hat: Der Fehler wäre keinem Test aufgefallen
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Plan,
} from '../src/daten/modell';
import { planAus } from '../src/daten/angleichen';
import { antworten } from '../src/oberflaeche/assistent';
import { nettoHeute, nettoKostenBav, rechne, spanne } from '../src/rechnung';
import { auszahlwege, ausVertrag, lohntSich } from '../src/rechnung/entscheidung';
import { vorschlaege } from '../src/rechnung/vorschlaege';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan) => rechne(p, 'aktuell', 1, HEUTE);
const ich = (t = {}) => neuesIch({ geburtsdatum: '1991-12-15', brutto: 4200, ...t });

describe('Börsenverläufe', () => {
  const mitWunsch = (wunsch: number) => spanne(planMit({ ich: ich({ wunsch }) }), 'aktuell', 1, HEUTE);
  it('die Trefferquote zählt wirklich, wie oft der Wunsch erreicht wird', () => {
    const p = planMit({ ich: ich() });
    const e = r(p);
    const s = mitWunsch(0);
    const real = (x: number) => x / e.preisindex;
    expect(s.treffer).toBe(100);
    expect(mitWunsch(1e6).treffer).toBe(0);
    // Genau an der Grenze „schlecht“ schaffen es 90 von 100, an der Grenze „gut“ 10
    expect(Math.abs(mitWunsch(real(s.schlecht)).treffer - 90)).toBeLessThanOrEqual(1);
    expect(Math.abs(mitWunsch(real(s.gut)).treffer - 10)).toBeLessThanOrEqual(1);
  });
  it('die Teile für „schlecht“ und „gut“ ergeben zusammen den gezeigten Betrag', () => {
    const s = mitWunsch(2000);
    const summe = (teile: { netto: number }[]) => teile.reduce((a, x) => a + x.netto, 0);
    expect(summe(s.postenSchlecht)).toBeCloseTo(s.schlecht, 6);
    expect(summe(s.postenGut)).toBeCloseTo(s.gut, 6);
  });
  it('das AVD schwankt so stark wie ein Depot mit 16 %', () => {
    const streuung = (v: Plan['vorsorgen'][number]) => {
      const p = planMit({ ich: ich(), vorsorgen: [v] });
      return (
        spanne(p, 'aktuell', 1, HEUTE).kapitalSchlecht.x! / (r(p).posten[0]!.kapital / r(p).posten[0]!.kapitalIndex)
      );
    };
    const gemeinsam = { id: 'x', beginn: 67, rendite: 6, kosten: 0.5, dynamik: 0, staende: stand(50000) };
    const depot = streuung(neuesDepot({ ...gemeinsam, sparrate: 0, schwankung: 16, einstand: 50000 }));
    const avd = streuung(neuesAvd({ ...gemeinsam, beitrag: 0 }));
    expect(Math.abs(avd - depot)).toBeLessThan(0.02);
    expect(avd).toBeLessThan(0.6);
  });
});

describe('Entnahme aus mehreren Depots', () => {
  it('nennt die Rate aller Depots zusammen, vor und nach Steuern', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g', rente: 2500 }), // sonst bleibt der Gewinn unter dem Grundfreibetrag steuerfrei
          neuesDepot({ id: 'd', sparrate: 200, staende: stand(30000) }),
          neuesDepot({ id: 'e', sparrate: 100, staende: stand(10000) }),
        ],
      }),
    );
    const erstes = e.jahre.find(j => j.alter === 68)!;
    const real = (k: 'brutto' | 'netto') =>
      erstes.posten.reduce((a, x) => a + (x.id === 'g' ? 0 : x[k]), 0) / erstes.preisindex;
    expect(e.entnahme!.monatBrutto / e.entnahme!.preisindex).toBeCloseTo(real('brutto'), 6);
    expect(e.entnahme!.monatNetto / e.entnahme!.preisindex).toBeCloseTo(real('netto'), 6);
    expect(real('netto')).toBeGreaterThan(500);
    expect(real('netto')).toBeLessThan(real('brutto'));
  });
});

describe('Sicherer Grundstock', () => {
  it('gesetzliche Rente und weitere Einnahmen zählen ganz, Depot und AVD gar nicht', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neueGesetzliche({ id: 'g' }),
          neueEinnahme({ id: 'e' }),
          neuesDepot({ id: 'd', staende: stand(50000) }),
          neuesAvd({ id: 'a' }),
        ],
      }),
    );
    for (const p of e.posten) expect(p.sicher).toBeCloseTo(['g', 'e'].includes(p.id) ? p.netto : 0, 9);
    expect(e.sicher).toBeCloseTo(e.posten[0]!.netto + e.posten[1]!.netto, 9);
  });
});

describe('Wann alles läuft und bis wann gearbeitet wird', () => {
  it('ein betrieblicher Einmalbetrag mit 70 hält das Ergebnis nicht auf, eine Rente mit 70 schon', () => {
    const p = (auszahlung: 'rente' | 'kapital') =>
      r(
        planMit({
          ich: ich(),
          vorsorgen: [
            neueGesetzliche({ id: 'g', beginn: 67 }),
            neueBetriebliche({ id: 'b', beginn: 70, auszahlung, staende: stand(20000) }),
          ],
        }),
      );
    const jahr = (e: ReturnType<typeof r>) => e.jahre.find(j => j.preisindex === e.preisindex)!.alter;
    expect(jahr(p('kapital'))).toBe(68);
    expect(jahr(p('rente'))).toBe(71);
  });
  it('ein Riester-Vertrag, der bis 70 weiterläuft, hält das Ergebnis auf', () => {
    const preis = (beginn: number) =>
      r(
        planMit({
          ich: ich(),
          vorsorgen: [neueGesetzliche({ id: 'g' }), neuesRiester({ id: 'r', verwendung: 'behalten', beginn })],
        }),
      ).preisindex;
    expect(preis(70) / preis(67)).toBeCloseTo(1.02 ** 3, 6);
  });
  it('ohne gesetzliche Rente endet die Arbeit mit der ersten Auszahlung', () => {
    const e = r(planMit({ ich: ich(), vorsorgen: [neuesDepot({ id: 'd', beginn: 60 }), neuesAvd({ id: 'a' })] }));
    expect(e.arbeitBis).toBe(60);
  });
});

describe('Rechenweg zeigt genau die Schritte, die es gibt', () => {
  const schritte = (v: Plan['vorsorgen'][number]) =>
    r(planMit({ ich: ich(), vorsorgen: [v] }))
      .rechenweg[v.id]!.filter(s => s.teil === 'rechnung')
      .map(s => s.label.replace(/ mit .*/, ' mit …'));
  it('Abschlag und Zuschlag nur, wenn es sie gibt', () => {
    const g = (beginn: number) => schritte(neueGesetzliche({ id: 'g', beginn, versicherungsjahre: 10 }));
    expect(g(67)).not.toContain('Abschlag');
    expect(g(67)).not.toContain('Zuschlag');
    expect(g(65)).toContain('Abschlag');
    expect(g(69)).toContain('Zuschlag');
  });
  it('ein angepasster Rentenfaktor nur bei anderem Beginn', () => {
    for (const v of [neueBetriebliche({ id: 'x' }), neuesAvd({ id: 'x', auszahlung: 'rente' })]) {
      expect(schritte({ ...v, beginn: 67 })).not.toContain('Rentenfaktor mit …');
      expect(schritte({ ...v, beginn: 66 })).toContain('Rentenfaktor mit …');
    }
  });
  it('unter dem Freibetrag steht das bei der Krankenkasse, privat Versicherte sehen es nicht', () => {
    const formel = (v: Plan['vorsorgen'][number], t = {}) =>
      r(planMit({ ich: ich(t), vorsorgen: [v] })).rechenweg.x!.find(s => /Pflegekasse|^Krankenkasse/.test(s.label))
        ?.formel;
    const klein = neueBetriebliche({ id: 'x', eigen: 20, zuschuss: 0 });
    expect(formel(klein)).toBe('unter dem Freibetrag');
    expect(formel(klein, { kvAlter: 'privat' })).toBeUndefined();
    expect(formel(neueBetriebliche({ id: 'x', eigen: 600, zuschuss: 100 }))).toContain('Freibetrag ×');
    expect(formel(neuesDepot({ id: 'x' }))).toBeUndefined();
  });
  it('nennt Annahmen beim Namen: Rentenwert und Rendite sind keine Gesetze', () => {
    const w = r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g' }), neuesAvd({ id: 'a' })] })).rechenweg;
    expect(w.g!.find(s => s.label.startsWith('Rentenwert'))!.herkunft).toBe('annahme');
    expect(w.a!.find(s => s.label === 'Rendite im Jahr')!.herkunft).toBe('annahme');
    expect(w.a!.find(s => s.label.startsWith('Zulagen'))!.herkunft).toBe('gesetz');
    expect(w.g!.find(s => s.label === 'Krankenkasse')!.herkunft).toBe('gesetz');
  });
});

describe('Assistent', () => {
  it('schätzt den Wunsch auf rund 85 % des heutigen Nettos', () => {
    const u = { plan: neuerPlan(), heute: HEUTE, nochmal: false, vorhanden: {} };
    const w = { brutto: 4500, kinder: 0, status: 'angestellt' };
    const wunsch = antworten(w, u).zahl('wunsch');
    expect(wunsch % 50).toBe(0);
    const netto = nettoHeute(neuesIch({ brutto: 4500 }), neuerPlan(), 0, 2026);
    expect(Math.abs(wunsch - netto * 0.85)).toBeLessThanOrEqual(25);
  });
});

describe('Ein Stand von vor einem Jahr wird bis heute hochgerechnet', () => {
  const alt = [{ betrag: 10000, am: '2025-12-27' }];
  const heute = (v: Plan['vorsorgen'][number]) =>
    r(planMit({ ich: ich({ arbeitBis: 67 }), vorsorgen: [v] })).posten[0]!.standJetzt;
  // Ein Jahr mit 6 % Rendite und 1 % Kosten, die zwölf Beiträge wachsen im Mittel ein halbes Jahr
  const nachEinemJahr = (beitrag: number) => 10000 * 1.05 + 12 * beitrag * Math.sqrt(1.05);
  it('Depot und Altersvorsorgedepot: Kosten gehen von der Rendite ab', () => {
    const gemeinsam = { id: 'x', rendite: 6, kosten: 1, staende: alt };
    expect(heute(neuesDepot({ ...gemeinsam, sparrate: 0 }))).toBeCloseTo(nachEinemJahr(0), 6);
    expect(heute(neuesDepot({ ...gemeinsam, sparrate: 200 }))).toBeCloseTo(nachEinemJahr(200), 6);
    expect(heute(neuesAvd({ ...gemeinsam, beitrag: 0 }))).toBeCloseTo(nachEinemJahr(0), 6);
  });
  it('Riester: Beitrag und Zulage kommen nur dazu, wenn der Vertrag weiterläuft', () => {
    const riester = (t: object) =>
      heute(neuesRiester({ id: 'x', rendite: 6, kosten: 1, beitrag: 100, zulageImJahr: 240, staende: alt, ...t }));
    expect(riester({ verwendung: 'behalten' })).toBeCloseTo(nachEinemJahr(120), 6);
    expect(riester({ verwendung: 'ruhen' })).toBeCloseTo(nachEinemJahr(0), 6);
  });
});

describe('Riester ins Altersvorsorgedepot übertragen', () => {
  const plan = (t: object, dazu: Plan['vorsorgen'] = []) =>
    planMit({
      ich: ich(),
      vorsorgen: [
        neuesRiester({ id: 'r', verwendung: 'uebertragen', wechselkosten: 0, staende: stand(20000), ...t }),
        ...dazu,
      ],
    });
  const beginnt = (e: ReturnType<typeof r>) =>
    e.jahre.find(j => j.posten.some(p => p.id === 'r' && p.brutto > 0))!.alter;
  it('Wechselkosten gehen einmal vom Guthaben ab, darunter ist es leer', () => {
    const kapital = (wechselkosten: number, betrag = 20000) =>
      r(plan({ wechselkosten, staende: stand(betrag) })).posten.find(p => p.id === 'r')?.kapital ?? 0;
    expect(kapital(2000) / kapital(0)).toBeCloseTo(0.9, 6);
    expect(kapital(500, 300)).toBeCloseTo(0, 6);
  });
  it('die Auszahlung beginnt zwischen 65 und 70', () => {
    const mit = (beginn: number) => beginnt(r(plan({ beginn })));
    expect(mit(67) - mit(65)).toBe(2);
    expect(mit(62)).toBe(mit(65));
    expect(mit(72)).toBe(mit(70));
    expect(mit(70) - mit(69)).toBe(1);
  });
  it('sein eigener Beginn hält das Ergebnis nicht auf, wenn das Altersvorsorgedepot früher beginnt', () => {
    const e = r(plan({ beginn: 70 }, [neuesAvd({ id: 'a', beginn: 65 })]));
    const ohne = r(plan({ beginn: 65 }, [neuesAvd({ id: 'a', beginn: 65 })]));
    expect(e.preisindex).toBe(ohne.preisindex);
  });
});

describe('Garantie im Altersvorsorgedepot', () => {
  const kapital = (garantie: 0 | 80 | 100, rendite: number) =>
    r(
      planMit({
        ich: ich(),
        vorsorgen: [neuesAvd({ id: 'a', beitrag: 100, garantie, rendite, kosten: 0, staende: stand(10000) })],
      }),
    ).posten[0]!;
  it('füllt zum Beginn bis zum garantierten Teil der Einzahlungen auf', () => {
    const geschrumpft = kapital(0, -3).kapital;
    const voll = kapital(100, -3).kapital;
    const teil = kapital(80, -3).kapital;
    expect(voll).toBeGreaterThan(geschrumpft * 1.3);
    expect(teil / voll).toBeCloseTo(0.8, 6);
  });
  it('ändert nichts, wenn die Rendite reicht', () => {
    expect(kapital(100, 6).kapital).toBeCloseTo(kapital(0, 6).kapital, 6);
  });
});

describe('Steuer auf nicht verkaufte Fondsanteile', () => {
  // Für ein Jahr gelten 70 % des Basiszinses von 3,2 % als Ertrag, 30 % davon sind bei Aktienfonds frei, auf den Rest gehen
  // 26,375 %. Bezahlt wird im Jahr darauf. Eine Ausschüttung von 2 % liegt darunter und ändert an der Summe nichts.
  const imJahr = 1e6 * 0.032 * 0.7 * 0.7 * 0.26375;
  const steuer = (ausschuettend: boolean, heute: string) => {
    const depot = neuesDepot({
      id: 'd',
      sparrate: 0,
      rendite: 6,
      kosten: 0,
      freistellung: 0,
      ausschuettend,
      staende: [{ betrag: 1e6, am: heute }],
      einstand: 1e6,
    });
    const [a, b] = rechne(planMit({ ich: ich(), vorsorgen: [depot] }), 'aktuell', 1, heute).jahre;
    return a!.posten[0]!.stand * 1.06 - b!.posten[0]!.stand;
  };
  // Der laufende Monat zählt nicht mehr mit
  for (const [heute, monate] of [
    ['2026-01-01', 11],
    ['2026-10-01', 2],
    ['2027-01-01', 11],
    ['2027-10-01', 2],
  ] as const)
    it(`ab ${heute} zählen ${monate} Monate des ersten Jahres`, () => {
      for (const ausschuettend of [false, true])
        expect(steuer(ausschuettend, heute)).toBeCloseTo((imJahr * monate) / 12, 0);
    });
});

describe('Entnahme-Verlauf', () => {
  it('zeigt den Stand aller Depots zusammen', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 200, staende: stand(30000) }),
          neuesDepot({ id: 'e', sparrate: 100, staende: stand(10000) }),
        ],
      }),
    );
    const punkt = e.entnahme!.verlauf.find(x => x.alter === 75)!;
    const jahr = e.jahre.find(j => j.alter === 75)!;
    const staende = jahr.posten.map(p => p.stand);
    expect(staende.every(x => x > 1000)).toBe(true);
    expect(punkt.stand).toBeCloseTo(staende[0]! + staende[1]!, 6);
  });
});

describe('Entscheidungshilfen', () => {
  it('ein Euro Entgeltumwandlung kostet, was am Netto wirklich fehlt', () => {
    const p = planMit({ ich: ich() });
    const fehlt = (x: number) => (nettoHeute(p.ich, p, 0, 2026) - nettoHeute(p.ich, p, x, 2026)) / x;
    expect(nettoKostenBav(p, 200, 2026)).toBeCloseTo(fehlt(200), 9);
    expect(nettoKostenBav(p, 0, 2026)).toBeCloseTo(fehlt(100), 9);
    expect(fehlt(200)).toBeGreaterThan(0.4);
    expect(fehlt(200)).toBeLessThan(0.7);
  });
  it('Rente oder alles auf einmal: ohne Zinsen reicht der Einmalbetrag Betrag geteilt durch Monatsrente', () => {
    const p = planMit({
      ich: ich({ inflation: 0 }),
      vorsorgen: [neueGesetzliche({ id: 'g' }), neueBetriebliche({ id: 'b', beginn: 67, staende: stand(30000) })],
    });
    const w = auszahlwege(p, 'b', 1, HEUTE)!;
    // Renten ab dem ersten vollen Jahr zusammenzählen, bis der Einmalbetrag erreicht ist
    const raten = r(p)
      .jahre.filter(j => j.alter > 67)
      .map(j => j.posten.find(x => x.id === 'b')!.netto);
    let monate = 0;
    for (let summe = 0; summe < w.einmal.einmalNetto; monate++) summe += raten[Math.floor(monate / 12)]!;
    expect(w.jahre!.ohneZins! * 12).toBeCloseTo(monate, 6);
    expect(monate).toBeGreaterThan(60);
    // Angelegt mit 5 % im Aktienfonds: 26,375 % Steuer auf 70 % des Gewinns, jeden Monat geht eine Rate heraus
    const wachstum = (1 + 0.05 * (1 - 0.7 * 0.26375)) ** (1 / 12);
    let rest = w.einmal.einmalNetto;
    let n = 0;
    for (; rest > 0; n++) rest = rest * wachstum - raten[Math.floor(n / 12)]!;
    expect(w.jahre!.angelegt! * 12).toBeCloseTo(n, 6);
    expect(n).toBeGreaterThan(monate);
  });
  it('eine Modellrechnung, die kein Vertrag erreichen kann, wird abgelehnt', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neueBetriebliche({ id: 'b', staende: stand(10000) })] });
    const zeile = (kapital: number) => ausVertrag(p, 'b', 100, { entwicklung: 4, rente: 300, kapital }, HEUTE);
    expect(zeile(100)).toBeNull();
    expect(zeile(1e7)).toBeNull();
    expect(zeile(100000)).not.toBeNull();
  });
});

describe('Vorschlag „später in Rente“', () => {
  const spaeter = (geburtsdatum: string, vorsorgen: Plan['vorsorgen']) =>
    vorschlaege(planMit({ ich: ich({ geburtsdatum, wunsch: 5000 }), vorsorgen }), 1, HEUTE).find(
      x => x.id === 'spaeter',
    );
  it('zählt vom spätesten Beginn an', () => {
    const v = spaeter('1980-06-15', [
      neuesDepot({ id: 'd', beginn: 63, sparrate: 300, staende: stand(50000) }),
      neueGesetzliche({ id: 'g', beginn: 66, versicherungsjahre: 25 }),
    ]);
    expect(v!.text).toBe('Alles erst ab 69 statt ab 66');
  });
  it('wer schon so weit ist, bekommt ihn nicht', () => {
    expect(spaeter('1958-06-15', [neuesDepot({ id: 'd', beginn: 68, staende: stand(200000) })])).toBeUndefined();
  });
});

describe('Selbstständige', () => {
  const lauf = (status: 'selbst' | 'angestellt', beginnt = '1991-12-15') =>
    r(planMit({ ich: ich({ status, geburtsdatum: beginnt }), vorsorgen: [neueGesetzliche({ id: 'g' })] }));
  const HINWEIS = 'Als selbstständig gerechnet: Es kommen keine Rentenpunkte mehr dazu.';
  it('sehen den Hinweis, dass keine Rentenpunkte dazukommen, und bekommen weniger Rente', () => {
    expect(lauf('selbst').hinweise).toContain(HINWEIS);
    expect(lauf('angestellt').hinweise).not.toContain(HINWEIS);
    expect(lauf('selbst').posten[0]!.brutto).toBeLessThan(lauf('angestellt').posten[0]!.brutto * 0.8);
  });
  it('wer die Rente schon bekommt, sieht ihn nicht', () =>
    expect(lauf('selbst', '1955-03-10').hinweise).not.toContain(HINWEIS));
});

describe('Rechenweg nennt Annahmen richtig', () => {
  const texte = (p: Plan, id: string) =>
    r(p)
      .rechenweg[id]!.map(s => `${s.label}: ${s.formel}`)
      .join('\n');
  const mit = (kaufkraft: boolean, art: 'aufbrauchen' | 'fest' = 'aufbrauchen') => {
    const p = planMit({ ich: ich() });
    return planMit({
      ich: ich(),
      vorsorgen: [neuesDepot({ id: 'd', staende: stand(20000) }), neuesAvd({ id: 'a' })],
      einstellungen: { ...p.einstellungen, kaufkraft },
      entnahmen: [neueEntnahme(1, { art, betrag: 1200 })],
    });
  };
  it('Kaufkraft oder Betrag im Jahr', () => {
    expect(texte(mit(true), 'd')).toContain('Netto: in heutiger Kaufkraft');
    expect(texte(mit(true), 'd')).toContain('umgerechnet in heutige Kaufkraft');
    expect(texte(mit(false), 'd')).toContain('Netto: Betrag im Jahr');
    expect(texte(mit(false), 'd')).not.toContain('Kaufkraft mit den Preisen');
  });
  it('Steuern beim Sparen gibt es im Depot, nicht im Altersvorsorgedepot', () => {
    expect(texte(mit(true), 'd')).toContain('% Kosten und Steuern');
    expect(texte(mit(true), 'a')).not.toContain('% Kosten und Steuern');
  });
  it('die Art der Entnahme steht dabei', () => {
    expect(texte(mit(true), 'd')).toContain('aufgebraucht mit 95');
    expect(texte(mit(true, 'fest'), 'd')).toContain('fester Betrag von 1.200 €');
  });
});

describe('Beiträge seit dem letzten eingetragenen Stand', () => {
  // Stand vom 27.12.2025, heute ein Jahr später. 6 % Rendite, 1 % Kosten
  const alt = [{ betrag: 10000, am: '2025-12-27' }];
  const heute = (v: Plan['vorsorgen'][number], t: object) =>
    r(planMit({ ich: neuesIch({ geburtsdatum: '1962-01-10', ...t }), vorsorgen: [v] })).posten[0]!.standJetzt;
  const depot = (t: object = {}) =>
    neuesDepot({ id: 'd', sparrate: 200, rendite: 6, kosten: 1, beginn: 68, staende: alt, einstand: 10000, ...t });
  // n Monate eingezahlt, danach nur noch gewachsen
  const erwartet = (n: number, rate = 200) => 10000 * 1.05 + n * rate * 1.05 ** ((12 - n / 2) / 12);

  it('zählen nur so lange, wie gearbeitet wurde', () => {
    expect(heute(depot(), { arbeitBis: 67 })).toBeCloseTo(erwartet(12), 6);
    expect(heute(depot(), { arbeitBis: 64.5 })).toBeCloseTo(erwartet(7), 6); // bis Juli 2026
    expect(heute(depot(), { arbeitBis: 63 })).toBeCloseTo(erwartet(0), 6);
  });
  it('enden mit dem Sparende und mit dem Beginn der Entnahme', () => {
    expect(heute(depot({ sparBis: 64.5 }), { arbeitBis: 67 })).toBeCloseTo(erwartet(7), 6);
    expect(heute(depot({ beginn: 64.5 }), { arbeitBis: 67 })).toBeCloseTo(erwartet(7), 6);
  });
  it('in der Pause zählt der Beitrag der Pause', () => {
    const mitPause = heute(depot({ pause: { ab: 64.5, jahre: 3, beitrag: 50 } }), { arbeitBis: 67 });
    expect(mitPause).toBeCloseTo(erwartet(7) + 5 * 50 * 1.05 ** (2.5 / 12), 0); // gerechnet wird mit der mittleren Dauer
  });
  it('gelten ebenso für betriebliche Altersvorsorge, Riester und Altersvorsorgedepot', () => {
    const gemeinsam = { id: 'x', kosten: 1, beginn: 68, staende: alt };
    const t = { arbeitBis: 64.5 };
    expect(
      heute(neueBetriebliche({ ...gemeinsam, gesamtrendite: 6, eigen: 150, zuschuss: 50, dynamik: 0 }), t),
    ).toBeCloseTo(erwartet(7), 6);
    expect(
      heute(neuesRiester({ ...gemeinsam, rendite: 6, beitrag: 180, zulageImJahr: 240, verwendung: 'behalten' }), t),
    ).toBeCloseTo(erwartet(7), 6);
  });
  it('im Altersvorsorgedepot mit Zulage, aber nie für die Zeit vor 2027', () => {
    const avd = (am: string, tag: string) =>
      rechne(
        planMit({
          ich: neuesIch({ geburtsdatum: '1962-01-10', arbeitBis: 70 }),
          vorsorgen: [
            neuesAvd({ id: 'a', rendite: 6, kosten: 1, beitrag: 100, beginn: 70, staende: [{ betrag: 10000, am }] }),
          ],
        }),
        'aktuell',
        1,
        tag,
      ).posten[0]!.standJetzt;
    const rate = 100 + (180 + 210) / 12; // 50 % auf die ersten 360 €, 25 % auf den Rest
    expect(avd('2027-12-27', '2028-12-27')).toBeCloseTo(erwartet(12, rate), 6);
    expect(avd('2025-12-27', '2026-12-27')).toBeCloseTo(erwartet(0), 6);
  });
  it('wer schon lange in Rente ist, hat nichts nachgezahlt', () =>
    expect(heute(depot({ beginn: 60 }), { geburtsdatum: '1950-06-10' })).toBeCloseTo(erwartet(0), 6));
  it('beim Beginn der Entnahme fällt nicht das Gesparte der letzten Jahre weg', () => {
    const p = planMit({ ich: neuesIch({ geburtsdatum: '1962-01-10' }), vorsorgen: [depot({ beginn: 65 })] });
    const am = (tag: string) => rechne(p, 'aktuell', 1, tag).posten[0]!.standJetzt;
    // Die Entnahme beginnt im Februar 2027
    expect(Math.abs(am('2027-01-31') - am('2026-12-31'))).toBeLessThan(400);
    expect(Math.abs(am('2027-02-28') - am('2027-01-31'))).toBeLessThan(400);
  });
});

describe('Beginn mitten im Jahr', () => {
  it('verkauft wird in der Mitte der Monate, die noch kommen', () => {
    // Beginn im Oktober 2030, drei Raten in diesem Jahr. 20 % Rendite, damit der Zeitpunkt auffällt, kein Gewinn, also keine Steuer
    const plan = (tag: string) =>
      planMit({
        ich: neuesIch({ geburtsdatum: '1963-09-10', arbeitBis: 60, inflation: 0, status: 'ohne' }),
        vorsorgen: [
          neuesDepot({
            id: 'd',
            sparrate: 0,
            rendite: 20,
            kosten: 0,
            beginn: 67,
            freistellung: 1000,
            staende: [{ betrag: 100000, am: tag }],
            einstand: 100000,
          }),
        ],
        entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 5000 })],
      });
    const ende = (tag: string) =>
      rechne(plan(tag), 'aktuell', 1, tag).jahre.find(j => j.jahr === 2030)!.posten[0]!.stand;
    // Von Januar 2030 an: neun Monate Wachstum, dann drei Raten mit im Mittel anderthalb Monaten bis Silvester
    const vonHand = (monateBisher: number) => {
      let k = 100000 * 1.2 ** (monateBisher / 12);
      for (let m = 0; m < 3; m++) k = (k - 2500) * 1.2 ** (1 / 12) - 2500; // Rate zur Monatsmitte
      return k;
    };
    expect(Math.abs(ende('2029-12-31') / vonHand(9) - 1)).toBeLessThan(0.004);
    expect(Math.abs(ende('2030-06-30') / vonHand(3) - 1)).toBeLessThan(0.004);
  });
});

describe('Reste beim Laden und Vorschlagen', () => {
  it('ein Ereignis findet seinen Vertrag wieder, auch wenn dessen Kennung ersetzt wird', () => {
    const p = planMit({
      ich: ich({ ereignisse: [{ id: 'e', art: 'sparrate', ab: 50, wert: 500, an: true, vorsorge: 'constructor' }] }),
      vorsorgen: [neuesDepot({ id: 'constructor' })],
    });
    const neu = planAus(JSON.parse(JSON.stringify(p)));
    expect(neu.vorsorgen[0]!.id).not.toBe('constructor');
    expect(neu.ich.ereignisse[0]!.vorsorge).toBe(neu.vorsorgen[0]!.id);
  });
  it('„weniger reicht auch“ nennt eine Sparrate in vollen 10 €', () => {
    const p = planMit({ ich: ich({ wunsch: 1500 }) });
    const v = vorschlaege(p, 1, HEUTE).find(x => x.id === 'weniger')!;
    const rate = (Object.values(v.aenderung.vorsorgen)[0] as { sparrate: number }).sparrate;
    expect(rate % 10).toBe(0);
    expect(rate).toBeLessThan(300);
  });
});

describe('Anzeige aus der richtigen Quelle', () => {
  it('das Börsenband in der Entnahme gehört nur zum Depot, nicht zum Altersvorsorgedepot', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neuesDepot({ id: 'd', schwankung: 0, staende: stand(50000), einstand: 50000 }),
        neuesAvd({ id: 'a', staende: stand(50000) }),
      ],
    });
    const v = spanne(p, 'aktuell', 1, HEUTE, 40);
    const e = r(p);
    for (const alter of [40, 55, 70]) {
      const i = e.jahre.findIndex(j => j.alter === alter);
      const nurDepot = e.jahre[i]!.posten.find(q => q.id === 'd')!.stand;
      expect(v.depot[i]!.unten / nurDepot).toBeCloseTo(1, 6); // ohne Schwankung kein Band
      expect(v.depot[i]!.oben / nurDepot).toBeCloseTo(1, 6);
    }
    expect(v.kapital[10]!.oben).toBeGreaterThan(v.kapital[10]!.unten * 1.1); // das Altersvorsorgedepot schwankt
  });
  it('die Monatsrate der Entnahme stammt aus dem ersten vollen Jahr', () => {
    const p = planMit({
      ich: neuesIch({ geburtsdatum: '1980-08-20' }),
      vorsorgen: [neuesDepot({ id: 'd', staende: stand(100000), einstand: 100000 })],
      entnahmen: [neueEntnahme(1, { art: 'prozent', prozent: 10 })],
    });
    const e = r(p);
    const real = (alter: number) => {
      const j = e.jahre.find(x => x.alter === alter)!;
      return j.posten[0]!.brutto / j.preisindex;
    };
    expect(real(67)).toBeGreaterThan(real(68) * 1.01); // im September 2047 begonnen, das Geld wird weniger
    expect(e.entnahme!.monatBrutto / e.entnahme!.preisindex).toBeCloseTo(real(68), 6);
  });
  it('der Rechenweg nennt den Teil, der zu Beginn auf einmal kommt', () => {
    const e = r(planMit({ ich: ich(), vorsorgen: [neuesAvd({ id: 'a', teil: 30 })] }));
    const s = e.rechenweg.a!.find(x => x.label === 'Davon zu Beginn auf einmal')!;
    expect(s.formel).toBe('30 % vom Guthaben');
  });
  it('„lohnt sich bis“ endet, sobald der nächste Euro im Depot mehr bringt', () => {
    const p = planMit({
      ich: ich(),
      vorsorgen: [
        neueGesetzliche({ id: 'g' }),
        neuesAvd({ id: 'a', beitrag: 100 }),
        neuesDepot({ id: 'd', rendite: 6 }),
      ],
    });
    const l = lohntSich(p, 'a', 1, HEUTE)!;
    const schritte = l.zeilen.map((z, i) => {
      const vor = l.zeilen[i - 1] ?? { imVertrag: 0, imDepot: 0 };
      return { beitrag: z.beitrag, lohnt: z.imVertrag - vor.imVertrag >= z.imDepot - vor.imDepot };
    });
    const ende = schritte.findIndex(x => !x.lohnt);
    expect(l.bis).toBe(ende === 0 ? null : (schritte[ende - 1] ?? schritte.at(-1)!).beitrag);
    expect(l.bis).toBeGreaterThanOrEqual(30); // die höchste Zulage gibt es auf die ersten 30 € im Monat
  });
});

describe('Versicherungsjahre bis zum Beginn', () => {
  // Am 10. Januar 1966 geboren. Heute, Ende 2026, sind es 41 Jahre. Ohne Abschlag geht es ab 65 nur mit 45
  const rente = (arbeitBis: number | null) =>
    r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1966-01-10', arbeitBis }),
        vorsorgen: [neueGesetzliche({ id: 'g', beginn: 65, versicherungsjahre: 41 })],
      }),
    ).rente!;
  it('zählen nur so lange weiter, wie gearbeitet wird', () => {
    expect(rente(null).versicherungsjahre).toBeCloseTo(41 + 49 / 12, 6); // Januar 2027 bis Januar 2031
    expect(rente(null).art).toBe('lang45');
    expect(rente(62).versicherungsjahre).toBeCloseTo(41 + 13 / 12, 6);
    expect(rente(62).art).toBe('lang35');
    expect(rente(62).prozent).toBeCloseTo(-7.2, 6);
  });
});

describe('Rechenweg geht auf', () => {
  const schritt = (v: Plan['vorsorgen'][number], label: string | RegExp, t: object = {}) =>
    r(planMit({ ich: ich({ inflation: 0, ...t }), vorsorgen: [v] })).rechenweg[v.id]!.find(s =>
      typeof label === 'string' ? s.label === label : label.test(s.label),
    );
  it('Riester: Stand, Beiträge samt Zulagen und Rendite ergeben das Guthaben', () => {
    const v = neuesRiester({
      id: 'r',
      verwendung: 'behalten',
      beitrag: 100,
      zulageImJahr: 240,
      staende: stand(5000),
      beginn: 67,
    });
    const formel = schritt(v, 'Guthaben zum Beginn')!.formel;
    // Januar 2027 bis einschließlich Dezember 2058
    expect(formel).toContain('5.000 € Stand + 46.080 € Beiträge und Zulagen');
    const zahlen = [...formel.matchAll(/([\d.]+) €/g)].map(m => Number(m[1]!.replaceAll('.', '')));
    expect(Math.abs(zahlen[0]! + zahlen[1]! + zahlen[2]! - zahlen[3]!)).toBeLessThanOrEqual(1);
  });
  it('Rentenpunkte: Ein Schritt „dazu oder weg“ steht nur da, wenn sich etwas ändert', () => {
    const g = neueGesetzliche({ id: 'g' });
    const labels = (t: object) =>
      r(planMit({ ich: ich(t), vorsorgen: [g] }))
        .rechenweg.g!.map(s => s.label)
        .join('|');
    expect(labels({ arbeitBis: 60 })).not.toBe(labels({}));
  });
  it('Kosten eines Jahres: Kostensatz auf das mittlere Guthaben', () => {
    const e = r(
      planMit({
        ich: ich(),
        vorsorgen: [
          neuesDepot({ id: 'd', sparrate: 0, rendite: 6, kosten: 1, staende: stand(100000), einstand: 100000 }),
        ],
      }),
    );
    const [a, b] = e.jahre;
    const mittel = (a!.posten[0]!.stand + b!.posten[0]!.stand) / 2;
    expect(b!.posten[0]!.kosten / (mittel * 0.01)).toBeCloseTo(1, 2);
  });
});
