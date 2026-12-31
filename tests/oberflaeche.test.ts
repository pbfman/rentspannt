import { readFileSync } from 'node:fs';
// Kleine Helfer der Oberfläche: Zahlen lesen und schreiben, Namen, CSV, Anlegen von Simulationen und Szenarien
import { describe, expect, it } from 'vitest';
import { beispielPlan } from '../src/daten/beispiel';
import {
  leereSimulation,
  MAX_PLAENE,
  neueEntnahme,
  neuerPlan,
  neuesIch,
  SIM_IDS,
  type Simulation,
} from '../src/daten/modell';
import { freieSim, legeEntnahmeAn, legeSimAn, merkeZeig, neuerPosten, platzFuerSim } from '../src/oberflaeche/aktionen';
import { csv } from '../src/oberflaeche/datei';
import { dauer, e10, e1k, eur, monatName, nf, pm, tag, zahl } from '../src/oberflaeche/format';
import { entnahmeName, ereignisText, erreichteEreignisse, simName, stilS } from '../src/oberflaeche/namen';
import { HEUTE } from './hilfen';

describe('Zahlen lesen, wie Menschen sie tippen', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1234,5', 1234.5],
    ['1.234', 1234],
    ['1.234.567', 1234567],
    ['2.5', 2.5],
    ['0.07', 0.07],
    ['4.200 €', 4200],
    ['−3,5', -3.5],
    ['-3', -3],
    ['  12 ', 12],
  ])('%s ist %d', (text, soll) => expect(zahl(text, -1e9, 1e9)).toBe(soll));
  it('ohne Zahl kommt nichts, sonst gilt der erlaubte Bereich', () => {
    for (const t of ['', 'abc', '€', '-', ',']) expect(zahl(t, 0, 10)).toBeNull();
    expect(zahl('99', 0, 10)).toBe(10);
    expect(zahl('-5', 0, 10)).toBe(0);
  });
});

describe('Zahlen schreiben', () => {
  it('auf Deutsch, mit echtem Minus und nie „−0“', () => {
    expect(nf(1234.567, 2)).toBe('1.234,57');
    expect(nf(-3.5, 1)).toBe('−3,5');
    expect(nf(-0)).toBe('0');
    expect(eur(-1499.6)).toBe('−1.500 €');
    expect(e10(2847)).toBe('2.850 €');
    expect(e1k(240_499)).toBe('240.000 €');
    expect([pm(50), pm(-50), pm(0)]).toEqual(['+50 €', '−50 €', '+0 €']);
  });
  it('Datum, Dauer und Monat', () => {
    expect(tag('2026-01-05')).toBe('5.1.2026');
    expect([dauer(67), dauer(66 + 10 / 12), dauer(65 + 1 / 12)]).toEqual([
      '67 Jahre',
      '66 Jahre und 10 Monate',
      '65 Jahre und 1 Monat',
    ]);
    expect(monatName(2058 * 12 + 6)).toBe('Juli 2058');
  });
});

describe('CSV', () => {
  it('mit Semikolon, Komma in Zahlen und Marke für Excel', () =>
    expect(
      csv([
        ['Alter', 'Stand'],
        [67, 1234.5],
      ]),
    ).toBe('﻿Alter;Stand\r\n67;1234,50'));
  it('Sonderzeichen stehen in Anführungszeichen', () =>
    expect(csv([['a;b', 'sagt "ja"', 'zwei\nZeilen', 'einfach']])).toBe('﻿"a;b";"sagt ""ja""";"zwei\nZeilen";einfach'));
});

describe('Namen von Simulationen', () => {
  const plan = beispielPlan(HEUTE);
  const name = (s: Partial<Simulation>) => simName(plan, { ...leereSimulation('A'), ...s });
  it('beschreiben, was anders ist', () => {
    expect(name({})).toBe('Noch wie aktuell');
    expect(name({ name: 'Mein Plan', ich: { inflation: 3 } })).toBe('Mein Plan');
    expect(name({ vorsorgen: { d: { sparrate: 410 } } })).toBe('Depot 410 €');
    expect(name({ vorsorgen: { d: { aus: true } } })).toBe('ohne Depot');
    expect(name({ vorsorgen: { g: { beginn: 70 }, b: { beginn: 70 }, d: { beginn: 70 } } })).toBe('Alles ab 70');
    expect(name({ vorsorgen: { d: { pause: { ab: 40, jahre: 1, beitrag: 0 } } } })).toBe('Depot 1 Jahr Pause');
    expect(name({ vorsorgen: { d: { rendite: 4 } } })).toBe('Depot geändert');
    expect(name({ ich: { arbeitBis: 63 } })).toBe('Arbeiten bis 63');
    expect(name({ ich: { inflation: 3.5 } })).toBe('Inflation 3,5 %');
    expect(name({ ich: { brutto: 5000 } })).toBe('Gehalt 5.000 €');
    expect(name({ ich: { kirche: true } })).toBe('Annahmen geändert');
    expect(name({ entnahme: 1 })).toBe('Entnahme 1: Aufbrauchen bis 95');
    expect(name({ ereignisAn: { x: false } })).toBe('Ereignisse geändert');
  });
  it('nennen höchstens zwei Dinge', () =>
    expect(name({ ich: { inflation: 3 }, vorsorgen: { d: { sparrate: 0 }, b: { aus: true } } })).toMatch(
      /^[^,]+, [^,]+ …$/,
    ));
  it('Ereignisse stehen im Klartext', () => {
    const e = { id: 'x', an: true, ab: 50, vorsorge: 'd' };
    const text = (art: Parameters<typeof ereignisText>[0]['art'], wert: number) =>
      ereignisText({ ...e, art, wert }, plan.vorsorgen);
    expect(text('arbeitszeit', 80)).toBe('Arbeitszeit 80 % ab 50');
    expect(text('gehalt', -10)).toBe('Gehalt −10 % ab 50');
    expect(text('sparrate', 200)).toBe('Depot: 200 € im Monat ab 50');
    expect(text('einmalzahlung', 5000)).toBe('Depot: einmal 5.000 € mit 50');
    expect(text('ruhen', 0)).toBe('Depot ruht ab 50');
  });
});

