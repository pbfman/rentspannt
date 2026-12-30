// Was immer gelten muss, geprüft an vielen zufälligen, aber realistischen Plänen.
import { describe, expect, it } from 'vitest';
import {
  leereSimulation,
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  type Depot,
  type Plan,
  type Vorsorge,
} from '../src/daten/modell';
import { rechne, spanne, type Ergebnis } from '../src/rechnung';
import { HEUTE } from './hilfen';

function zufallsplan(start: number): Plan {
  let s = start * 7919 + 1;
  const z = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const von = (a: number, b: number) => Math.round(a + z() * (b - a));
  const st = (b: number) => [{ betrag: b, am: HEUTE }];
  const beginn = von(63, 70);
  return neuerPlan({
    ich: neuesIch({
      geburtsdatum: `${von(1965, 2002)}-${String(von(1, 12)).padStart(2, '0')}-${String(von(1, 28)).padStart(2, '0')}`,
      brutto: von(20, 90) * 100,
      kinder: von(0, 3),
      alterJuengstes: von(0, 15),
      inflation: von(1, 3),
    }),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: von(80, 250) * 10, versicherungsjahre: 40, beginn }),
      neueBetriebliche({
        id: 'b',
        eigen: von(5, 25) * 10,
        zuschuss: von(0, 5) * 10,
        staende: st(von(0, 40) * 1000),
        beginn: von(63, 70),
      }),
      neuesAvd({ id: 'a', beitrag: von(2, 30) * 10, beginn: von(65, 70) }),
      neuesDepot({
        id: 'd',
        sparrate: von(5, 80) * 10,
        staende: st(von(1, 90) * 1000),
        einstand: 1000,
        beginn: von(60, 70),
        rendite: von(3, 8),
      }),
    ],
    entnahmen: [neueEntnahme(1, { bis: von(85, 100) })],
  });
}
const real = (e: Ergebnis) => e.nettoImMonat / e.preisindex;
const netto = (p: Plan) => real(rechne(p, 'aktuell', 1, HEUTE));
const mit = (p: Plan, f: (q: Plan) => void) => {
  const q = structuredClone(p);
  f(q);
  return q;
};
const v = <T extends Vorsorge>(p: Plan, id: string) => p.vorsorgen.find(x => x.id === id) as T;
const plaene = Array.from({ length: 60 }, (_, i) => zufallsplan(i + 1));
// Ein halber Euro Spielraum: Grenzen im Steuer- und Beitragsrecht machen kleine Stufen
const nichtWeniger = (name: string, f: (q: Plan) => void, spiel = 0.5) =>
  it(`${name}: nie weniger Netto`, () => {
    plaene.forEach((p, i) => {
      const a = netto(p);
      const b = netto(mit(p, f));
      if (b < a - spiel) expect.fail(`Plan ${i + 1}: ${a.toFixed(2)} → ${b.toFixed(2)}`);
    });
  });

describe('Mehr hilft mehr', () => {
  nichtWeniger('100 € mehr ins Depot', q => {
    v<Depot>(q, 'd').sparrate += 100;
  });
  nichtWeniger('10.000 € mehr im Depot', q => {
    v<Depot>(q, 'd').staende[0]!.betrag += 10000;
  });
  nichtWeniger('mehr Rendite im Depot', q => {
    v<Depot>(q, 'd').rendite += 1;
  });
  nichtWeniger('weniger Kosten', q => {
    v<Depot>(q, 'd').kosten = 0;
  });
  nichtWeniger('mehr selbst eingezahlt, weniger Gewinn', q => {
    v<Depot>(q, 'd').einstand *= 5;
  });
  nichtWeniger('höhere gesetzliche Rente', q => {
    (v(q, 'g') as { rente: number }).rente += 100;
  });
  nichtWeniger('mehr Zuschuss vom Arbeitgeber', q => {
    (v(q, 'b') as { zuschuss: number }).zuschuss += 50;
  });
  nichtWeniger('höherer Beitrag im AVD', q => {
    (v(q, 'a') as { beitrag: number }).beitrag += 50;
  });
  nichtWeniger('keine Kirchensteuer statt Kirchensteuer', q => {
    q.ich.kirche = false;
  });
  // Der Steuervorteil im AVD ist mit Kirchensteuer größer und flösse sonst ins Depot, deshalb hier „ausgeben“
  it('Kirchensteuer: nie mehr Netto', () =>
    plaene.forEach(roh => {
      const p = mit(roh, q => {
        (v(q, 'a') as { erstattung: string }).erstattung = 'ausgeben';
      });
      expect(
        netto(
          mit(p, q => {
            q.ich.kirche = true;
          }),
        ),
      ).toBeLessThanOrEqual(netto(p) + 0.01);
    }));
  it('früher in Rente: nie mehr gesetzliche Rente', () =>
    plaene.forEach(p => {
      const br = (a: number) => {
        const e = rechne(
          mit(p, q => {
            v(q, 'g').beginn = a;
          }),
          'aktuell',
          1,
          HEUTE,
        );
        return e.posten.find(x => x.id === 'g')!.brutto / e.preisindex;
      };
      expect(br(64)).toBeLessThan(br(67));
      expect(br(67)).toBeLessThan(br(70));
    }));
});

