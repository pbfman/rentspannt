// Neue Gesetzeswerte: nichts gilt ohne Haken, alles lässt sich zurücknehmen
import { describe, expect, it } from 'vitest';
import {
  alleDateien,
  brauchtUpdate,
  bringtNeues,
  gueltigeWerte,
  MITGELIEFERT,
  neuerungen,
  nimmAuf,
  wertFuer,
  uebernimm,
  type Wahl,
  type Wert,
  type Wertedatei,
} from '../src/gesetz';
import { sollSuchen } from '../src/oberflaeche/gesetze';
import { neuerPlan } from '../src/daten/modell';

const wahl = (): Wahl => ({ abgelehnt: [], entwuerfe: [], nachgeladen: [] });
const muster = MITGELIEFERT.werte.find(w => w.id === 'rentenwert')!;
const tarif = MITGELIEFERT.werte.find(w => w.id === 'est.tarif' && w.status === 'entwurf')!;
const datei = (stand: string, werte: Partial<Wert>[]): Wertedatei => ({
  ...MITGELIEFERT,
  paket: 'neu',
  stand,
  werte: werte.map(w => ({ ...muster, ...w }) as Wert),
});
const TAG = '2026-12-29';
const rw = (w: Wahl, j: number) => wertFuer(gueltigeWerte(w), 'rentenwert', j);

