// Ereignisse: jede Art von Hand nachgerechnet, dazu Simulationen, Aufräumen und Sichern.
// Geboren am 14.3.1992, gerechnet ab Januar 2027. „Mit 50“ heißt ab Januar 2042, der Beginn mit 67 ist April 2059.
import { describe, expect, it } from 'vitest';
import { exportiere, importiere } from '../src/daten/austausch';
import { raeumeEreignisse } from '../src/daten/ereignisse';
import {
  istLeer,
  leereSimulation,
  neueBetriebliche,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Ereignis,
  type Plan,
  type Vorsorge,
} from '../src/daten/modell';
import { simName } from '../src/oberflaeche/namen';
import { rechne } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const VOR = 15 * 12;
const DANACH = 17 * 12 + 3; // Monate bis 50 und von 50 bis zum Beginn
const e = (art: Ereignis['art'], ab: number, wert = 0, vorsorge?: string, t: Partial<Ereignis> = {}): Ereignis => ({
  id: `${art}-${ab}-${wert}`,
  art,
  ab,
  wert,
  an: true,
  ...(vorsorge ? { vorsorge } : {}),
  ...t,
});
const plan = (ereignisse: Ereignis[], ...v: Vorsorge[]): Plan =>
  planMit({
    ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, inflation: 0, ereignisse }),
    vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670 }), ...v],
  });
const p = (x: Plan, id: string, welt: 'aktuell' | 'A' = 'aktuell', heute = HEUTE) =>
  rechne(x, welt, 1, heute).posten.find(q => q.id === id)!;
const depot = () => neuesDepot({ id: 'd', sparrate: 100, rendite: 0, kosten: 0, dynamik: 0, staende: stand(0) });
const bav = () =>
  neueBetriebliche({ id: 'b', eigen: 80, zuschuss: 20, gesamtrendite: 0, kosten: 0, dynamik: 0, staende: stand(0) });
const riester = (t = {}) =>
  neuesRiester({
    id: 'r',
    verwendung: 'behalten',
    beitrag: 80,
    zulageImJahr: 240,
    rendite: 0,
    kosten: 0,
    staende: stand(0),
    ...t,
  });
const avd = () =>
  neuesAvd({
    id: 'a',
    beitrag: 100,
    rendite: 0,
    kosten: 0,
    dynamik: 0,
    erstattung: 'ausgeben',
    kinderzulage: 'anderer',
    staende: stand(0),
  });

describe('Jede Art, von Hand gerechnet', () => {
  it('Sparrate ändern: Depot, betriebliche Altersvorsorge (mit Zuschuss) und Riester (Zulage bleibt)', () => {
    expect(p(plan([e('sparrate', 50, 300, 'd')], depot()), 'd').kapital).toBeCloseTo(100 * VOR + 300 * DANACH, 4);
    expect(p(plan([e('sparrate', 50, 300, 'b')], bav()), 'b').kapital).toBeCloseTo(100 * VOR + 300 * DANACH, 4);
    expect(p(plan([e('sparrate', 50, 280, 'r')], riester()), 'r').kapital).toBeCloseTo(100 * VOR + 300 * DANACH, 4);
  });
  it('Sparrate ändern: im AVD kommen die Zulagen auf den neuen Beitrag dazu', () => {
    // 100 € im Monat: 180 € und ein Viertel von 840 € im Jahr; 150 €: 180 € und ein Viertel von 1.440 €
    const jahr = (m: number) => m * 12 + 180 + 0.25 * (m * 12 - 360);
    const ohne = p(plan([], avd()), 'a').kapital;
    const mit = p(plan([e('sparrate', 50, 150, 'a')], avd()), 'a').kapital;
    expect(ohne / ((jahr(100) * (VOR + DANACH)) / 12)).toBeCloseTo(1, 1);
    expect((mit - ohne) / (((jahr(150) - jahr(100)) * DANACH) / 12)).toBeCloseTo(1, 1);
  });
  it('Einmalzahlung kommt genau einmal dazu', () => {
    for (const [id, v] of [
      ['d', depot()],
      ['b', bav()],
      ['r', riester()],
      ['r', riester({ verwendung: 'ruhen' })],
    ] as const)
      expect(p(plan([e('einmalzahlung', 50, 5000, id)], v), id).kapital - p(plan([], v), id).kapital).toBeCloseTo(
        5000,
        4,
      );
  });
  it('Einmalzahlung nach dem Beginn der Entnahme liegt danach im Depot', () => {
    const mit = rechne(plan([e('einmalzahlung', 70, 50000, 'd')], depot()), 'aktuell', 1, HEUTE);
    const ohne = rechne(plan([], depot()), 'aktuell', 1, HEUTE);
    const bei = (x: typeof mit) => x.jahre.find(j => j.alter === 71)!.posten.find(q => q.id === 'd')!.stand;
    expect(bei(mit)).toBeGreaterThan(bei(ohne) + 40000);
  });
  it('Vertrag ruhen lassen: ab dann fließt nichts mehr', () => {
    for (const [id, v] of [
      ['d', depot()],
      ['b', bav()],
      ['r', riester()],
    ] as const)
      expect(p(plan([e('ruhen', 50, 0, id)], v), id).kapital).toBeCloseTo(100 * VOR, 4);
  });
  it('Arbeitszeit und Gehaltssprung ändern die Rentenpunkte', () => {
    const pkt = (l: Ereignis[]) => rechne(plan(l), 'aktuell', 1, HEUTE).rente!.punkte;
    const monat = 4200 / 51944;
    const basis = pkt([]);
    expect(basis - pkt([e('arbeitszeit', 50, 50)])).toBeCloseTo(monat * 0.5 * DANACH, 3);
    expect(pkt([e('gehalt', 50, 10)]) - basis).toBeCloseTo(monat * 0.1 * DANACH, 3);
    expect(basis - pkt([e('gehalt', 50, -20)])).toBeCloseTo(monat * 0.2 * DANACH, 3);
  });
  it('ausgeschaltet zählt keine Art', () => {
    for (const [art, wert, id] of [
      ['sparrate', 300, 'd'],
      ['einmalzahlung', 5000, 'd'],
      ['ruhen', 0, 'd'],
      ['arbeitszeit', 50, undefined],
      ['gehalt', 10, undefined],
    ] as const) {
      const an = rechne(plan([e(art, 50, wert, id)], depot()), 'aktuell', 1, HEUTE);
      const aus = rechne(plan([e(art, 50, wert, id, { an: false })], depot()), 'aktuell', 1, HEUTE);
      const ohne = rechne(plan([], depot()), 'aktuell', 1, HEUTE);
      expect(aus.nettoImMonat, art).toBeCloseTo(ohne.nettoImMonat, 8);
      expect(Math.abs(an.nettoImMonat - ohne.nettoImMonat), art).toBeGreaterThan(1);
    }
  });
});

