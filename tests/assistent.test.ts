// Der Assistent ohne Oberfläche: Was aus den Antworten wird, beim ersten Mal und beim Wiederholen
import { describe, expect, it } from 'vitest';
import { beispielPlan } from '../src/daten/beispiel';
import {
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesRiester,
  type Plan,
  type Riester,
} from '../src/daten/modell';
import { anfang, antworten, fertigerPlan, type Werte } from '../src/oberflaeche/assistent';
import { HEUTE } from './hilfen';

const LEER: Werte = { status: 'angestellt', g: 0, b: 0, d: 0, a: 0 };
const neu = (w: Werte, plan = neuerPlan(), heute = HEUTE) =>
  fertigerPlan({ ...LEER, ...w }, { plan, heute, nochmal: false, vorhanden: {} }, []);
const nochmal = (plan: Plan, w: Werte = {}) =>
  fertigerPlan({ ...anfang(plan), ...w }, { plan, heute: HEUTE, nochmal: true, vorhanden: anfang(plan, true) }, []);
const von = <A extends string>(p: Plan, art: A) => p.vorsorgen.find(v => v.art === art)!;

describe('Zum ersten Mal', () => {
  it('ohne eine einzige Angabe entsteht ein gültiger, leerer Plan', () => {
    const p = neu({});
    expect(p.vorsorgen).toEqual([]);
    expect(p.ich).toMatchObject({
      geburtsdatum: '1991-01-01',
      brutto: 4000,
      kinder: 0,
      status: 'angestellt',
      wunschAlter: 67,
    });
  });
  it('leere Felder werden geschätzt und so gekennzeichnet, eigene nicht', () => {
    const p = neu({ g: 1, b: 1, d: 1, a: 1, rente: 1800, bEigen: 200, dStand: 12000 });
    expect(von(p, 'gesetzlich')).toMatchObject({ rente: 1800, geschaetzt: ['versicherungsjahre'] });
    expect(von(p, 'betrieblich')).toMatchObject({ eigen: 200, zuschuss: 30, rentenfaktor: 27 });
    expect(von(p, 'betrieblich').geschaetzt.sort()).toEqual([
      'fondsanteil',
      'kosten',
      'rentenfaktor',
      'stand',
      'zuschuss',
    ]);
    expect(von(p, 'depot')).toMatchObject({ sparrate: 100, einstand: 9000, staende: [{ betrag: 12000, am: HEUTE }] });
    expect(von(p, 'avd')).toMatchObject({ beitrag: 150, beginn: 67, planBis: 95, geschaetzt: ['beitrag'] });
  });
  it('das gewünschte Alter gilt je Vorsorge nur in ihren Grenzen', () => {
    const beginn = (ret: number) => {
      const p = neu({ g: 1, b: 1, d: 1, a: 1, ret });
      return ['gesetzlich', 'betrieblich', 'depot', 'avd'].map(a => von(p, a).beginn);
    };
    expect(beginn(55)).toEqual([60, 62, 55, 65]);
    expect(beginn(75)).toEqual([75, 75, 75, 70]);
    expect(beginn(99)).toEqual([75, 75, 75, 70]);
  });
  it('Rentenbrief aus dem laufenden Halbjahr', () => {
    expect(von(neu({ g: 1 }, neuerPlan(), '2027-03-01'), 'gesetzlich')).toMatchObject({
      briefJahr: 2027,
      briefHalbjahr: 1,
    });
    expect(von(neu({ g: 1 }, neuerPlan(), '2027-07-01'), 'gesetzlich')).toMatchObject({
      briefJahr: 2027,
      briefHalbjahr: 2,
    });
  });
  it('arbeitslos oder ohne Einkommen: Pause ab heute, mit und ohne Beiträge', () => {
    const p = (status: string) => von(neu({ geb: '1980-05-05', g: 1, status, pauseJ: 2 }), 'gesetzlich');
    expect(p('alg')).toMatchObject({ pause: { ab: 46, jahre: 2, beitrag: 0 }, pauseAnteil: 80 });
    expect(p('ohne')).toMatchObject({ pause: { ab: 46, jahre: 2, beitrag: 0 }, pauseAnteil: 0 });
    expect(p('selbst')).not.toHaveProperty('pause');
  });
  it('ein leerer Neuanfang räumt Simulationen und den eigenen Beginn der Entnahme weg', () => {
    const alt = beispielPlan(HEUTE);
    alt.simulationen[0]!.ich.brutto = 9000;
    alt.entnahmen = [neueEntnahme(1, { ab: 70, bis: 100 }), neueEntnahme(2)];
    const p = neu({ a: 1 }, alt);
    expect(p.simulationen).toEqual([{ id: 'A', ich: {}, vorsorgen: {}, dazu: [] }]);
    expect(p.entnahmen).toHaveLength(1);
    expect(p.entnahmen[0]).toMatchObject({ ab: null, bis: 100 });
    expect(von(p, 'avd')).toMatchObject({ planBis: 100 }); // der Auszahlplan reicht so weit wie das Depot
  });
});