describe('Geladene Werte', () => {
  it('ein neues Jahr wartet auf den Haken', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2027, wert: 44 }]));
    expect(rw(w, 2027)).toBe(42.52);
    const [n] = neuerungen(w, TAG).filter(x => x.w.id === 'rentenwert' && x.w.jahr === 2027);
    expect(n).toMatchObject({ an: false, vor: { wert: 42.52 } });
    w.abgelehnt = w.abgelehnt.filter(k => k !== n!.k);
    expect(rw(w, 2027)).toBe(44);
    expect(neuerungen(w, TAG).find(x => x.k === n!.k)!.an).toBe(true);
  });
  it('ein geänderter bekannter Wert ersetzt den alten erst nach dem Haken', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2026, wert: 43 }]));
    expect(rw(w, 2026)).toBe(42.52);
    const n = neuerungen(w, TAG).find(x => x.w.id === 'rentenwert' && x.w.jahr === 2026)!;
    expect(n).toMatchObject({ an: false, vor: { wert: 42.52 }, w: { wert: 43 } });
    w.abgelehnt = [];
    expect(rw(w, 2026)).toBe(43);
  });
  it('was übernommen ist, bleibt es mit der nächsten Datei; nur Neues wartet', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2027, wert: 44 }]));
    w.abgelehnt = [];
    nimmAuf(
      w,
      datei('2028-07-01', [
        { jahr: 2027, wert: 44 },
        { jahr: 2028, wert: 45 },
      ]),
    );
    expect(w.nachgeladen).toHaveLength(1);
    expect(w.abgelehnt).toHaveLength(1);
    expect(rw(w, 2027)).toBe(44);
    expect(rw(w, 2028)).toBe(44);
  });
  it('aus einem Entwurf wird ein Gesetz: erst nach dem Haken', () => {
    const w = wahl();
    const vorher = gueltigeWerte(w).get('est.tarif@2027');
    nimmAuf(w, datei('2027-07-01', [{ ...tarif, status: 'beschlossen' }]));
    expect(gueltigeWerte(w).get('est.tarif@2027')).toEqual(vorher);
    expect(neuerungen(w, TAG).some(x => x.w.id === 'est.tarif' && !x.an)).toBe(true);
    w.abgelehnt = [];
    expect(gueltigeWerte(w).has('est.tarif@2027')).toBe(true);
  });
  it('ein App-Update mit neueren Werten geht vor alten geladenen Dateien', () => {
    const w = wahl();
    w.nachgeladen = [datei('2020-01-01', [{ jahr: 2026, wert: 39 }])];
    expect(rw(w, 2026)).toBe(42.52);
    expect(alleDateien(w.nachgeladen).at(-1)).toBe(MITGELIEFERT);
  });
  it('neue Formeln brauchen eine neue App', () => {
    expect(brauchtUpdate('1.0', '1.0.0')).toBe(false);
    expect(brauchtUpdate('1.2', '1.10.0')).toBe(false);
    expect(brauchtUpdate('2.0', '1.9.9')).toBe(true);
    expect(brauchtUpdate('1.0.1', '1.0.0')).toBe(true);
  });
});
describe('Liste der neuen Werte', () => {
  it('zeigt nur, was sich zum Vorjahr ändert', () => {
    const n = neuerungen(wahl(), TAG);
    expect(n.length).toBeGreaterThan(5);
    expect(n.every(x => x.an && x.vor.jahr === x.w.jahr - 1)).toBe(true);
  });
  it('Haken weg, Haken wieder da: Der Eintrag bleibt derselbe', () => {
    const w = wahl();
    const a = neuerungen(w, TAG);
    for (const x of a) {
      w.abgelehnt = [x.k];
      const b = neuerungen(w, TAG).find(y => y.w === x.w)!;
      expect(b).toMatchObject({ an: false, k: x.k });
    }
  });
});
describe('Die Liste bleibt kurz', () => {
  const stelle = (x: { w: Wert }) => `${x.w.id}@${x.w.jahr}`;
  it('Übernommenes steht bis zum Ende seines Jahres da, danach nicht mehr', () => {
    const am = (tag: string) => neuerungen(wahl(), tag).map(stelle);
    expect(am('2026-12-31')).toContain('rentenwert@2026');
    expect(am('2027-01-01')).not.toContain('rentenwert@2026');
    expect(am('2027-12-31')).toContain('kv.beitragsgrenze@2027');
    expect(am('2028-01-01')).toEqual([]);
  });
  it('nicht Übernommenes bleibt, aber je Größe nur das neueste, das schon gilt', () => {
    const w = wahl();
    const werte = [2027, 2028, 2029].map(jahr => ({ jahr, wert: 42 + (jahr - 2026) }));
    nimmAuf(w, datei('2029-07-01', werte));
    const offen = (tag: string) =>
      neuerungen(w, tag)
        .filter(x => !x.an && x.w.id === 'rentenwert')
        .map(x => x.w.jahr);
    expect(offen('2027-08-01')).toEqual([2027, 2028, 2029]);
    expect(offen('2028-01-01')).toEqual([2028, 2029]);
    expect(offen('2040-01-01')).toEqual([2029]);
    // Der Vergleich nennt den Wert, mit dem wirklich gerechnet wird, nicht einen anderen nicht übernommenen
    expect(neuerungen(w, '2040-01-01').find(x => x.w.jahr === 2029)!.vor.wert).toBe(42.52);
  });
  it('wer einen Wert übernimmt, übernimmt auch die älteren derselben Größe, sonst nichts', () => {
    const w = wahl();
    w.abgelehnt = ['kv.beitragsgrenze@2027'];
    nimmAuf(
      w,
      datei('2029-07-01', [
        { jahr: 2027, wert: 43 },
        { jahr: 2028, wert: 44 },
        { jahr: 2029, wert: 45 },
      ]),
    );
    const mitte = neuerungen(w, '2028-08-01').find(x => x.w.id === 'rentenwert' && x.w.jahr === 2028)!;
    uebernimm(w, [mitte.k]);
    expect([rw(w, 2027), rw(w, 2028), rw(w, 2029)]).toEqual([43, 44, 44]);
    expect(w.abgelehnt).toContain('kv.beitragsgrenze@2027');
    expect(w.abgelehnt).toHaveLength(2);
  });
  it('ein älterer Wert, der als einziger fehlt, bleibt sichtbar: Mit ihm werden Rentenbriefe umgerechnet', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2027, wert: 44 }]));
    w.abgelehnt = ['rentenwert@2026'];
    const offen = neuerungen(w, '2030-01-01').filter(x => !x.an);
    expect(offen.map(stelle)).toEqual(['rentenwert@2026']);
    expect(offen[0]!.vor.wert).toBe(40.79);
  });
});
describe('Suche nach neuen Werten', () => {
  const d = (stand: string, wert: number) => datei(stand, [{ jahr: 2027, wert }]);
  it('meldet nur, was noch zu entscheiden ist', () => {
    const w = wahl();
    expect(bringtNeues(w, d('2027-07-01', 44), TAG)).toBe(true);
    expect(w).toEqual(wahl()); // Nachsehen ändert nichts
    nimmAuf(w, d('2027-07-01', 44));
    // Neue Datei, derselbe Wert: gestern noch nicht übernommen, also nichts Neues
    expect(bringtNeues(w, d('2027-08-01', 44), TAG)).toBe(false);
    expect(bringtNeues(w, d('2027-08-01', 45), TAG)).toBe(true);
    w.abgelehnt = [];
    expect(bringtNeues(w, d('2027-08-01', 44), TAG)).toBe(false);
  });
});
describe('Automatische Suche', () => {
  const g = (suche: 'aus' | 'manuell' | 'automatisch', zuletztGesucht: string | null) => ({
    ...neuerPlan().gesetz,
    suche,
    zuletztGesucht,
  });
  it('nur wenn gewünscht und höchstens einmal in der Woche', () => {
    expect(sollSuchen(g('manuell', null), '2027-01-10')).toBe(false);
    expect(sollSuchen(g('aus', null), '2027-01-10')).toBe(false);
    expect(sollSuchen(g('automatisch', null), '2027-01-10')).toBe(true);
    expect(sollSuchen(g('automatisch', '2027-01-04'), '2027-01-10')).toBe(false);
    expect(sollSuchen(g('automatisch', '2027-01-03'), '2027-01-10')).toBe(true);
  });
});
