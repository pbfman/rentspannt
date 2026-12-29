import { describe, expect, it } from 'vitest';
import { neueBetriebliche, neuesDepot, neuesIch } from '../src/daten/modell';
import { KEINE_WAHL } from '../src/gesetz';
import { besteAufteilung, nettoHeute, rechne, vorschlaege } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

describe('Lücke schließen', () => {
  const plan = planMit({ ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, wunsch: 3000 }) });
  it('die nötige Sparrate erreicht den Wunschbetrag', () => {
    const v = vorschlaege(plan, 1, HEUTE).find(x => x.id === 'sparen')!;
    expect(v.netto).toBeGreaterThanOrEqual(3000);
    expect(v.netto).toBeLessThan(3025);
  });
  it('Vorschläge überschreiben nichts', () => {
    const vorher = JSON.stringify(plan);
    vorschlaege(plan, 1, HEUTE);
    expect(JSON.stringify(plan)).toBe(vorher);
  });
});

describe('Beste Aufteilung', () => {
  const plan = planMit({
    vorsorgen: [
      neueBetriebliche({ id: 'b', eigen: 100, zuschuss: 15, staende: stand(3000) }),
      neuesDepot({ id: 'd', sparrate: 300, staende: stand(10000) }),
    ],
  });
  const r = besteAufteilung(plan, 1, HEUTE)!;
  it('ist mindestens so gut wie „nur Depot“ und kostet gleich viel', () => {
    expect(r.beste.netto).toBeGreaterThanOrEqual(r.nurDepot.netto);
    expect(r.nurDepot.depot).toBe(r.budget);
    expect(r.anzahl).toBeGreaterThan(10);
  });
  it('gleichwertiger Betrag: bei gleich bleibender Auszahlung derselbe wie im ersten Rentenjahr', () => {
    const d = planMit({ vorsorgen: [neuesDepot({ id: 'd', sparrate: 300, staende: stand(10000) })] });
    const e = rechne(d, 'aktuell', 1, HEUTE);
    expect(Math.abs(besteAufteilung(d, 1, HEUTE)!.jetzt.netto / (e.nettoImMonat / e.preisindex) - 1)).toBeLessThan(
      0.05,
    ); // nur die Steuer ändert sich mit den Jahren
  });
});

describe('Netto heute', () => {
  it('liegt für 4.200 € brutto plausibel zwischen 2.500 und 3.000 €', () => {
    const n = nettoHeute(
      neuesIch({ brutto: 4200 }),
      { gesetz: { ...KEINE_WAHL, protokoll: [], suche: 'aus', zuletztGesucht: null } },
      0,
      2027,
    );
    expect(n).toBeGreaterThan(2500);
    expect(n).toBeLessThan(3000);
  });
});
