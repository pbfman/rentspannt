import { describe, expect, it } from 'vitest';
import { exportiere, brauchtPasswort, importiere } from '../src/daten/austausch';
import { fingerabdruck } from '../src/daten/fingerabdruck';
import { migriere } from '../src/daten/migration';
import { leereSimulation, neueBetriebliche, neuerPlan, neuesDepot, neueEntnahme, type Plan } from '../src/daten/modell';
import { fluechtigeAblage, ladePlan } from '../src/daten/speicher';
import { rechne } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const voll = (): Plan => {
  const p = planMit();
  p.vorsorgen.push(neueBetriebliche({ id: 'b', staende: stand(5000), pause: { ab: 40, jahre: 2, beitrag: 10 } }));
  p.simulationen = [
    {
      ...leereSimulation('A'),
      name: 'Mehr sparen',
      ich: { inflation: 3 },
      vorsorgen: { d: { sparrate: 500 }, b: { aus: true } },
      dazu: [neuesDepot({ id: 'x' })],
    },
  ];
  p.entnahmen = [neueEntnahme(1), neueEntnahme(3, { art: 'fest', boerse: 'crash' })];
  p.gesetz.entwuerfe = ['est.tarif@2027'];
  return p;
};

describe('Sicherung', () => {
  it('Export und Import ergeben denselben Plan', async () => {
    const p = voll();
    expect(await importiere(await exportiere(p))).toEqual(p);
  });
  it('mit Passwort: verschlüsselt, ohne Klartext, und wieder lesbar', async () => {
    const p = voll();
    const datei = await exportiere(p, 'sehr geheim');
    expect(brauchtPasswort(datei)).toBe(true);
    expect(datei).not.toContain('Mehr sparen');
    expect(await importiere(datei, 'sehr geheim')).toEqual(p);
    await expect(importiere(datei, 'falsch')).rejects.toThrow('Passwort');
  });
  it('lehnt fremde Dateien und neuere Versionen ab', async () => {
    await expect(importiere('kein json')).rejects.toThrow();
    await expect(importiere('{"x":1}')).rejects.toThrow('keine Sicherung');
    expect(() => migriere({ ...neuerPlan(), version: 2 })).toThrow('neueren Version');
  });
  it('übernimmt nur bekannte Felder mit passendem Typ', () => {
    const p = migriere({
      version: 1,
      ich: { brutto: 'viel', wunsch: 2000, __proto__x: 1 },
      vorsorgen: [{ art: 'depot', sparrate: Infinity, rendite: 5 }, { art: 'constructor' }],
    });
    expect(p.ich.brutto).toBe(4000);
    expect(p.ich.wunsch).toBe(2000);
    expect(p.vorsorgen).toHaveLength(1);
    expect(p.vorsorgen[0]).toMatchObject({ sparrate: 100, rendite: 5 });
    expect(rechne(p, 'aktuell', 1, HEUTE).nettoImMonat).toBeGreaterThan(0);
  });
});

describe('Ältere Version', () => {
  it('Felder, die es damals noch nicht gab, bekommen ihren Startwert', () => {
    const alt = structuredClone(voll()) as unknown as Record<string, Record<string, unknown>>;
    delete alt.ich!.erwachseneKinder;
    delete alt.einstellungen!.szenario;
    const p = migriere(alt);
    expect(p.ich.erwachseneKinder).toBe(false);
    expect(p.einstellungen.szenario).toBe(1);
    expect(p.ich.brutto).toBe(voll().ich.brutto);
  });
  it('eine neuere Version oder etwas ganz anderes wird nicht angefasst', () => {
    expect(() => migriere({ ...voll(), version: 2 })).toThrow('neueren Version');
    for (const x of [null, undefined, 7, 'text', [], {}, { version: '1' }])
      expect(() => migriere(x)).toThrow('keine Sicherung');
  });
});

describe('Speicher', () => {
  it('liest, was geschrieben wurde', async () => {
    const a = fluechtigeAblage();
    const p = voll();
    expect(await ladePlan(a)).toBeNull();
    await a.schreib(p);
    expect(await ladePlan(a)).toEqual(p);
  });
});

describe('Fingerabdruck der Sicherung', () => {
  it('übersteht Sichern und Laden, reagiert auf Zahlen und nicht auf die Darstellung', async () => {
    const p = voll();
    const a = fingerabdruck(p);
    expect(fingerabdruck(await importiere(await exportiere(p)))).toBe(a);
    expect(fingerabdruck(await importiere(await exportiere(p, 'x'), 'x'))).toBe(a);
    expect(fingerabdruck({ ...p, einstellungen: { ...p.einstellungen, experte: true } })).toBe(a);
    expect(fingerabdruck({ ...p, ich: { ...p.ich, brutto: p.ich.brutto + 1 } })).not.toBe(a);
  });
});

it('Sicherungen aus der Zeit mit „Plus“ lassen sich weiter laden, der Schalter verschwindet', async () => {
  const p = voll();
  const alt = JSON.parse(await exportiere(p));
  alt.plan.einstellungen.plus = true;
  expect(await importiere(JSON.stringify(alt))).toEqual(p);
});