describe('Erreichte Ereignisse', () => {
  // Am 15. Juni 1975 geboren, Teilzeit ab 53: zählt ab Januar 2028 bis zum 54. Geburtstag
  const am = (heute: string, an = true) =>
    erreichteEreignisse(
      neuerPlan({
        ich: neuesIch({
          geburtsdatum: '1975-06-15',
          ereignisse: [{ id: 'e', art: 'arbeitszeit', ab: 53, wert: 60, an }],
        }),
      }),
      heute,
    );
  it('melden sich im Jahr, in dem sie gelten, und wenn sie nicht mehr zählen', () => {
    const text = 'Arbeitszeit 60 % ab 53';
    expect(am('2027-12-31')).toEqual([]);
    expect(am('2028-01-01')).toEqual([{ text, vorbei: false }]);
    expect(am('2029-06-14')).toEqual([{ text, vorbei: false }]);
    expect(am('2029-06-15')).toEqual([{ text, vorbei: true }]);
  });
  it('ausgeschaltete nie', () => expect(am('2029-06-15', false)).toEqual([]));
});

describe('Namen von Entnahme-Szenarien', () => {
  it.each([
    [{}, 'Aufbrauchen bis 95'],
    [{ art: 'erhalten' }, 'Kapital erhalten'],
    [{ art: 'fest', betrag: 800 }, 'Fest 800 €'],
    [{ art: 'prozent', prozent: 3.5 }, '3,5 % im Jahr'],
    [{ art: 'leitplanken', betrag: 900 }, 'Leitplanken ab 900 €'],
    [{ ab: 70 }, 'Aufbrauchen bis 95 ab 70'],
    [{ boerse: 'crash', crashAlter: 69 }, 'Aufbrauchen bis 95, Crash mit 69'],
    [{ boerse: 'schwach' }, 'Aufbrauchen bis 95, schwache Jahre'],
    [{ name: 'Reisen' }, 'Reisen'],
  ] as const)('%o heißt %s', (teil, soll) => expect(entnahmeName(neueEntnahme(1, teil))).toBe(soll));
});

