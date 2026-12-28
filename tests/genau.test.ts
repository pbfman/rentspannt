// Einzelne Rechenstellen von Hand nachgerechnet. Anlass war ein Probelauf mit absichtlich verfälschten Formeln.
import { describe, expect, it } from 'vitest';
import { neueBetriebliche, neueEntnahme, neueGesetzliche, neuerPlan, neuesAvd, neuesDepot, neuesIch, neuesRiester, type Plan } from '../src/daten/modell';
import { altersText, besteAufteilung, grenzen, hochgerechnet, isoDatum, nettoHeute, nettoKostenBav, rateAufbrauchen, rechne, spanne } from '../src/rechnung';
import { auftrag } from '../src/rechnung/auftrag';
import { laufe } from '../src/rechnung/schleife';
import { lage } from '../src/daten/welt';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan) => rechne(p, 'aktuell', 1, HEUTE);
const roh = (p: Plan) => laufe(auftrag(p, lage(p, 'aktuell'), p.entnahmen[0]!, HEUTE));
const ich = (t = {}) => neuesIch({ geburtsdatum: '1991-12-15', brutto: 4200, ...t });
// Tarif 2026 von Hand (§ 32a EStG)
const est = (x: number) => { x = Math.floor(x); if (x <= 12348) return 0; if (x <= 17799) { const y = (x - 12348) / 1e4; return (914.51 * y + 1400) * y; } if (x <= 69878) { const z = (x - 17799) / 1e4; return (173.1 * z + 2397) * z + 1034.87; } return 0.42 * x - 11135.63; };

describe('Selbstständige', () => {
  it('zahlen Kranken- und Pflegekasse ganz selbst, sonst nichts', () => {
    // 4.000 € im Monat: 14,0 % ohne Krankengeld + 2,9 % + 3,6 %; der Beitrag mindert die Steuer, dazu 36 € Pauschale
    const beitrag = 48000 * (0.14 + 0.029 + 0.036), netto = nettoHeute(neuesIch({ status: 'selbst', brutto: 4000, kinder: 1 }), neuerPlan(), 0, 2026);
    expect(Math.abs(netto - (48000 - beitrag - est(48000 - beitrag - 36)) / 12)).toBeLessThan(0.1);
  });
  it('kinderlos kommen 0,6 % dazu, mit vier Kindern 0,75 % weniger', () => {
    const n = (kinder: number) => { const b = 48000 * (0.14 + 0.029 + 0.036 + (kinder ? -0.0025 * Math.max(0, kinder - 1) : 0.006)); return (48000 - b - est(48000 - b - 36)) / 12; };
    for (const k of [0, 2, 4]) expect(Math.abs(nettoHeute(neuesIch({ status: 'selbst', brutto: 4000, kinder: k }), neuerPlan(), 0, 2026) - n(k))).toBeLessThan(0.1);
  });
});

describe('Riester', () => {
  it('ins AVD übertragen, ohne eigenes AVD: wächst mit 5,5 % und zahlt bis 95', () => {
    const e = r(planMit({ ich: ich(), vorsorgen: [neuesRiester({ id: 'r', verwendung: 'uebertragen', staende: stand(10000), wechselkosten: 300, beginn: 67 })] }));
    // Januar 2027 bis Dezember 2058: 32 Jahre
    expect(e.posten[0]!.kapital).toBeCloseTo(9700 * 1.055 ** 32, 0); expect(e.posten[0]!.brutto).toBeCloseTo(9700 * 1.055 ** 32 / 28 / 12, 1);
  });
  it('zugesagt sind die Einzahlungen mal Rentenfaktor', () => {
    const x = r(planMit({ ich: ich(), vorsorgen: [neuesRiester({ id: 'r', verwendung: 'ruhen', staende: stand(8000), eingezahlt: 9000, rendite: 3, rentenfaktor: 30 })] })).posten[0]!;
    expect(x.garantiert).toBeCloseTo(27, 9); expect(x.kapitalGarantiert).toBe(9000); expect(x.kapital).toBeCloseTo(8000 * 1.03 ** 32, 4); expect(x.brutto).toBeCloseTo(8000 * 1.03 ** 32 / 1e4 * 30, 6);
  });
  it('ein späterer Riester-Beginn verschiebt „alles läuft“, ein übertragener Vertrag nicht', () => {
    const p = (t: object) => r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', beginn: 67 }), neuesRiester({ id: 'r', beginn: 70, staende: stand(5000), ...t }), neuesAvd({ id: 'a', beginn: 67 })] })).vollAlter;
    expect(p({ verwendung: 'ruhen' })).toBe(70); expect(p({ verwendung: 'behalten' })).toBe(70); expect(p({ verwendung: 'uebertragen' })).toBe(67);
  });
});

