// Jede Rechenregel aus docs/umsetzung.md mit bekanntem Ergebnis bzw. bekannter Richtung.
import { describe, expect, it } from 'vitest';
import {
  leereSimulation,
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Plan,
  type Vorsorge,
} from '../src/daten/modell';
import { rechne, spanne, type Ergebnis } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan, welt: 'aktuell' | 'A' = 'aktuell') => rechne(p, welt, 1, HEUTE);
const posten = (e: Ergebnis, id: string) => e.posten.find(x => x.id === id)!;
const real = (e: Ergebnis, x: number) => x / e.preisindex;
const alle = (): Vorsorge[] => [
  neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 14 }),
  neueBetriebliche({ id: 'b', eigen: 160, zuschuss: 40, staende: stand(9000) }),
  neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 }),
  neuesAvd({ id: 'a' }),
];

describe('Grundsätze', () => {
  const e = r(planMit({ vorsorgen: alle() }));
  it('die Summe der Posten ergibt genau das Gesamtnetto', () => {
    expect(e.posten.reduce((s, p) => s + p.netto, 0)).toBeCloseTo(e.nettoImMonat, 8);
    for (const j of e.jahre) expect(j.posten.reduce((s, p) => s + p.netto, 0)).toBeCloseTo(j.netto, 8);
  });
  it('netto ist brutto minus Steuer minus Krankenkasse', () => {
    for (const p of e.posten) expect(p.netto).toBeCloseTo(p.brutto - p.steuer - p.krankenkasse, 6);
  });
  it('der Umschalter Kaufkraft ändert nur die Anzeige', () => {
    const p = planMit({ vorsorgen: alle() });
    const q = { ...p, einstellungen: { ...p.einstellungen, kaufkraft: false } };
    expect(r(q).nettoImMonat).toBe(r(p).nettoImMonat);
    expect(r(q).rechenweg.g!.at(-1)!.wert).not.toBe(r(p).rechenweg.g!.at(-1)!.wert);
  });
  it('gleiche Eingaben ergeben gleiche Ergebnisse', () =>
    expect(spanne(planMit(), 'aktuell', 1, HEUTE, 100)).toEqual(spanne(planMit(), 'aktuell', 1, HEUTE, 100)));
  it('jeder Betrag hat Formel und Herkunft', () => {
    for (const s of Object.values(e.rechenweg).flat()) {
      expect(s.formel).toBeTruthy();
      expect(s.herkunft).toBeTruthy();
    }
  });
});

describe('Zeit', () => {
  const beginn = (geburt: string) => {
    const p = planMit({ ich: neuesIch({ geburtsdatum: geburt }), vorsorgen: [neueGesetzliche({ id: 'g' })] });
    const e = r(p);
    return e.jahre.find(j => j.netto > 0)!;
  };
  it('beginnt im Monat nach dem Geburtstag, bei Geburt am Ersten im Geburtsmonat', () => {
    // Im Startjahr der Zahlung ist die Jahressumme gleich Monatsbetrag mal Monate: geboren 30.11. heißt ein Monat, 1.12. ebenfalls ein Monat
    expect(beginn('1992-11-30').jahr).toBe(2059);
    expect(beginn('1992-12-31').jahr).toBe(2060);
    expect(beginn('1993-01-01').jahr).toBe(2060);
  });
});

