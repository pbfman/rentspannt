// „Jede Zahl lässt sich nachrechnen“: liest die angezeigten Formeln wie ein Mensch und rechnet sie nach
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Plan,
} from '../src/daten/modell';
import { rechne, type Schritt } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const zahlen = (t: string) =>
  [...t.replaceAll(/− ?/g, '-').matchAll(/-?\d[\d.]*(?:,\d+)?/g)].map(m =>
    Number(m[0].replaceAll('.', '').replace(',', '.')),
  );
const zahl = (t: string) => zahlen(t)[0]!;

// Gibt zurück, wie weit die Formel vom angezeigten Wert abweicht. null: nichts zum Nachrechnen
function abweichung(s: Schritt, alle: Schritt[]): number | null {
  const wert = zahl(s.wert);
  const f = s.formel;
  const z = zahlen(f);
  const brutto = zahl(alle.find(x => /brutto$/.test(x.label) && x.teil === 'rechnung')?.wert ?? '0');
  if (/ ÷ 10\.000 × /.test(f)) return (z[0]! / 10_000) * z[2]! - wert;
  if (s.label === 'Rente brutto' && /Punkte ×/.test(f)) return (z[0]! + z[1]!) * z[2]! * z[3]! - wert;
  if (s.label === 'Rentenpunkte laut Brief') return z[0]! / z[1]! - wert;
  if (/der halbe Beitrag/.test(f)) return -(z[0]! * z[1]!) / 100 - wert;
  if (/^Teil über/.test(f)) return -((brutto - z[0]!) * z[1]!) / 100 - wert;
  if (s.label === 'Pflegeversicherung') return -(z[0]! * z[1]!) / 100 - wert;
  if (s.label === 'Netto')
    return brutto + alle.filter(x => x.teil === 'abzug').reduce((a, x) => a + zahl(x.wert), 0) - wert;
  if (/ Rendite.* = /.test(f)) {
    const [links, rechts] = f.split(' = ') as [string, string];
    const teile = [...links.replace(/nach .*/, '').matchAll(/([+−]?) ?([\d.]+(?:,\d+)?) €/g)];
    const summe = teile.reduce((a, t) => a + (t[1] === '−' ? -1 : 1) * zahl(t[2]!), 0);
    return summe - zahl(rechts);
  }
  return null;
}

const faelle: [string, Partial<Plan>][] = [
  [
    'alles zusammen',
    {
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 14 }),
        neueBetriebliche({ id: 'b', eigen: 160, zuschuss: 40, staende: stand(9000) }),
        neuesAvd({ id: 'a' }),
        neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 }),
        neuesRiester({ id: 'r', staende: stand(12000) }),
        neueEinnahme({ id: 'e' }),
      ],
    },
  ],
  [
    'AVD als lebenslange Rente ab 65, vorher 30 % auf einmal',
    { vorsorgen: [neuesAvd({ id: 'a', auszahlung: 'rente', beginn: 65, teil: 30 })] },
  ],
  ['AVD als lebenslange Rente ab 70', { vorsorgen: [neuesAvd({ id: 'a', auszahlung: 'rente', beginn: 70 })] }],
  ['AVD als Auszahlplan mit Teilbetrag', { vorsorgen: [neuesAvd({ id: 'a', teil: 20, planBis: 85 })] }],
  [
    'Rente früher, Betriebsrente mit 63',
    {
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 2000, versicherungsjahre: 20, beginn: 64 }),
        neueBetriebliche({ id: 'b', eigen: 300, zuschuss: 60, beginn: 63, staende: stand(40000) }),
      ],
    },
  ],
  [
    'später in Rente, kinderlos, zwei Betriebsrenten',
    {
      ich: neuesIch({ geburtsdatum: '1980-05-03', brutto: 6000, kinder: 0 }),
      vorsorgen: [
        neueGesetzliche({ id: 'g', rente: 2100, versicherungsjahre: 25, beginn: 69 }),
        neueBetriebliche({ id: 'b', eigen: 200, staende: stand(50000), beginn: 69 }),
        neueBetriebliche({ id: 'c', eigen: 100, staende: stand(30000), beginn: 69 }),
      ],
    },
  ],
  [
    'Riester im Übertrag, Entnahme bis 100',
    {
      vorsorgen: [
        neuesRiester({ id: 'r', verwendung: 'uebertragen', staende: stand(30000) }),
        neuesDepot({ id: 'd', staende: stand(10000) }),
      ],
      entnahmen: [neueEntnahme(1, { bis: 100 })],
    },
  ],
  [
    'Rente läuft schon',
    {
      ich: neuesIch({ geburtsdatum: '1956-02-10', brutto: 0 }),
      vorsorgen: [neueGesetzliche({ id: 'g', rente: 1450, beginn: 66 })],
    },
  ],
];

describe('Rechenweg zum Nachrechnen', () => {
  for (const kaufkraft of [true, false])
    it.each(faelle)(`%s, ${kaufkraft ? 'in heutiger Kaufkraft' : 'wie auf dem Konto'}`, (_, teil) => {
      const p = planMit(teil);
      p.einstellungen.kaufkraft = kaufkraft;
      const e = rechne(p, 'aktuell', 1, HEUTE);
      const falsch: string[] = [];
      let geprueft = 0;
      for (const [id, schritte] of Object.entries(e.rechenweg))
        for (const s of schritte) {
          const x = abweichung(s, schritte);
          if (x == null) continue;
          geprueft++;
          // Angezeigt wird gerundet, deshalb darf es um höchstens 0,3 % oder zwei Euro abweichen
          if (
            Math.abs(x) >
            Math.max(
              s.label.startsWith('Guthaben') || s.label.startsWith('Depot') ? 3 : 0.05,
              Math.abs(zahl(s.wert)) * 0.003,
            )
          )
            falsch.push(`${id} ${s.label}: ${s.wert} ist nicht ${s.formel} (Abweichung ${x.toFixed(2)})`);
        }
      expect(falsch).toEqual([]);
      expect(geprueft).toBeGreaterThan(1);
    });
});