describe('Leitplanken', () => {
  const p = (t: object) => r(planMit({ ich: neuesIch({ geburtsdatum: '1960-01-01', arbeitBis: 66 }), vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, kosten: 0, beginn: 67, staende: stand(400000), einstand: 400000 })], entnahmen: [neueEntnahme(1, { art: 'leitplanken', betrag: 1000, untergrenze: 500, obergrenze: 3000, ...t })] })).jahre.filter(j => j.posten[0]!.brutto > 0).map(j => j.posten[0]!.brutto / j.preisindex);
  it('Obergrenze: Die Rate steigt mit dem Depot, aber nie darüber', () => { const x = p({ rendite: 9, obergrenze: 1300 }); expect(x[0]).toBeCloseTo(1000, 6); expect(Math.max(...x)).toBeCloseTo(1300, 6); expect(Math.max(...p({ rendite: 9 }))).toBeGreaterThan(1500); });
  it('Untergrenze: Die Rate sinkt, aber nie darunter, solange Geld da ist', () => { const x = p({ rendite: 0, betrag: 1500, untergrenze: 1200 }).filter((_, i) => i < 12); expect(Math.min(...x)).toBeCloseTo(1200, 6); expect(Math.min(...p({ rendite: 0, betrag: 1500 }).filter((_, i) => i < 12))).toBeLessThan(1200); });
  it('Schritte von genau 10 %', () => { const x = p({ rendite: 9 }), s = x.slice(1).map((v, i) => v / x[i]!).filter(q => Math.abs(q - 1) > 1e-9); expect(s.length).toBeGreaterThan(1); for (const q of s) expect(q).toBeCloseTo(1.1, 9); });
});

describe('AVD: zwölf Jahre zählen ab dem ersten Beitrag', () => {
  const p = (ab: number) => planMit({ ich: ich({ ereignisse: [{ id: 'e', art: 'sparrate', ab, wert: 500, vorsorge: 'a', an: true }] }), vorsorgen: [neuesAvd({ id: 'a', beitrag: 0, kosten: 0, rendite: 6, erstattung: 'ausgeben', beginn: 67 })] });
  // Beginn 2059. Der Anteil des Gewinns ist bei 13 und 11 Jahren ähnlich, die Steuer darauf halb oder ganz
  const pflicht = (ab: number) => { const d = roh(p(ab)).detail.get('a')!; return d.steuerpflichtig / d.vollBrutto; };
  // „Alter“ zählt nach Kalenderjahr: ab 57 heißt ab 2048, bis 2059 also elf Jahre
  it('mit 14 Jahren Laufzeit weniger steuerpflichtig als mit 11', () => expect(pflicht(54)).toBeLessThan(pflicht(57) - 0.05));
});

