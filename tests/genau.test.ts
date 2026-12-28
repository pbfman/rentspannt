// Einzelne Rechenstellen von Hand nachgerechnet. Anlass war ein Probelauf mit absichtlich verfälschten Formeln.
import { describe, expect, it } from 'vitest';
import { neueBetriebliche, neueEntnahme, neueGesetzliche, neuerPlan, neuesAvd, neuesDepot, neuesIch, neuesRiester, type Plan } from '../src/daten/modell';
import { besteAufteilung, nettoHeute, nettoKostenBav, rechne } from '../src/rechnung';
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
