// Gegenprobe zum Original: ein Fall, den auch Vorsorgeplan rechnen kann. Höchstens 1 % Abweichung.
import { describe, expect, it } from 'vitest';
import R from './referenzfaelle.json';
import { neueEntnahme, neueGesetzliche, neuesDepot, neuesIch } from '../src/daten/modell';
import { KEINE_WAHL } from '../src/gesetz';
import { neuerKern } from '../src/rechnung/kern';
import { hoechstesZiel } from '../src/rechnung';
import { weltAufbauen } from '../src/rechnung/schleife';

describe('Gegenprobe zum Original', () => {
  it('liegt unter 1 %', () => {
    const K = neuerKern(), klon = <T>(o: T): T => JSON.parse(JSON.stringify(o));
    const A = { ...klon(K.ASSUME), useDraft: false }, I = klon(K.DEFAULTS);
    I.person2On = false; I.persons = [I.persons[0]]; I.married = false; I.children = []; I.budget = { monthly: 400, dyn: 0.02 }; I.persons[0].avd.on = false;
    I.depot.funds = [{ name: 'ETF', type: 'acc', tf: 0.3, ter: 0.002, divY: 0, from: 2027, to: 2199 }]; I.depot.share = 1;
    const p = I.persons[0], original = K.maxNet(I, A, 'B');

    const ich = neuesIch({ geburtsdatum: `${p.by}-${String(p.bm).padStart(2, '0')}-15`, brutto: p.income / 12, gehaltPlus: p.incomeGrowth * 100 });
    // Punkte mit 67 wie im Original: heutiger Stand plus ein Jahr 2026 plus die Jahre ab 2027
    const beginn = (p.by + 67) * 12 + p.bm, punkte = p.epNow + p.income / 51944 * (1 + (beginn - 2027 * 12) / 12);
    const welt = weltAufbauen(ich, KEINE_WAHL, true);
    // Wie das Original: Zusatzbeitrag und Grenzen aus den Annahmen
    const eigen = hoechstesZiel({
      ich, heute: '2026-12-27', welt, referenz: { brutto: ich.brutto, gehaelter: 12, eigen: 0 },
      vorsorgen: [neueGesetzliche({ id: 'g', rente: punkte * 42.52, versicherungsjahre: 40 }), neuesDepot({ id: 'd', sparrate: 400, dynamik: 2, rendite: 7, kosten: 0.2, einstand: 4500, staende: [{ betrag: 5000, am: '2026-12-27' }] })],
      entnahme: neueEntnahme(1, { bis: 95 }),
    });
    const abweichung = Math.abs(eigen / original - 1);
    console.log(`Original ${original.toFixed(2)} €, eigene Rechnung ${eigen.toFixed(2)} €, Abweichung ${(abweichung * 100).toFixed(3)} %`);
    expect(original).toBeCloseTo(R.gegenprobeOriginal.nettoImMonat, 1);
    expect(abweichung).toBeLessThan(R.gegenprobeOriginal.abweichungHoechstens);
  });
});