describe('Beste Aufteilung', () => {
  const p = planMit({ vorsorgen: [neueBetriebliche({ id: 'b', eigen: 200, zuschuss: 50, staende: stand(3000) }), neuesAvd({ id: 'a', beitrag: 80 }), neuesDepot({ id: 'd', sparrate: 300, staende: stand(10000) })] }), b = besteAufteilung(p, 1, HEUTE)!;
  it('Aufwand: Sparrate + AVD + was die bAV netto kostet', () => { expect(b.budget).toBe(Math.round(300 + 80 + 200 * nettoKostenBav(p, 200, 2026))); expect(b.jetzt).toMatchObject({ depot: 300, avd: 80, bavEigen: 200, bavGesamt: 250 }); });
  it('jede Aufteilung kostet gleich viel', () => { const f = nettoKostenBav(p, 200, 2026); for (const x of [b.beste, b.nurDepot]) expect(Math.abs(x.depot + x.avd + x.bavEigen * f - b.budget)).toBeLessThan(3); });
});

describe('Betriebliche Altersvorsorge', () => {
  it('älterer Stand: 50 % Fonds mit 6 %, Rest 3 %, 1 % Kosten, dazu die Beiträge', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g' }), neueBetriebliche({ id: 'b', eigen: 80, zuschuss: 20, kosten: 1, staende: [{ betrag: 10000, am: '2024-12-27' }] })] });
    expect(r(p).posten[1]!.standJetzt).toBeCloseTo(10000 * 1.035 ** 2 + 2400 * 1.035, 6);   // 24 Beiträge, im Mittel ein Jahr verzinst
  });
  it('Beginn mit 63: erwarteter und zugesagter Rentenfaktor je Jahr 3 % niedriger', () => {
    const x = r(planMit({ ich: ich(), vorsorgen: [neueBetriebliche({ id: 'b', eigen: 0, zuschuss: 0, beginn: 63, rentenfaktor: 30, rentenfaktorGarantiert: 20, garantie: 80, staende: stand(10000), fondsanteil: 0, renditeRest: 1, kosten: 1 })] })).posten[0]!;
    expect(x.brutto).toBeCloseTo(30 * 0.88, 9); expect(x.garantiert).toBeCloseTo(0.8 * 20 * 0.88, 9);
  });
});

describe('Arbeitslos', () => {
  const p = (status: 'angestellt' | 'alg', pause?: { ab: number; jahre: number; beitrag: number }) => r(planMit({ ich: ich({ status }), vorsorgen: [neueGesetzliche({ id: 'g', pauseAnteil: 80, ...(pause ? { pause } : {}) }), neuesAvd({ id: 'a' }), neuesDepot({ id: 'd', sparrate: 0 })] })), zufluss = (e: ReturnType<typeof r>, j: number) => e.jahre.find(x => x.jahr === j)!.posten.find(q => q.id === 'd')!.zufluss;
  it('nach der Pause zählt wieder das volle Gehalt, auch für die Steuer', () => { const a = p('angestellt'), b = p('alg', { ab: 35, jahre: 2, beitrag: 0 }); expect(zufluss(b, 2031)).toBeCloseTo(zufluss(a, 2031), 6); expect(zufluss(b, 2027)).toBe(0); });
});

describe('Formeln', () => {
  it('ohne Zins ist die Rate Kapital durch Monate', () => { expect(rateAufbrauchen(12000, 0, 12)).toBeCloseTo(1000, 9); expect(rateAufbrauchen(12000, 1e-12, 24)).toBeCloseTo(500, 6); });
  it('Hochrechnen: ein Jahr mit 12 %', () => { expect(hochgerechnet(100, 0, 0.12, 12)).toBeCloseTo(112, 9); expect(hochgerechnet(0, 10, 0.21, 24)).toBeCloseTo(240 * 1.21, 9); });
  it('Rentenreform, Jahrgang 1968: nach 35 Jahren frühestens mit 64, davor bleibt es bei 63', () => { const R = { abschlagLang35: 0.004, monateJeJahrgang: 0.6 }; expect(grenzen(1968, R)).toMatchObject({ regel: 67, lang35: 64 }); expect(grenzen(1967, R)).toMatchObject({ regel: 67, lang35: 63 }); });
});

