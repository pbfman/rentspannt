// Die Referenzfälle aus tests/referenzfaelle.json, gerechnet mit src/rechnung.
import { describe, expect, it } from 'vitest';
import R from './referenzfaelle.json';
import { gueltigeWerte, uebertrage } from '../src/gesetz';
import { neuerKern } from '../src/rechnung/kern';
import { bisherigeRendite, grenzen, rateAufbrauchen, rateErhalten, rentenart, spaeterWert } from '../src/rechnung';

const K = uebertrage(neuerKern(), gueltigeWerte());
const L = K.lawYear(2026, { ...K.ASSUME, useDraft: false });
const tp = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist: 0, eb24b: 0 };

describe('Referenzfälle', () => {
  it.each(R.einkommensteuer2026.faelle)('Einkommensteuer auf %i € sind %i €', (x, soll) =>
    expect(Math.floor(K.incomeTax(x!, L, tp).est)).toBe(soll),
  );
  it.each(R.besteuerungsanteil.faelle)('Besteuerungsanteil %i', (j, soll) =>
    expect(K.LAW.besteuerungsanteil(j)).toBeCloseTo(soll!, 6),
  );
  it.each(R.grundzulageAvd.faelle)('Grundzulage bei %i € sind %i €', (c, soll) =>
    expect(K.zulageGrund(c!, K.AVD)).toBeCloseTo(soll!, 2),
  );
  it.each(R.rentenbeginn.faelle)('Rente mit $ab, $versicherungsjahre Versicherungsjahre', f => {
    const r = rentenart(f.ab, f.versicherungsjahre, f.schwerbehindert, grenzen(R.rentenbeginn.jahrgang));
    expect(r.geht).toBe(f.moeglich);
    if (f.moeglich) expect(r.prozent).toBeCloseTo(f.prozent!, 6);
  });
  it('betriebliche Altersvorsorge netto 2027', () => {
    const b = R.betrieblicheAltersvorsorge2027;
    const kasse = (b.brutto - b.freibetrag) * b.krankenkasse + b.brutto * b.pflege;
    expect(Math.abs((b.brutto - kasse) * (1 - b.steuersatz) - b.netto)).toBeLessThanOrEqual(b.genauigkeit);
    const w = gueltigeWerte();
    expect(w.get('bav.freibetrag@2027')!.wert).toBe(b.freibetrag);
    expect((w.get('kv.allgemein@2027')!.wert as number) + (w.get('kv.zusatz@2027')!.wert as number)).toBeCloseTo(
      b.krankenkasse,
      9,
    );
    expect(w.get('pv.beitragssatz@2027')!.wert).toBe(b.pflege);
  });
  it('Kaufkraft', () =>
    expect(spaeterWert(R.kaufkraft.heute, R.kaufkraft.inflation, R.kaufkraft.jahre)).toBeCloseTo(
      R.kaufkraft.spaeter,
      2,
    ));
  it('bisherige Rendite', () => {
    const h = R.bisherigeRendite;
    expect(Math.abs(bisherigeRendite(h.beitragImMonat, h.monate, h.stand)! - h.renditeImJahr)).toBeLessThan(
      h.genauigkeit * 10,
    );
  });
  it.each(R.entnahme)('$name (Finanzfluss)', e => {
    const ist = e.jahre ? rateAufbrauchen(e.kapital, e.rendite, e.jahre * 12) : rateErhalten(e.kapital, e.rendite);
    expect(Math.abs(ist - e.monatsbetrag)).toBeLessThanOrEqual(e.genauigkeit);
  });
});
