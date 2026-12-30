// Hunderte zufällige Pläne: App gegen die unabhängige zweite Rechnung
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Ereignis,
  type Plan,
  type Vorsorge,
} from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { zweitrechnung } from './zweitrechnung';

// Vier verschiedene Tage: Jahresende, Winter, Frühling und Herbst, damit auch angebrochene Jahre vorkommen
export const tagVon = (nr: number) => ['2026-12-27', '2027-05-20', '2028-09-03', '2026-02-10'][nr % 4]!;
export function zufallsplan(nr: number): Plan {
  const HEUTE = tagVon(nr);
  let s = nr * 104729 + 11;
  const z = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const von = (a: number, b: number) => Math.round(a + z() * (b - a));
  const ja = (p: number) => z() < p;
  const st = (b: number) => [{ betrag: b, am: HEUTE }];
  const pause = (p: number) => (ja(p) ? { pause: { ab: von(45, 58), jahre: von(1, 5), beitrag: von(0, 1) * 50 } } : {});
  const v: Vorsorge[] = [];
  const beginn = von(63, 70);
  v.push(
    neueGesetzliche({
      id: 'g',
      rente: von(60, 320) * 10,
      versicherungsjahre: 45,
      beginn,
      briefJahr: von(2024, 2026),
      briefHalbjahr: ja(0.5) ? 1 : 2,
      ...pause(0.2),
      pauseAnteil: von(0, 1) * 80,
    }),
  );
  if (ja(0.6))
    v.push(
      neueBetriebliche({
        id: 'b',
        eigen: von(2, 30) * 10,
        zuschuss: von(0, 10) * 10,
        staende: st(von(0, 60) * 1000),
        beginn: von(63, 70),
        rentenfaktor: von(20, 35),
        fondsanteil: von(0, 10) * 10,
        renditeFonds: von(3, 8),
        renditeRest: von(1, 4),
        kosten: von(0, 15) / 10,
        dynamik: von(0, 3),
        garantie: von(5, 10) * 10,
        ...pause(0.2),
        ...(nr % 5 === 0 ? { gesamtrendite: von(0, 7), mindestrente: 250, garantiekapital: 90000 } : {}),
      }),
    );
  if (ja(0.25))
    v.push(
      neueBetriebliche({
        id: 'b2',
        eigen: von(2, 10) * 10,
        zuschuss: 0,
        staende: st(von(0, 30) * 1000),
        beginn: von(63, 70),
      }),
    );
  if (ja(0.6))
    v.push(
      neuesAvd({
        id: 'a',
        beitrag: von(1, ja(0.3) ? 45 : 15) * 10,
        beginn: von(65, 70),
        auszahlung: ja(0.7) ? 'plan' : 'rente',
        planBis: von(85, 95),
        rendite: von(3, 8),
        kosten: von(0, 10) / 10,
        dynamik: von(0, 2),
        garantie: [0, 80, 100][von(0, 2)]!,
        kinderzulage: ja(0.5) ? 'ich' : 'anderer',
        erstattung: ja(0.5) ? 'depot' : 'ausgeben',
        staende: st(von(0, 5) * 1000),
        ...pause(0.2),
      }),
    );
  if (ja(0.75)) {
    const w = von(0, 150) * 1000;
    v.push(
      neuesDepot({
        id: 'd',
        sparrate: von(0, 100) * 10,
        staende: st(w),
        einstand: Math.round((w * von(20, 100)) / 100),
        beginn: von(60, 70),
        rendite: von(3, 9),
        kosten: von(0, 8) / 10,
        dynamik: von(0, 3),
        aktienfonds: ja(0.8),
        ...pause(0.2),
      }),
    );
  }
  if (ja(0.2))
    v.push(
      neuesRiester({
        id: 'r',
        verwendung: ja(0.5) ? 'behalten' : 'ruhen',
        beitrag: von(3, 15) * 10,
        zulageImJahr: 175,
        eingezahlt: von(0, 20) * 1000,
        staende: st(von(1, 25) * 1000),
        beginn: von(63, 70),
      }),
    );
  if (ja(0.3))
    v.push(
      neueEinnahme({
        id: 'e',
        betrag: von(1, 12) * 100,
        beginn: von(60, 70),
        waechst: von(0, 3),
        steuerpflichtig: ja(0.7),
      }),
    );
  // Jeder zweite Plan bekommt Ereignisse und ein schwierigeres Entnahme-Szenario
  const halb = nr % 2 === 0;
  const schwer = () =>
    halb
      ? {
          einmal: von(0, 3) * 5000,
          barreserve: von(0, 2),
          boerse: (['normal', 'crash', 'schwach'] as const)[von(0, 2)]!,
          crash: von(2, 5) * 10,
          crashAlter: von(68, 85),
          schwachJahre: von(3, 12),
          schwachRendite: von(-1, 2),
          rendite: ja(0.3) ? von(2, 6) : null,
          untergrenze: 500,
          obergrenze: 2500,
        }
      : {};
  const ziel = v.filter(x => x.art !== 'gesetzlich' && x.art !== 'einnahme').map(x => x.id);
  const ereignisse: Ereignis[] = [];
  if (halb) {
    if (ja(0.4)) ereignisse.push({ id: 'e1', art: 'arbeitszeit', ab: von(40, 60), wert: von(5, 9) * 10, an: true });
    if (ja(0.4)) ereignisse.push({ id: 'e2', art: 'gehalt', ab: von(40, 60), wert: von(-10, 20), an: ja(0.8) });
    if (ziel.length && ja(0.6))
      ereignisse.push({
        id: 'e3',
        art: (['sparrate', 'einmalzahlung', 'ruhen'] as const)[von(0, 2)]!,
        ab: von(40, 60),
        wert: von(5, 40) * 10,
        vorsorge: ziel[von(0, ziel.length - 1)]!,
        an: true,
      });
  }
  return neuerPlan({
    ich: neuesIch({
      ereignisse,
      geburtsdatum: `${von(1966, 2002)}-${String(von(1, 12)).padStart(2, '0')}-${String(von(1, 28)).padStart(2, '0')}`,
      brutto: von(15, 110) * 100,
      gehaelter: von(12, 14),
      kinder: von(0, 3),
      erwachseneKinder: ja(0.3),
      alterJuengstes: von(0, 17),
      inflation: von(2, 8) / 2,
      lohnPlus: von(4, 8) / 2,
      gehaltPlus: von(2, 8) / 2,
      kirche: ja(0.3),
      bundesland: ja(0.5) ? 'Bayern' : 'Hessen',
      zusatzbeitrag: ja(0.3) ? von(15, 45) / 10 : null,
      rentenPlus: ja(0.3) ? von(10, 35) / 10 : null,
      arbeitBis: ja(0.2) ? beginn - von(1, 4) : null,
    }),
    vorsorgen: v,
    entnahmen: [
      neueEntnahme(1, {
        ...schwer(),
        bis: von(80, 98),
        art: (
          [
            'aufbrauchen',
            'aufbrauchen',
            'erhalten',
            'prozent',
            'fest',
            ...(halb ? (['leitplanken'] as const) : []),
          ] as const
        )[von(0, halb ? 5 : 4)]!,
        prozent: von(2, 8),
        betrag: von(2, 15) * 100,
      }),
    ],
  });
}