describe('Pause mit Arbeitslosengeld und zwei betrieblichen Verträgen', () => {
  it('80 % der Punkte vom Brutto ohne beide eigenen Anteile', () => {
    // Von 45 bis 47 zählen 80 % von (4.200 − 100 − 60) × 12 ÷ 51.944; der Brief hatte dafür 100 % gerechnet
    const e = r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1700.8, pauseAnteil: 80, pause: { ab: 45, jahre: 2, beitrag: 0 } }), neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 0 }), neueBetriebliche({ id: 'c', eigen: 60, zuschuss: 0 })] }));
    expect(e.rente!.punkte).toBeCloseTo(40 - 2 * 0.2 * 4040 * 12 / 51944, 6);
  });
});

describe('Beste Aufteilung, Grenzen', () => {
  const p = planMit({ ich: ich({ brutto: 8000 }), vorsorgen: [neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 100, rentenfaktor: 45, kosten: 0 }), neuesDepot({ id: 'd', sparrate: 900, rendite: 1 })] }), b = besteAufteilung(p, 1, HEUTE)!;
  it('der eigene Anteil bleibt im beitragsfreien Rahmen (4 % der Beitragsgrenze), der Zuschuss kommt dazu', () => { expect(b.beste.bavEigen).toBeGreaterThan(280); expect(b.beste.bavEigen).toBeLessThanOrEqual(101400 * 0.04 / 12 + 5); expect(b.beste.bavGesamt).toBe(b.beste.bavEigen * 2); });
});


describe('Vergleich über die ganze Rentenzeit', () => {
  it('gleichwertiger Betrag: Netto je Jahr mit der realen Rendite des Depots abgezinst, bis 95', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1500 }), neuesDepot({ id: 'd', sparrate: 200, rendite: 7, kosten: 0.5 })], entnahmen: [neueEntnahme(1, { bis: 88 })] });
    const e = r({ ...p, entnahmen: [neueEntnahme(1, { bis: 95 })] }), v = 1.02 / 1.065, j0 = e.jahre.find(j => j.preisindex === e.preisindex)!.jahr;
    let wert = 0, faktor = 0; for (const j of e.jahre.filter(x => x.jahr >= j0 && x.alter <= 95)) { wert += j.netto / j.preisindex * v ** (j.jahr - j0); faktor += v ** (j.jahr - j0); }
    expect(besteAufteilung(p, 1, HEUTE)!.jetzt.netto).toBeCloseTo(wert / faktor, 6);
  });
  it('bringt das Depot weniger als die Inflation, wird nicht aufgezinst', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1500 }), neuesDepot({ id: 'd', sparrate: 200, rendite: 0, kosten: 0.5 })] }), e = r(p), z = e.jahre.filter(x => x.preisindex >= e.preisindex && x.alter <= 95).map(j => j.netto / j.preisindex);
    expect(besteAufteilung(p, 1, HEUTE)!.jetzt.netto).toBeCloseTo(z.reduce((a, b) => a + b, 0) / z.length, 6);
  });
});

describe('Jahr für Jahr', () => {
  it('Stand vorher + Zugänge + Rendite − Kosten − Auszahlung − Steuern = Stand nachher, auch bei hohen Steuern', () => {
    const p = planMit({ ich: ich(), vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, ausschuettend: true, rendite: 6, kosten: 1, staende: stand(900000), einstand: 100000 })] }), e = r(p); let vor = 900000;
    for (const j of e.jahre.filter(x => x.alter < 66)) {
      const q = j.posten[0]!; expect(vor + q.einzahlung + q.zufluss + q.rendite - q.kosten - q.auszahlung - q.steuerJahr).toBeCloseTo(q.stand, 4);
      expect(Math.abs(q.rendite / ((vor + q.stand) / 2) - 0.06)).toBeLessThan(0.002); vor = q.stand;   // 6 % vor Kosten, die Steuer steckt nicht in der Rendite
    }
  });
  it('Alter in Worten', () => { expect(altersText(67)).toBe('67'); expect(altersText(66 + 10 / 12)).toBe('66 Jahren und 10 Monaten'); expect(altersText(66 + 11 / 12)).toBe('66 Jahren und 11 Monaten'); expect(altersText(65 + 1 / 12)).toBe('65 Jahren und 1 Monat'); });
});