describe('Mehrere und vergangene Ereignisse', () => {
  it('es zählt das jeweils letzte nach Alter, egal in welcher Reihenfolge eingetragen', () => {
    const a = e('sparrate', 45, 200, 'd');
    const b = e('sparrate', 50, 300, 'd');
    const soll = 100 * 10 * 12 + 200 * 5 * 12 + 300 * DANACH;
    expect(p(plan([a, b], depot()), 'd').kapital).toBeCloseTo(soll, 4);
    expect(p(plan([b, a], depot()), 'd').kapital).toBeCloseTo(soll, 4);
    const x = e('arbeitszeit', 40, 60);
    const y = e('arbeitszeit', 50, 100);
    const pkt = (l: Ereignis[]) => rechne(plan(l), 'aktuell', 1, HEUTE).rente!.punkte;
    expect(pkt([x, y])).toBeCloseTo(pkt([y, x]), 9);
  });
  it('was im jetzigen Alter eintritt, zählt, auch wenn der Geburtstag dieses Jahr noch kommt', () => {
    for (const heute of ['2027-02-10', '2027-05-10']) {
      const alter = heute < '2027-03' ? 34 : 35;
      const d = { ...depot(), sparrate: 0, staende: [{ betrag: 0, am: heute }] };
      expect(p(plan([e('einmalzahlung', alter, 5000, 'd')], d), 'd', 'aktuell', heute).kapital, heute).toBeCloseTo(
        5000,
        4,
      );
    }
  });
  it('Vergangenes zählt nicht mehr: Gehalt, Sparrate und Stand von heute enthalten es schon', () => {
    const ohne = rechne(plan([], depot()), 'aktuell', 1, HEUTE).nettoImMonat;
    for (const [art, wert, id] of [
      ['sparrate', 300, 'd'],
      ['einmalzahlung', 5000, 'd'],
      ['ruhen', 0, 'd'],
      ['arbeitszeit', 50, undefined],
      ['gehalt', 10, undefined],
    ] as const)
      expect(rechne(plan([e(art, 33, wert, id)], depot()), 'aktuell', 1, HEUTE).nettoImMonat, art).toBeCloseTo(ohne, 8);
  });
});