// Erlaubte Abweichung: Die App rechnet in Jahresschritten, die zweite Rechnung in Monaten
const nah = (a: number, b: number, anteil: number, euro: number) =>
  Math.abs(a - b) <= Math.max(euro, anteil * Math.max(Math.abs(a), Math.abs(b)));

// In dem einen Jahr, in dem im Depot der alte Bestand oder das ganze Geld zu Ende geht, verschiebt sich die Steuer um Monate
const spiel = (nr: number) => (nr % 2 ? 0.012 : 0.025);

describe('App gegen zweite Rechnung, 1.000 zufällige Pläne', () => {
  const faelle = Array.from({ length: 1000 }, (_, i) => {
    const nr = i + 1;
    const p = zufallsplan(nr);
    const a = rechne(p, 'aktuell', 1, tagVon(nr));
    const b = zweitrechnung(p, tagVon(nr));
    return { nr, p, a, b };
  });
  const pruefe = (f: (x: (typeof faelle)[number]) => string[]) =>
    expect(faelle.flatMap(x => f(x).map(t => `Plan ${x.nr}: ${t}`))).toEqual([]);
  const paare = ({ a, b }: (typeof faelle)[number]) =>
    a.jahre.flatMap(ja => {
      const jb = b.jahre.find(x => x.jahr === ja.jahr);
      return jb ? [{ ja, jb }] : [];
    });

  it('Renten, Einnahmen und AVD: jeder Bruttobetrag in jedem Jahr', () =>
    pruefe(x =>
      paare(x).flatMap(({ ja, jb }) =>
        ja.posten.flatMap(q => {
          const v = x.p.vorsorgen.find(y => y.id === q.id)!;
          const m = (jb.brutto[q.id] ?? 0) / jb.preis;
          const n = q.brutto / jb.preis;
          return v.art === 'depot' || nah(n, m, v.art === 'avd' ? 0.015 : 0.007, 1)
            ? []
            : [`${v.art} ${ja.jahr}: ${n.toFixed(2)} statt ${m.toFixed(2)}`];
        }),
      ),
    ));
  it('Guthaben in jedem Jahr der Ansparphase', () =>
    pruefe(x =>
      paare(x).flatMap(({ ja, jb }) =>
        ja.posten.flatMap(q => {
          const v = x.p.vorsorgen.find(y => y.id === q.id)!;
          const m = (jb.stand[q.id] ?? 0) / jb.preis;
          const n = q.stand / jb.preis;
          return ja.alter >= v.beginn || nah(n, m, 0.01, 50)
            ? []
            : [`${v.art} ${ja.jahr}: ${n.toFixed(0)} statt ${m.toFixed(0)}`];
        }),
      ),
    ));
  it('Entnahme aus dem Depot im ersten vollen Jahr', () =>
    pruefe(x => {
      const d = x.p.vorsorgen.find(v => v.art === 'depot');
      if (!d) return [];
      const paar = paare(x).find(({ ja }) => ja.alter === d.beginn + 1);
      if (!paar || paar.ja.alter === x.a.entnahme!.leerAlter) return []; // im letzten Jahr zählt nur der Rest
      const n = paar.ja.posten.find(q => q.id === d.id)!.brutto / paar.jb.preis;
      const m = (paar.jb.brutto[d.id] ?? 0) / paar.jb.preis;
      return nah(n, m, spiel(x.nr), 3) ? [] : [`${x.p.entnahmen[0]!.art}: ${n.toFixed(1)} statt ${m.toFixed(1)}`];
    }));
  it('Netto zusammen im angezeigten Jahr', () =>
    pruefe(x => {
      const paar = paare(x).find(({ ja }) => ja.preisindex === x.a.preisindex)!;
      const n = paar.ja.netto / paar.jb.preis;
      const m = Object.values(paar.jb.netto).reduce((s, y) => s + y, 0) / paar.jb.preis;
      return nah(n, m, spiel(x.nr), 5) ? [] : [`${n.toFixed(1)} statt ${m.toFixed(1)}`];
    }));
  it('Netto über die ganze Rentenzeit', () =>
    pruefe(x => {
      let n = 0;
      let m = 0;
      for (const { ja, jb } of paare(x)) {
        n += ja.netto / jb.preis;
        m += Object.values(jb.netto).reduce((s, y) => s + y, 0) / jb.preis;
      }
      return nah(n, m, 0.01, 0) ? [] : [`${((n / m) * 100 - 100).toFixed(2)} % Unterschied`];
    }));
});