describe('Gesetzliche Rente', () => {
  const mit = (beginnAlter: number, vj: number, extra = {}) =>
    r(
      planMit({
        vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: vj, beginn: beginnAlter, ...extra })],
      }),
    );
  it('früher heißt weniger, später mehr', () => {
    const [frueh, regel, spaet] = [63, 67, 70].map(a => real(mit(a, 14), posten(mit(a, 14), 'g').brutto));
    expect(frueh!).toBeLessThan(regel! * 0.86);
    expect(spaet!).toBeGreaterThan(regel! * 1.17);
    expect(mit(63, 14).rente!.prozent).toBeCloseTo(-14.4);
    expect(mit(70, 14).rente!.prozent).toBeCloseTo(18);
  });
  it('rechnet ab dem regulären Rentenalter und sagt das, wenn der Beginn nicht geht', () => {
    const e = mit(63, 14);
    const kurz = r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1970-05-05' }),
        vorsorgen: [neueGesetzliche({ id: 'g', versicherungsjahre: 10, beginn: 63 })],
      }),
    );
    expect(e.rente!.geht).toBe(true);
    expect(kurz.rente).toMatchObject({ geht: false, ab: 67, wunsch: 63 });
    expect(kurz.hinweise.join()).toContain('nicht möglich');
  });
  it('ein Rentenbrief ohne Änderungen wird genau übernommen', () =>
    expect(mit(67, 14).rente!.punkte).toBeCloseTo(1670 / 42.52, 6));
  it('Pause, früheres Aufhören und Entgeltumwandlung senken die Punkte', () => {
    const basis = mit(67, 14).rente!.punkte;
    expect(mit(67, 14, { pause: { ab: 40, jahre: 3, beitrag: 0 } }).rente!.punkte).toBeLessThan(basis - 2);
    expect(mit(67, 14, { pause: { ab: 40, jahre: 3, beitrag: 0 }, pauseAnteil: 80 }).rente!.punkte).toBeGreaterThan(
      basis - 1,
    );
    const frueher = r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, arbeitBis: 60 }),
        vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670 })],
      }),
    );
    expect(frueher.rente!.punkte).toBeLessThan(basis - 5);
    const p = planMit({ vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670 })] });
    p.simulationen = [{ ...leereSimulation('A'), dazu: [neueBetriebliche({ id: 'neu', eigen: 300 })] }];
    expect(r(p, 'A').rente!.punkte).toBeLessThan(r(p).rente!.punkte - 1);
  });
  it('Selbstständige behalten ihre Punkte und sammeln keine neuen', () => {
    // Punkte laut Brief minus die 31 Jahre bis 67, die der Brief noch unterstellt
    const e = r(
      planMit({ ich: neuesIch({ status: 'selbst' }), vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670 })] }),
    );
    expect(e.rente!.punkte).toBeCloseTo(1670 / 42.52 - (31 * 4000 * 12) / 51944, 6);
  });
});

describe('Betriebliche Altersvorsorge', () => {
  const bav = (t = {}) =>
    r(planMit({ vorsorgen: [neueBetriebliche({ id: 'b', staende: stand(9000), eigen: 160, zuschuss: 40, ...t })] }));
  it('nur der Fondsanteil, Rentenfaktor ändert sich um 3 % je Jahr', () => {
    const a = bav();
    const k = posten(a, 'b').kapital;
    expect(posten(a, 'b').brutto).toBeCloseTo((k / 1e4) * 27, 6);
    const f = bav({ beginn: 65 });
    expect(posten(f, 'b').brutto).toBeCloseTo((posten(f, 'b').kapital / 1e4) * 27 * 0.94, 6);
  });
  it('unter dem Freibetrag fällt kein Beitrag an', () =>
    expect(posten(bav({ eigen: 0, zuschuss: 0, staende: stand(2000) }), 'b').krankenkasse).toBe(0));
  it('Einmalbetrag geht ins Depot, sonst steht er einzeln', () => {
    const ohne = bav({ auszahlung: 'kapital' });
    expect(ohne.einmalig[0]).toMatchObject({ insDepot: false });
    expect(ohne.einmalig[0]!.netto).toBeLessThan(ohne.einmalig[0]!.brutto);
    expect(posten(ohne, 'b').brutto).toBe(0);
    const mit = r(
      planMit({
        vorsorgen: [
          neueBetriebliche({ id: 'b', staende: stand(9000), auszahlung: 'kapital' }),
          neuesDepot({ id: 'd', sparrate: 0, staende: stand(10000) }),
        ],
      }),
    );
    const nur = r(planMit({ vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, staende: stand(10000) })] }));
    expect(mit.einmalig[0]!.insDepot).toBe(true);
    expect(posten(mit, 'd').brutto).toBeGreaterThan(posten(nur, 'd').brutto * 1.5);
  });
});

