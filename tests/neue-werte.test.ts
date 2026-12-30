// Neue Gesetzeswerte: nichts gilt ohne Haken, alles lässt sich zurücknehmen
import { describe, expect, it } from 'vitest';
import {
  alleDateien,
  brauchtUpdate,
  gueltigeWerte,
  MITGELIEFERT,
  neuerungen,
  nimmAuf,
  wertFuer,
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
const rw = (w: Wahl, j: number) => wertFuer(gueltigeWerte(w), 'rentenwert', j);

describe('Geladene Werte', () => {
  it('ein neues Jahr wartet auf den Haken', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2027, wert: 44 }]));
    expect(rw(w, 2027)).toBe(42.52);
    const [n] = neuerungen(w).filter(x => x.w.id === 'rentenwert' && x.w.jahr === 2027);
    expect(n).toMatchObject({ an: false, vor: { wert: 42.52 } });
    w.abgelehnt = w.abgelehnt.filter(k => k !== n!.k);
    expect(rw(w, 2027)).toBe(44);
    expect(neuerungen(w).find(x => x.k === n!.k)!.an).toBe(true);
  });
  it('ein geänderter bekannter Wert ersetzt den alten erst nach dem Haken', () => {
    const w = wahl();
    nimmAuf(w, datei('2027-07-01', [{ jahr: 2026, wert: 43 }]));
    expect(rw(w, 2026)).toBe(42.52);
    const n = neuerungen(w).find(x => x.w.id === 'rentenwert' && x.w.jahr === 2026)!;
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
    expect(neuerungen(w).some(x => x.w.id === 'est.tarif' && !x.an)).toBe(true);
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
    const n = neuerungen(wahl());
    expect(n.length).toBeGreaterThan(5);
    expect(n.every(x => x.an && x.vor.jahr === x.w.jahr - 1)).toBe(true);
  });
  it('Haken weg, Haken wieder da: Der Eintrag bleibt derselbe', () => {
    const w = wahl();
    const a = neuerungen(w);
    for (const x of a) {
      w.abgelehnt = [x.k];
      const b = neuerungen(w).find(y => y.w === x.w)!;
      expect(b).toMatchObject({ an: false, k: x.k });
    }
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
