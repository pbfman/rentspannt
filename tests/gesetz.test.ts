import { describe, expect, it } from 'vitest';
import { gueltigeWerte, MITGELIEFERT, pruefeDatei, schluessel, tabelle, uebertrage, KEINE_WAHL } from '../src/gesetz';
import { neuerKern } from '../src/rechnung/kern';

// docs/werte-und-tests.md, Tabelle „Gesetzliche Werte“: [id, 2026, 2027]
const SOLL: [string, number, number][] = [
  ['rv.beitragsgrenze', 101400, 106200],
  ['kv.beitragsgrenze', 69750, 76500],
  ['entgelt.durchschnitt', 51944, 53452],
  ['bezugsgroesse', 47460, 49560],
  ['rv.beitragssatz', 0.186, 0.186],
  ['kv.zusatz', 0.029, 0.029],
  ['pv.beitragssatz', 0.036, 0.036],
  ['bav.freibetrag', 197.75, 206.5],
  ['rente.besteuerungsanteil', 0.84, 0.845],
];

describe('Wertedatei', () => {
  const w = gueltigeWerte();
  it('ist gültig: amtliche Quelle, Zitat, Prüfdatum je Wert', () => expect(pruefeDatei(MITGELIEFERT)).toEqual([]));
  it.each(SOLL)('%s steht mit 2026 und 2027 drin', (id, a, b) => {
    const t = tabelle(w, id);
    expect(t[2026]).toBe(a);
    expect(t[2027]).toBe(b);
  });
  it('führt Rentenwert, Sozialabgaben-Grenzen der bAV und Grundfreibetrag', () => {
    expect(tabelle(w, 'rentenwert')[2026]).toBe(42.52);
    for (const [j, sv, st] of [
      [2026, 4056, 8112],
      [2027, 4248, 8496],
    ] as const) {
      expect(tabelle(w, 'rv.beitragsgrenze')[j]! * tabelle(w, 'bav.svfrei')[j]!).toBeCloseTo(sv, 6);
      expect(tabelle(w, 'rv.beitragsgrenze')[j]! * tabelle(w, 'bav.steuerfrei')[j]!).toBeCloseTo(st, 6);
    }
    expect((w.get('est.tarif@2026')!.wert as Record<string, number>).gfb).toBe(12348);
  });
  it('leitet den Freibetrag aus der Bezugsgröße ab', () => {
    for (const j of [2026, 2027])
      expect(tabelle(w, 'bezugsgroesse')[j]! / 240).toBeCloseTo(tabelle(w, 'bav.freibetrag')[j]!, 6);
  });
  it('lässt Entwürfe aus, bis sie zugeschaltet sind', () => {
    expect(w.has('est.tarif@2027')).toBe(false);
    expect(
      (
        gueltigeWerte({ ...KEINE_WAHL, entwuerfe: ['est.tarif@2027'] }).get('est.tarif@2027')!.wert as Record<
          string,
          number
        >
      ).gfb,
    ).toBe(12564);
  });
  it('lehnt nichtamtliche Quellen und Ausreißer ab', () => {
    const x = structuredClone(MITGELIEFERT);
    x.werte = [{ ...x.werte[0]!, quelle: 'https://example.org/', wert: 7 }];
    const f = pruefeDatei(x).join(' ');
    expect(f).toContain('keine amtliche Quelle');
    expect(f).toContain('außerhalb');
  });
});

describe('Übertragung auf den Kern', () => {
  it('ersetzt die Tabellen LAW und SV', () => {
    const K = uebertrage(neuerKern(), gueltigeWerte());
    const L = K.lawYear(2027, { ...K.ASSUME, useDraft: false, inflation: 0 });
    expect(L.bbgRV).toBe(106200);
    expect(L.bbgKV).toBe(76500);
    expect(L.bez).toBe(49560);
    expect(L.p.gfb).toBe(12348);
    expect(K.SV.rvSatz[2029]).toBe(0.198);
  });
  it('rechnet mit dem Entwurf, wenn er zugeschaltet ist', () => {
    const K = uebertrage(
      neuerKern(),
      gueltigeWerte({ ...KEINE_WAHL, entwuerfe: [schluessel({ id: 'est.tarif', jahr: 2027 })] }),
    );
    expect(K.lawYear(2027, { ...K.ASSUME, useDraft: false }).p.gfb).toBe(12564);
  });
  it('kommt ohne abgelehnte Werte mit dem alten Recht aus', () => {
    const K = uebertrage(neuerKern(), gueltigeWerte({ ...KEINE_WAHL, abgelehnt: ['bezugsgroesse@2027'] }));
    expect(K.SV.bez).toEqual({ 2026: 47460 });
  });
});