describe('Was nichts ändern darf', () => {
  it('Reihenfolge der Vorsorgen', () =>
    plaene.forEach(p =>
      expect(
        netto(
          mit(p, q => {
            q.vorsorgen.reverse();
          }),
        ),
      ).toBeCloseTo(netto(p), 6),
    ));
  it('der Wunschbetrag', () =>
    plaene.forEach(p =>
      expect(
        netto(
          mit(p, q => {
            q.ich.wunsch *= 2;
          }),
        ),
      ).toBeCloseTo(netto(p), 9),
    ));
  it('ein Depot, aufgeteilt in zwei halbe', () =>
    plaene.forEach((p, i) => {
      const geteilt = mit(p, q => {
        const d = v<Depot>(q, 'd');
        d.sparrate /= 2;
        d.einstand /= 2;
        d.staende[0]!.betrag /= 2;
        q.vorsorgen.push({ ...structuredClone(d), id: 'd2' });
      });
      if (Math.abs(netto(geteilt) / netto(p) - 1) > 0.002)
        expect.fail(`Plan ${i + 1}: ganz ${netto(p).toFixed(2)}, geteilt ${netto(geteilt).toFixed(2)}`);
    }));
  it('eine Simulation ohne Änderungen', () =>
    plaene.forEach(p => {
      const q = { ...p, simulationen: [leereSimulation('A')] };
      expect(rechne(q, 'A', 1, HEUTE).nettoImMonat).toBe(rechne(q, 'aktuell', 1, HEUTE).nettoImMonat);
    }));
  it('Vorsorge ohne Inhalt', () =>
    plaene.forEach(p =>
      expect(
        netto(
          mit(p, q => {
            q.vorsorgen.push(neuesDepot({ id: 'leer', sparrate: 0, beginn: v(p, 'd').beginn }));
          }),
        ),
      ).toBeCloseTo(netto(p), 1),
    ));
});

describe('Börsenverläufe', () => {
  it('ohne Schwankung liegen schlecht, erwartet und gut aufeinander', () => {
    for (const p of plaene.slice(0, 10)) {
      const q = mit(p, x => {
        v<Depot>(x, 'd').schwankung = 0;
        x.vorsorgen = x.vorsorgen.filter(y => y.art !== 'avd');
        (v(x, 'b') as { fondsanteil: number }).fondsanteil = 0;
      });
      const s = spanne(q, 'aktuell', 1, HEUTE, 20);
      const e = rechne(q, 'aktuell', 1, HEUTE).nettoImMonat;
      expect(s.schlecht).toBeCloseTo(e, 4);
      expect(s.gut).toBeCloseTo(e, 4);
    }
  });
  it('der mittlere Verlauf liegt nahe beim erwarteten', () => {
    for (const p of plaene.slice(0, 5)) {
      const s = spanne(p, 'aktuell', 1, HEUTE);
      const e = rechne(p, 'aktuell', 1, HEUTE);
      expect(s.schlecht).toBeLessThan(e.nettoImMonat);
      expect(s.gut).toBeGreaterThan(e.nettoImMonat);
    }
  });
});