describe('Private Krankenkasse und Steuer bei laufender Rente', () => {
  const rentner = (t: object, rente = 2000) => planMit({ ich: neuesIch({ geburtsdatum: '1955-03-14', kinder: 1, ...t }), vorsorgen: [neueGesetzliche({ id: 'g', rente, beginn: 66 })] });
  it('eigener Beitrag abzüglich des halben allgemeinen Beitrags auf die Rente', () => {
    const e = r(rentner({ kvAlter: 'privat', pkvBeitrag: 600 })), j = e.jahre[0]!;   // 2027: 2 % teurer als 2026
    expect(j.posten[0]!.krankenkasse).toBeCloseTo(600 * 1.02 - j.posten[0]!.brutto * (0.146 + 0.029) / 2, 6);
  });
  it('beginnt die Rechnung mitten im Jahr, gilt der Steuersatz des ganzen Jahres', () => {
    // Beginn 2021: 81 % steuerpflichtig. Juni bis Dezember 2026, gerechnet wird aufs Jahr
    const e = rechne(rentner({}, 3000), 'aktuell', 1, '2026-05-31'), q = e.jahre[0]!.posten[0]!, m = 7, frei = 3000 * 12 * 0.19;
    const jahr = (q.brutto * m - frei * m / 12 - q.krankenkasse * m) * 12 / m - 102 - 36; expect(Math.abs(q.steuer * 12 - est(jahr))).toBeLessThan(1);
  });
});

describe('Sicherer Teil und Entnahme', () => {
  it('sicher ist an der bAV der Anteil der zugesagten Rente am Netto', () => {
    const x = r(planMit({ ich: ich(), vorsorgen: [neueGesetzliche({ id: 'g' }), neueBetriebliche({ id: 'b', eigen: 300, zuschuss: 100, staende: stand(20000) })] })).posten[1]!;
    expect(x.sicher).toBeCloseTo(x.netto * x.garantiert / x.brutto, 9); expect(x.sicher).toBeLessThan(x.netto * 0.8);
  });
  it('mit Einmalentnahme: Die Jahresrechnung geht auf, niedrigste und höchste Rate sind gleich, wenn keine Steuer anfällt', () => {
    const e = r(planMit({ ich: ich({ inflation: 0 }), vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, rendite: 0, kosten: 0, staende: stand(120000), einstand: 120000 })], entnahmen: [neueEntnahme(1, { einmal: 8000, bis: 95 })] })), beginn = e.jahre.find(j => j.posten[0]!.auszahlung > 0)!;
    // 112.000 € auf 28 Jahre: 333,33 € im Monat
    expect(beginn.posten[0]!.auszahlung).toBeCloseTo(8000 + 112000 / 28, 6); expect(beginn.posten[0]!.stand).toBeCloseTo(112000 * 27 / 28, 6); expect(e.entnahme!.niedrigste).toBeCloseTo(1000 / 3, 6); expect(e.entnahme!.hoechste).toBeCloseTo(1000 / 3, 6);
    expect(e.entnahme!.aufEinmal).toMatchObject({ steuer: 0 }); expect(e.entnahme!.aufEinmal.netto).toBeCloseTo(120000, 6);
  });
  it('Datum in der eigenen Zeitzone, auch kurz nach Mitternacht', () => expect(isoDatum({ getTime: () => Date.UTC(2026, 11, 31, 23, 30), getTimezoneOffset: () => -60 } as Date)).toBe('2027-01-01'));
});

