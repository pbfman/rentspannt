// Lücken, die ein Probelauf mit absichtlich verfälschtem Code gezeigt hat: Der Fehler wäre keinem Test aufgefallen
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEinnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  type Plan,
} from '../src/daten/modell';
import { antworten } from '../src/oberflaeche/assistent';
import { nettoHeute, rechne, spanne } from '../src/rechnung';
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
  it('ohne gesetzliche Rente endet die Arbeit mit der ersten Auszahlung', () => {
    const e = r(planMit({ ich: ich(), vorsorgen: [neuesDepot({ id: 'd', beginn: 60 }), neuesAvd({ id: 'a' })] }));
    expect(e.arbeitBis).toBe(60);
  });
  it('wer nicht mehr arbeitet, zahlt auch rückwirkend nichts mehr ein', () => {
    const alt = [{ betrag: 10000, am: '2025-12-27' }];
    const p = (t: object) =>
      r(
        planMit({
          ich: neuesIch({ geburtsdatum: '1962-01-10', arbeitBis: null, ...t }),
          vorsorgen: [
            neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 20, beginn: 67, staende: alt, gesamtrendite: 1 }),
          ],
        }),
      ).posten[0]!.standJetzt;
    expect(p({ arbeitBis: 64 })).toBeCloseTo(10000, 6); // 1 % Rendite, 1 % Kosten, keine Beiträge
    expect(p({})).toBeCloseTo(10000 + 12 * 120, 6);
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