describe('Anlegen', () => {
  const plan = () => neuerPlan({ vorsorgen: beispielPlan(HEUTE).vorsorgen });
  const aenderung = (sparrate: number) => ({ ich: {}, vorsorgen: { d: { sparrate } }, dazu: [] });
  it('zehn Simulationen in Reihenfolge, die elfte nicht mehr', () => {
    const p = plan();
    expect(SIM_IDS.map((_, i) => legeSimAn(p, aenderung(i)))).toEqual(SIM_IDS);
    expect(platzFuerSim(p)).toBe(false);
    expect(freieSim(p)).toBeNull();
    expect(legeSimAn(p, aenderung(99))).toBeNull();
    expect(p.simulationen.map(s => s.vorsorgen.d!.sparrate)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('eine leere wird zuerst gefüllt, eine gelöschte Kennung neu vergeben', () => {
    const p = plan();
    legeSimAn(p, aenderung(1));
    legeSimAn(p, aenderung(2));
    p.simulationen = p.simulationen.filter(s => s.id !== 'A');
    expect(legeSimAn(p, aenderung(3))).toBe('A');
    p.simulationen[1] = leereSimulation('B');
    expect(legeSimAn(p, aenderung(4))).toBe('B');
  });
  it('Szenarien: Kopie, Crash, später', () => {
    const p = plan();
    p.entnahmen[0]!.name = 'Mein';
    expect(legeEntnahmeAn(p, 'kopie', 67, 1)).toBe(2);
    expect(p.entnahmen[1]!.name).toBeUndefined();
    legeEntnahmeAn(p, 'crash', 67, 1);
    legeEntnahmeAn(p, 'spaeter', 67, 1);
    legeEntnahmeAn(p, 'fest', 67, 1);
    expect(p.entnahmen[2]).toMatchObject({ boerse: 'crash', crashAlter: 68 });
    expect(p.entnahmen[3]).toMatchObject({ art: 'aufbrauchen', ab: 70 });
    expect(p.entnahmen[4]).toMatchObject({ art: 'fest' });
    while (p.entnahmen.length < MAX_PLAENE) legeEntnahmeAn(p, 'kopie', 67, 1);
    expect(legeEntnahmeAn(p, 'kopie', 67, 1)).toBeNull();
    expect(new Set(p.entnahmen.map(e => e.id)).size).toBe(MAX_PLAENE);
  });
  it('im Vergleich rückt die älteste Linie nach, wenn fünf voll sind', () => {
    expect(merkeZeig(['A', 'B'], 'B')).toEqual(['A', 'B']);
    expect(merkeZeig(['A', 'B', 'C', 'D', 'E'], 'F')).toEqual(['B', 'C', 'D', 'E', 'F']);
  });
  it('neue Vorsorge beginnt nie in der Vergangenheit und bleibt in ihren Grenzen', () => {
    const p = plan();
    p.ich.geburtsdatum = '1958-01-01'; // 68 Jahre
    expect(neuerPosten('depot', p, HEUTE, 67).beginn).toBe(69);
    expect(neuerPosten('avd', p, HEUTE, 67).beginn).toBe(69);
    expect(neuerPosten('gesetzlich', p, HEUTE, 67).beginn).toBe(67); // die Rente darf schon laufen
    p.ich.geburtsdatum = '1950-01-01';
    expect(neuerPosten('avd', p, HEUTE, 67).beginn).toBe(70);
    expect(neuerPosten('betrieblich', p, HEUTE, 67).beginn).toBe(75);
  });
  it('die Rentenauskunft stammt aus dem laufenden Halbjahr', () => {
    expect(neuerPosten('gesetzlich', plan(), '2027-06-30')).toMatchObject({ briefJahr: 2027, briefHalbjahr: 1 });
    expect(neuerPosten('gesetzlich', plan(), '2027-07-01')).toMatchObject({ briefJahr: 2027, briefHalbjahr: 2 });
  });
  it('weitere Verträge bekommen eine Nummer', () => {
    const p = plan();
    expect(neuerPosten('depot', p, HEUTE).name).toBe('Depot 2');
    expect(neuerPosten('riester', p, HEUTE).name).toBe('Riester-Vertrag');
  });
});

describe('Linien im Vergleich', () => {
  it('jede Simulation und „Aktuell“ sehen verschieden aus', () => {
    const stile = ['aktuell', ...SIM_IDS].map(id => JSON.stringify(stilS(id)));
    expect(new Set(stile).size).toBe(11);
  });
});

it('das Fenster hinter der Statusleiste hat die Farbe der Seite', () => {
  const weiss = (x: string) => x.replace(/^#fff$/, '#ffffff');
  const [, hell, dunkel] = /--bg: light-dark\((#\w+), (#\w+)\)/.exec(readFileSync('src/oberflaeche/app.css', 'utf8'))!;
  expect(readFileSync('src/oberflaeche/geraet.ts', 'utf8')).toContain(
    `farbe: dunkel ? '${dunkel}' : '${weiss(hell!)}'`,
  );
});
it('die Browserleiste hat dieselbe Farbe wie der Himmel der Startseite, hell und dunkel', () => {
  const [, hell, dunkel] = /--himmel: light-dark\((#\w+), (#\w+)\)/.exec(
    readFileSync('src/oberflaeche/app.css', 'utf8'),
  )!;
  expect(readFileSync('src/oberflaeche/ansicht.ts', 'utf8')).toContain(`? '${dunkel}' : '${hell}'`);
  expect(readFileSync('index.html', 'utf8')).toContain(`content="${hell}"`);
});

it('das Börsenband in den Diagrammen hebt sich hell und dunkel vom Hintergrund ab', () => {
  const css = readFileSync('src/oberflaeche/app.css', 'utf8');
  const farben = (name: string) => new RegExp(`--${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(css)!.slice(1);
  const lang = (f: string) => (f.length === 4 ? [...f.slice(1)].map(x => x + x).join('') : f.slice(1));
  // Helligkeit nach WCAG
  const helligkeit = (f: string) => {
    const [r, g, b] = [0, 2, 4].map(i => {
      const x = parseInt(lang(f).slice(i, i + 2), 16) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const kontrast = (a: string, b: string) => {
    const [x, y] = [helligkeit(a), helligkeit(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };
  const band = farben('sky');
  farben('bg').forEach((grund, i) => expect(kontrast(grund, band[i]!), i ? 'dunkel' : 'hell').toBeGreaterThan(1.8));
  // Der Ton der Startseite wäre im Dunkeln zu schwach
  expect(kontrast(farben('bg')[1]!, farben('himmel')[1]!)).toBeLessThan(1.8);
});