describe('Summen und Bänder', () => {
  const p = planMit({ ich: ich(), vorsorgen: [neueBetriebliche({ id: 'b', beginn: 65, staende: stand(20000) }), neuesDepot({ id: 'd', beginn: 67, staende: stand(30000), einstand: 30000 }), neuesAvd({ id: 'a', beginn: 66 })] });
  it('Kapital ist die Summe der Guthaben zum jeweiligen Beginn, in Preisen desselben Jahres', () => { const e = r(p); expect(e.kapital / e.preisindex).toBeCloseTo(e.posten.reduce((s, x) => s + x.kapital / x.kapitalIndex, 0), 6); expect(e.kapital).toBeGreaterThan(Math.max(...e.posten.map(x => x.kapital))); });
  it('das Depotband enthält nur Depots und liegt um den erwarteten Stand', () => {
    const e = r(p), s = spanne(p, 'aktuell', 1, HEUTE, 200), i = e.jahre.findIndex(j => j.alter === 60), d = e.jahre[i]!.posten.find(x => x.id === 'd')!.stand;
    expect(s.depot[i]!.unten).toBeGreaterThan(0); expect(s.depot[i]!.unten).toBeLessThan(d); expect(s.depot[i]!.oben).toBeGreaterThan(d); expect(s.kapital[i]!.unten).toBeGreaterThan(s.depot[i]!.unten);
  });
});

describe('AVD, kurze Laufzeit', () => {
  it('die Hälfte gilt, sobald zwölf Jahre voll sind, auch während der Auszahlung', () => {
    // Geboren Dezember 1964, Beginn Januar 2032 mit fünf Jahren Laufzeit. Ab 2039 sind zwölf Jahre voll.
    const e = roh(planMit({ ich: neuesIch({ geburtsdatum: '1964-12-15', brutto: 4200, inflation: 0, steuergrenzenWachsen: true }), vorsorgen: [neueGesetzliche({ id: 'g', rente: 2500, rentenPlus: null }), neuesAvd({ id: 'a', beitrag: 570, rendite: 6, kosten: 0, erstattung: 'ausgeben' })] }));
    const quote = (j: number) => { const q = e.jahre.find(x => x.jahr === j)!.posten.find(x => x.id === 'a')!; return q.steuer / q.brutto; };
    expect(quote(2039)).toBeLessThan(quote(2038) * 0.97); expect(quote(2038)).toBeGreaterThan(quote(2037) * 0.98);
  });
});

describe('Einmalige Einzahlungen', () => {
  const p = (d: object, i = {}) => r(planMit({ ich: ich(i), vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, rendite: 0, kosten: 0, staende: stand(1000), einstand: 1000, ...d }), neuesDepot({ id: 'e', sparrate: 0, rendite: 0, kosten: 0, staende: stand(500), einstand: 500 })] }));
  it('„Einmalig dazu“ zählt sofort und als eigene Einzahlung', () => { const x = p({ einmalig: 4000 }); expect(x.posten[0]!.kapital).toBeCloseTo(5000, 6); expect(x.posten[0]!.standJetzt).toBeCloseTo(1000, 6); expect(x.entnahme!.aufEinmal.steuer).toBeCloseTo(0, 9); });
  it('Ereignis: genau einmal, nur im gewählten Jahr und nur in diesen Vertrag', () => {
    const e = p({}, { ereignisse: [{ id: 'x', art: 'einmalzahlung', ab: 50, wert: 700, vorsorge: 'd', an: true }] }), bei = (id: string, a: number) => e.jahre.find(j => j.alter === a)!.posten.find(q => q.id === id)!.stand;
    expect([bei('d', 49), bei('d', 50), bei('d', 51), bei('e', 51)].map(Math.round)).toEqual([1000, 1700, 1700, 500]);
  });
});
