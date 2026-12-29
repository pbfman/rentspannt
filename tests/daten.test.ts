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
  it('wird aus dem Stand des Klick-Prototyps umgebaut', () => {
    const p = migriere({
      heute: {
        me: {
          geb: '1992-03-14',
          status: 'angestellt',
          brutto: 4200,
          kids: 1,
          kidAge: 2,
          kv: 'gkv',
          pkv: 600,
          kist: false,
          ende: null,
          inf: 2,
          wunsch: 3000,
        },
        posts: [
          { id: 'g', typ: 'grv', name: 'Gesetzliche Rente', rente: 1670, ab: 67, vj: 14, pauseJ: 0, est: {} },
          {
            id: 'd',
            typ: 'dep',
            name: 'Depot',
            stand: 25000,
            am: '2026-12-01',
            einstand: 19000,
            beitrag: 300,
            dyn: 1,
            ab: 67,
            r: 6,
            c: 0.2,
            fsa: 1000,
            extra: 0,
            est: { einstand: 1 },
          },
        ],
      },
      plans: [
        {
          id: 1,
          art: 'aufbrauchen',
          ab: null,
          bis: 95,
          einmal: 0,
          betrag: 1000,
          prozent: 4,
          r: null,
          boerse: 'mittel',
          crash: 40,
          crashAlter: 68,
          schwachJahre: 10,
          schwachR: 1,
        },
      ],
      real: true,
      expert: true,
      plus: false,
    });
    expect(p.version).toBe(1);
    expect(p.ich).toMatchObject({ brutto: 4200, kinder: 1, wunsch: 3000 });
    expect(p.vorsorgen[1]).toMatchObject({
      art: 'depot',
      sparrate: 300,
      geschaetzt: ['einstand'],
      staende: [{ betrag: 25000, am: '2026-12-01' }],
    });
    expect(p.entnahmen[0]!.boerse).toBe('normal');
    expect(p.einstellungen.experte).toBe(true);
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