describe('Ereignisse in der Simulation', () => {
  const eins = e('einmalzahlung', 50, 5000, 'd', { id: 'x' });
  const basis = 100 * (VOR + DANACH);
  it('ausschalten in der Simulation, danach folgt sie allen Änderungen in „Aktuell“', () => {
    const q = plan([{ ...eins }], depot());
    q.simulationen = [{ ...leereSimulation('A'), ereignisAn: { x: false } }];
    expect(p(q, 'd', 'A').kapital).toBeCloseTo(basis, 4);
    expect(p(q, 'd').kapital).toBeCloseTo(basis + 5000, 4);
    q.ich.ereignisse.push(e('einmalzahlung', 55, 700, 'd', { id: 'y' }));
    expect(p(q, 'd', 'A').kapital).toBeCloseTo(basis + 700, 4);
    q.simulationen[0]!.ereignisAn = {};
    q.ich.ereignisse[0]!.wert = 8000;
    expect(p(q, 'd', 'A').kapital).toBeCloseTo(basis + 8700, 4);
  });
  it('ein in „Aktuell“ ausgeschaltetes Ereignis lässt sich nur für die Simulation einschalten', () => {
    const q = plan([{ ...eins, an: false }], depot());
    q.simulationen = [{ ...leereSimulation('A'), ereignisAn: { x: true } }];
    expect(p(q, 'd').kapital).toBeCloseTo(basis, 4);
    expect(p(q, 'd', 'A').kapital).toBeCloseTo(basis + 5000, 4);
  });
  it('eigene Ereignisse der Simulation lassen „Aktuell“ in Ruhe, auch in nur simulierte Verträge', () => {
    const q = plan([{ ...eins }], depot());
    q.simulationen = [
      {
        ...leereSimulation('A'),
        dazu: [{ ...depot(), id: 'neu' }],
        ereignisseDazu: [e('einmalzahlung', 51, 900, 'd'), e('sparrate', 50, 300, 'neu')],
      },
    ];
    expect(p(q, 'd').kapital).toBeCloseTo(basis + 5000, 4);
    expect(p(q, 'd', 'A').kapital).toBeCloseTo(basis + 5900, 4);
    expect(p(q, 'neu', 'A').kapital).toBeCloseTo(100 * VOR + 300 * DANACH, 4);
  });
  it('zählen als Änderung und stehen im Namen', () => {
    const q = plan([{ ...eins }], depot());
    const s = { ...leereSimulation('A'), ereignisseDazu: [e('arbeitszeit', 40, 80)] };
    expect(istLeer(s)).toBe(false);
    expect(simName(q, s)).toBe('Arbeitszeit 80 % ab 40');
    expect(istLeer({ ...leereSimulation('A'), ereignisAn: { x: false } })).toBe(false);
    expect(istLeer({ ...leereSimulation('A'), ereignisAn: {}, ereignisseDazu: [] })).toBe(true);
  });
});

describe('Aufräumen und Sichern', () => {
  it('Wird ein Vertrag gelöscht, gehen seine Ereignisse mit', () => {
    const q = plan(
      [
        e('einmalzahlung', 50, 1, 'd', { id: 'x' }),
        e('ruhen', 50, 0, 'b', { id: 'y' }),
        e('gehalt', 50, 5, undefined, { id: 'z' }),
      ],
      depot(),
      bav(),
    );
    q.simulationen = [
      {
        ...leereSimulation('A'),
        ereignisAn: { x: false, z: false },
        ereignisseDazu: [e('sparrate', 50, 9, 'd'), e('sparrate', 50, 9, 'b')],
      },
    ];
    q.vorsorgen = q.vorsorgen.filter(v => v.id !== 'd');
    raeumeEreignisse(q);
    expect(q.ich.ereignisse.map(x => x.id)).toEqual(['y', 'z']);
    expect(q.simulationen[0]!.ereignisAn).toEqual({ z: false });
    expect(q.simulationen[0]!.ereignisseDazu!.map(x => x.vorsorge)).toEqual(['b']);
  });
  it('überstehen Sichern und Laden, auch die der Simulation', async () => {
    const q = plan([e('einmalzahlung', 50, 5000, 'd', { id: 'x' })], depot());
    q.simulationen = [
      {
        ...leereSimulation('A'),
        dazu: [{ ...bav(), id: 'neu' }],
        ereignisAn: { x: false },
        ereignisseDazu: [e('sparrate', 50, 300, 'neu'), e('arbeitszeit', 45, 60)],
      },
    ];
    const w = await importiere(await exportiere(q));
    expect(w.simulationen[0]!.ereignisAn).toEqual({ x: false });
    expect(w.simulationen[0]!.ereignisseDazu).toHaveLength(2);
    for (const id of ['d', w.simulationen[0]!.dazu[0]!.id])
      expect(p(w, id, 'A').kapital, id).toBeCloseTo(p(q, id === 'd' ? 'd' : 'neu', 'A').kapital, 4);
  });
  it('Alter Stand: Aus der Kopie in der Simulation werden Ein und Aus, Verweistes verschwindet', async () => {
    const alt = JSON.parse(
      await exportiere(
        plan(
          [
            e('einmalzahlung', 50, 5000, 'd', { id: 'x' }),
            e('gehalt', 50, 5, undefined, { id: 'z' }),
            e('ruhen', 50, 0, 'weg', { id: 'y' }),
          ],
          depot(),
        ),
      ),
    );
    alt.plan.simulationen[0].ich = {
      ereignisse: [
        e('einmalzahlung', 50, 5000, 'd', { id: 'x', an: false }),
        e('gehalt', 50, 5, undefined, { id: 'z' }),
        e('einmalzahlung', 60, 1, 'd', { id: 'geist' }),
      ],
    };
    const w = await importiere(JSON.stringify(alt));
    expect(w.ich.ereignisse.map(x => x.id)).toEqual(['x', 'z']);
    expect(w.simulationen[0]!.ereignisAn).toEqual({ x: false });
    expect('ereignisse' in w.simulationen[0]!.ich).toBe(false);
    expect(w.simulationen[0]!.ereignisseDazu ?? []).toEqual([]);
  });
});