describe('Noch einmal mit den bisherigen Angaben', () => {
  const plan = () => {
    const p = beispielPlan(HEUTE);
    p.vorsorgen.push(
      neuesRiester({ id: 'r', name: 'Alter Riester' }),
      neueEinnahme({ id: 'e' }),
      neueBetriebliche({ id: 'b2', name: 'Zweiter Vertrag' }),
    );
    p.ich.wunschAlter = 67;
    p.vorsorgen[0]!.beginn = 65;
    p.simulationen[0]!.vorsorgen = { b: { eigen: 0 }, d: { sparrate: 500 } };
    return p;
  };
  it('ohne Änderung bleibt alles, wie es war', () => {
    // Die Reihenfolge der Marken „geschätzt“ ist egal
    const sortiert = (p: Plan) => ({
      ...p,
      vorsorgen: p.vorsorgen.map(v => ({ ...v, geschaetzt: [...v.geschaetzt].sort() })),
    });
    expect(sortiert(nochmal(plan()))).toEqual(sortiert(plan()));
  });
  it('was der Assistent nicht kennt, bleibt erhalten', () => {
    expect(nochmal(plan(), { brutto: 5000 }).vorsorgen.map(v => v.id)).toEqual(['g', 'b', 'd', 'r', 'e', 'b2']);
  });
  it('ein neues Wunschalter gilt für alle, sonst behält jede ihren Beginn', () => {
    expect(nochmal(plan(), { wunsch: 3500 }).vorsorgen[0]!.beginn).toBe(65);
    expect(
      nochmal(plan(), { ret: 64 })
        .vorsorgen.slice(0, 3)
        .map(v => v.beginn),
    ).toEqual([64, 64, 64]);
  });
  it('ein neues Guthaben kommt als weiterer Stand dazu', () => {
    const p = nochmal(plan(), { dStand: 30000, dStandD: '2027-01-05' });
    expect(von(p, 'depot').staende).toEqual([
      { betrag: 25000, am: HEUTE },
      { betrag: 30000, am: '2027-01-05' },
    ]);
  });
  it('fällt ein Vertrag weg, verschwinden seine Änderungen in den Simulationen', () => {
    const p = nochmal(plan(), { b: 0 });
    expect(p.vorsorgen.map(v => v.id)).toEqual(['g', 'd', 'r', 'e', 'b2']);
    expect(p.simulationen[0]!.vorsorgen).toEqual({ d: { sparrate: 500 } });
  });
  it('kommt ein AVD dazu, ersetzt es das nur simulierte', () => {
    const alt = plan();
    alt.simulationen[0]!.dazu = [neuesAvd({ id: 'sim' })];
    const p = nochmal(alt, { a: 1 });
    expect(p.vorsorgen.filter(v => v.art === 'avd')).toHaveLength(1);
    expect(p.simulationen[0]!.dazu).toEqual([]);
  });
  it('eine laufende Pause bleibt, solange sich daran nichts ändert', () => {
    const alt = plan();
    alt.ich.status = 'alg';
    const pause = { ab: 33, jahre: 2, beitrag: 0 };
    Object.assign(alt.vorsorgen[0]!, { pause, pauseAnteil: 60 });
    expect(nochmal(alt, { wunsch: 2000 }).vorsorgen[0]).toMatchObject({ pause, pauseAnteil: 60 });
    expect(nochmal(alt, { pauseJ: 3 }).vorsorgen[0]).toMatchObject({ pause: { ab: 34, jahre: 3 }, pauseAnteil: 80 });
    expect(nochmal(alt, { status: 'ohne' }).vorsorgen[0]).toMatchObject({
      pause: { ab: 34, jahre: 2 },
      pauseAnteil: 0,
    });
  });
  it('die geschätzte Rente folgt einem neuen Gehalt, eine eigene nicht', () => {
    const alt = neuerPlan({ vorsorgen: [neueGesetzliche({ rente: 1400, geschaetzt: ['rente'] })] });
    const rente = (w: Werte) => {
      const u = { plan: alt, heute: HEUTE, nochmal: true, vorhanden: anfang(alt, true) };
      return antworten({ ...anfang(alt), ...w }, u).wert('rente');
    };
    expect(rente({})).toBe(1400);
    expect(rente({ brutto: 6000 })).toBeGreaterThan(1800);
    expect(rente({ brutto: 6000, rente: 1500 })).toBe(1500);
  });
});