describe('Altersvorsorgedepot', () => {
  const zulageImJahr = (beitrag: number, kinder: number) =>
    r(
      planMit({
        ich: neuesIch({ geburtsdatum: '1992-03-14', kinder, alterJuengstes: 2 }),
        vorsorgen: [neuesAvd({ id: 'a', beitrag })],
      }),
    ).jahre[0]!.posten[0]!.zulage;
  it('Grundzulage und Kinderzulage je Kind (§§ 84, 85 EStG)', () => {
    expect(zulageImJahr(150, 0)).toBeCloseTo(540);
    expect(zulageImJahr(9, 0)).toBe(0);
    expect(zulageImJahr(150, 2)).toBeCloseTo(540 + 600);
    expect(zulageImJahr(25, 2)).toBeCloseTo(150 + 2 * 300); // 300 € Beitrag: je Kind 100 %, höchstens 300 €
    expect(zulageImJahr(10, 3)).toBeCloseTo(60 + 3 * 120);
  });
  it('mit Depot fließt der Steuervorteil hinein, sonst nicht', () => {
    const mit = (erstattung: 'depot' | 'ausgeben') =>
      posten(r(planMit({ vorsorgen: [neuesAvd({ id: 'a', erstattung }), neuesDepot({ id: 'd' })] })), 'd').kapital;
    expect(mit('depot')).toBeGreaterThan(mit('ausgeben'));
  });
  it('zahlt bis zum Ende des Plans', () => {
    const e = r(planMit({ vorsorgen: [neuesAvd({ id: 'a', planBis: 85 })] }));
    expect(e.jahre.find(j => j.alter === 84)!.netto).toBeGreaterThan(0);
    expect(e.jahre.find(j => j.alter === 87)!.netto).toBe(0);
  });
});

describe('Depot und Entnahme', () => {
  const p = (e = {}) =>
    planMit({
      vorsorgen: [neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 })],
      entnahmen: [neueEntnahme(1, e)],
    });
  it('Aufbrauchen: am gewählten Alter ist das Depot leer, vorher nicht', () => {
    const e = r(p({ bis: 95 }));
    expect(e.entnahme!.leerAlter).toBeNull();
    const vor = e.jahre.find(j => j.alter === 92)!;
    const ende = e.jahre.find(j => j.alter === 95)!;
    expect(vor.posten[0]!.stand).toBeGreaterThan(0);
    expect(ende.posten[0]!.stand).toBeLessThan(e.entnahme!.kapital * 0.005);
  });
  it('Kapital erhalten: die Kaufkraft des Depots bleibt ungefähr gleich', () => {
    const e = r(p({ art: 'erhalten' }));
    const bei = (a: number) => {
      const j = e.jahre.find(x => x.alter === a)!;
      return j.posten[0]!.stand / j.preisindex;
    };
    expect(Math.abs(bei(90) / bei(69) - 1)).toBeLessThan(0.05);
  });
  it('fester Betrag zeigt, wie lange es reicht', () =>
    expect(r(p({ art: 'fest', betrag: 5000 })).entnahme!.leerAlter).toBeLessThan(80));
  it('ein Crash trifft nur im gewählten Jahr und senkt danach das Depot', () => {
    const ohne = r(p({ art: 'fest', betrag: 800 }));
    const mit = r(p({ art: 'fest', betrag: 800, boerse: 'crash', crashAlter: 68 }));
    const s = (e: Ergebnis, a: number) => e.jahre.find(x => x.alter === a)!.posten[0]!.stand;
    expect(s(mit, 67)).toBeCloseTo(s(ohne, 67), 4);
    expect(s(mit, 68)).toBeLessThan(s(ohne, 68) * 0.65);
  });
  it('schwache Jahre senken die Rate oder verkürzen die Dauer', () =>
    expect(r(p({ boerse: 'schwach' })).jahre.find(j => j.alter === 75)!.posten[0]!.stand).toBeLessThan(
      r(p()).jahre.find(j => j.alter === 75)!.posten[0]!.stand,
    ));
  it('Leitplanken halten die Rate zwischen Unter- und Obergrenze', () => {
    const e = r(p({ art: 'leitplanken', betrag: 1000, untergrenze: 900, obergrenze: 1100 }));
    for (const j of e.jahre.filter(x => x.alter > 67 && x.alter < 85)) {
      const v = j.posten[0]!.brutto / j.preisindex;
      if (v > 0) {
        expect(v).toBeGreaterThanOrEqual(899);
        expect(v).toBeLessThanOrEqual(1101);
      }
    }
  });
  it('Verläufe: schlecht < erwartet < gut und die Quote liegt zwischen 0 und 100', () => {
    const plan = p();
    const s = spanne(plan, 'aktuell', 1, HEUTE);
    const e = r(plan);
    expect(s.schlecht).toBeLessThan(e.nettoImMonat);
    expect(s.gut).toBeGreaterThan(e.nettoImMonat);
    expect(s.treffer).toBeGreaterThanOrEqual(0);
    expect(s.reicht).toBeLessThanOrEqual(100);
  });
  it('Verkauf nur auf den Gewinn: höherer Einstand, weniger Steuer', () => {
    const st = (einstand: number) =>
      posten(r(planMit({ vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, staende: stand(200000), einstand })] })), 'd')
        .steuer;
    expect(st(200000)).toBeLessThan(st(10000));
  });
});

