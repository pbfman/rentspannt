// Hunderte zufällige Pläne: App gegen die unabhängige zweite Rechnung
import { describe, expect, it } from 'vitest';
import type { Vorsorge } from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { tagVon, zufallsplan } from './zufallsplan';
import { zweitrechnung } from './zweitrechnung';

// Erlaubte Abweichung: Die App rechnet in Jahresschritten, die zweite Rechnung in Monaten
const nah = (a: number, b: number, anteil: number, euro: number) =>
  Math.abs(a - b) <= Math.max(euro, anteil * Math.max(Math.abs(a), Math.abs(b)));

// In dem einen Jahr, in dem im Depot der alte Bestand oder das ganze Geld zu Ende geht, verschiebt sich die Steuer um Monate
const spiel = (nr: number) => (nr % 2 ? 0.012 : 0.025);

// Ein übertragener Riester-Vertrag ohne AVD daneben ist ein Altersvorsorgedepot
const imAvd = (v: Vorsorge) => v.art === 'avd' || (v.art === 'riester' && v.verwendung === 'uebertragen');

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
          return v.art === 'depot' || nah(n, m, imAvd(v) ? 0.015 : 0.007, 1)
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