describe('Riester-Vertrag ins Altersvorsorgedepot', () => {
  const mit = { a: 1, aRiester: 12000, aRiesterD: '2025-12-31' };
  const riester = (p: Plan) => p.vorsorgen.filter((v): v is Riester => v.art === 'riester');
  it('Guthaben und Datum aus der Jahresmitteilung reichen', () => {
    const p = neu({ ...mit, ret: 66 });
    expect(p.vorsorgen.map(v => v.art)).toEqual(['avd', 'riester']);
    expect(riester(p)[0]).toMatchObject({
      verwendung: 'uebertragen',
      beginn: 66,
      wechselkosten: 300,
      staende: [{ betrag: 12000, am: '2025-12-31' }],
    });
  });
  it('leer gelassen oder ohne Altersvorsorgedepot entsteht keiner', () => {
    expect(riester(neu({ a: 1 }))).toEqual([]);
    expect(riester(neu({ ...mit, a: 0 }))).toEqual([]);
  });
  it('beim Wiederholen bleibt er derselbe, ein neuer Betrag kommt als Stand dazu', () => {
    const alt = neu(mit);
    riester(alt)[0]!.wechselkosten = 150;
    expect(riester(nochmal(alt))).toEqual(riester(alt));
    const p = nochmal(alt, { aRiester: 13000, aRiesterD: '2026-12-20' });
    expect(riester(p)).toHaveLength(1);
    expect(riester(p)[0]).toMatchObject({
      id: riester(alt)[0]!.id,
      wechselkosten: 150,
      staende: [
        { betrag: 12000, am: '2025-12-31' },
        { betrag: 13000, am: '2026-12-20' },
      ],
    });
  });
  it('steht er schon in der Digitalen Rentenübersicht, zählt er nur einmal', () => {
    const fund = [neuesRiester({ id: 'f', name: 'Riester bei der Bank' })];
    const p = fertigerPlan(
      { ...LEER, ...mit },
      { plan: neuerPlan(), heute: HEUTE, nochmal: false, vorhanden: {} },
      fund,
    );
    expect(riester(p)).toHaveLength(1);
    expect(riester(p)[0]).toMatchObject({ id: 'f', name: 'Riester bei der Bank', verwendung: 'uebertragen' });
  });
});

describe('Mit Verträgen aus der Digitalen Rentenübersicht', () => {
  it('der erste betriebliche füllt die Felder, alles Weitere kommt dazu', () => {
    const fund = [
      neueGesetzliche({ rente: 1234, briefJahr: 2025, briefHalbjahr: 1 }),
      neueBetriebliche({ name: 'Pensionskasse' }),
      neueBetriebliche({ name: 'Direktversicherung' }),
      neuesRiester({ name: 'Riester' }),
    ];
    const u = { plan: neuerPlan(), heute: HEUTE, nochmal: false, vorhanden: {} };
    const p = fertigerPlan({ ...LEER, g: 1, rente: 1234, b: 1, bStand: 8000 }, u, fund);
    expect(p.vorsorgen.map(v => v.name)).toEqual([
      'Gesetzliche Rente',
      'Pensionskasse',
      'Direktversicherung',
      'Riester',
    ]);
    expect(von(p, 'gesetzlich')).toMatchObject({ briefJahr: 2025, briefHalbjahr: 1 });
    // Wer den Betrag danach ändert, hat einen neueren Brief
    const q = fertigerPlan({ ...LEER, g: 1, rente: 1300 }, u, fund);
    expect(von(q, 'gesetzlich')).toMatchObject({ briefJahr: 2026, briefHalbjahr: 2 });
  });
});