describe('Weitere Einnahmen, Riester und Ereignisse', () => {
  it('weitere Einnahmen zählen mit', () =>
    expect(posten(r(planMit({ vorsorgen: [neueEinnahme({ id: 'e', betrag: 400 })] })), 'e').netto).toBeGreaterThan(0));
  it('Riester: ruhen lassen ergibt eine Rente, der Übertrag füllt das AVD', () => {
    const ries = (verwendung: 'ruhen' | 'uebertragen') =>
      r(
        planMit({
          vorsorgen: [
            neuesRiester({ id: 'r', staende: stand(10000), verwendung, wechselkosten: 150 }),
            neuesAvd({ id: 'a', beitrag: 0 }),
          ],
        }),
      );
    expect(posten(ries('ruhen'), 'r').brutto).toBeGreaterThan(0);
    const u = ries('uebertragen');
    expect(u.posten.map(x => x.id)).toEqual(['a']);
    expect(posten(u, 'a').brutto).toBeGreaterThan(0);
  });
  it('Ereignisse lassen sich einzeln abschalten', () => {
    const mit = (an: boolean) =>
      posten(
        r(
          planMit({
            ich: neuesIch({
              geburtsdatum: '1992-03-14',
              ereignisse: [{ id: '1', art: 'einmalzahlung', ab: 40, wert: 20000, vorsorge: 'd', an }],
            }),
            vorsorgen: [neuesDepot({ id: 'd' })],
          }),
        ),
        'd',
      ).kapital;
    expect(mit(true)).toBeGreaterThan(mit(false) + 20000);
  });
  it('Teilzeit und Gehaltssprung ändern die Rentenpunkte', () => {
    const pkt = (art: 'arbeitszeit' | 'gehalt', wert: number) =>
      r(
        planMit({
          ich: neuesIch({
            geburtsdatum: '1992-03-14',
            brutto: 4200,
            ereignisse: [{ id: '1', art, ab: 40, wert, an: true }],
          }),
          vorsorgen: [neueGesetzliche({ id: 'g', rente: 1670 })],
        }),
      ).rente!.punkte;
    expect(pkt('arbeitszeit', 50)).toBeLessThan(pkt('gehalt', 0) - 8);
    expect(pkt('gehalt', 10)).toBeGreaterThan(pkt('gehalt', 0));
  });
});

describe('Simulation', () => {
  it('lässt „Aktuell“ unverändert und rechnet mit dessen neuen Werten weiter', () => {
    const plan = planMit();
    const vorher = r(plan).nettoImMonat;
    plan.simulationen = [{ ...leereSimulation('A'), vorsorgen: { d: { sparrate: 500 } } }];
    expect(r(plan, 'A').nettoImMonat).toBeGreaterThan(vorher);
    expect(r(plan).nettoImMonat).toBe(vorher);
    plan.ich = { ...plan.ich, inflation: 3 };
    expect(r(plan, 'A').nettoImMonat / r(plan, 'A').preisindex).not.toBeCloseTo(
      r(plan).nettoImMonat / r(plan).preisindex,
      0,
    );
  });
});
