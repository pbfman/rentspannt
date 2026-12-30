// Viele zufällige und extreme Eingaben: nie ein Absturz, nie „keine Zahl“, Summen stimmen.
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
  type EntnahmeArt,
  type Plan,
} from '../src/daten/modell';
import { rechne, spanne } from '../src/rechnung';
import { HEUTE } from './hilfen';

let s = 42;
const zufall = () => (s = (s * 48271) % 2147483647) / 2147483647;
const von = (a: number, b: number) => Math.round(a + zufall() * (b - a));
const eins = <T>(x: readonly T[]) => x[Math.floor(zufall() * x.length)]!;
const vielleicht = () => zufall() < 0.5;
const stand = (b: number) => [{ betrag: b, am: eins([HEUTE, '2021-03-05', '2026-01-31']) }];
const pause = () => (vielleicht() ? { ab: von(16, 75), jahre: von(0, 40), beitrag: von(0, 500) } : undefined);

function plan(): Plan {
  const vorsorgen = [
    vielleicht() &&
      neueGesetzliche({
        id: 'g',
        rente: von(0, 6000),
        versicherungsjahre: von(0, 50),
        beginn: von(60, 75),
        schwerbehindert: vielleicht(),
        pause: pause(),
        pauseAnteil: von(0, 100),
      }),
    vielleicht() &&
      neueBetriebliche({
        id: 'b',
        eigen: von(0, 1500),
        zuschuss: von(0, 1500),
        staende: stand(von(0, 500000)),
        beginn: von(62, 75),
        auszahlung: eins(['rente', 'kapital']),
        pause: pause(),
        dynamik: von(0, 10),
      }),
    vielleicht() &&
      neuesAvd({
        id: 'a',
        beitrag: von(0, 570),
        beginn: von(65, 70),
        auszahlung: eins(['plan', 'rente']),
        planBis: von(85, 105),
        teil: von(0, 30),
        garantie: eins([0, 80, 100]),
        staende: stand(von(0, 100000)),
        pause: pause(),
      }),
    vielleicht() &&
      neuesDepot({
        id: 'd',
        sparrate: von(0, 5000),
        staende: stand(von(0, 2000000)),
        einstand: von(0, 2000000),
        beginn: von(17, 90),
        sparBis: vielleicht() ? von(17, 90) : null,
        rendite: von(0, 12),
        kosten: von(0, 4),
        einmalig: eins([0, 50000]),
        ausschuettend: vielleicht(),
        pause: pause(),
      }),
    vielleicht() && neuesDepot({ id: 'd2', sparrate: von(0, 500), staende: stand(von(0, 50000)), beginn: von(50, 80) }),
    vielleicht() &&
      neuesRiester({
        id: 'r',
        staende: stand(von(0, 80000)),
        verwendung: eins(['behalten', 'ruhen', 'uebertragen']),
        beitrag: von(0, 200),
        wechselkosten: von(0, 1000),
        beginn: von(60, 75),
      }),
    vielleicht() &&
      neueEinnahme({
        id: 'e',
        betrag: von(0, 20000),
        beginn: von(17, 100),
        bis: vielleicht() ? von(18, 105) : null,
        steuerpflichtig: vielleicht(),
      }),
  ].filter(x => !!x);
  return neuerPlan({
    ich: neuesIch({
      geburtsdatum: `${von(1935, 2009)}-${String(von(1, 12)).padStart(2, '0')}-${String(von(1, 28)).padStart(2, '0')}`,
      brutto: von(0, 30000),
      status: eins(['angestellt', 'selbst', 'alg', 'ohne']),
      kinder: von(0, 8),
      alterJuengstes: von(0, 17),
      arbeitBis: vielleicht() ? von(17, 75) : null,
      verheiratet: vielleicht(),
      kvAlter: eins(['gesetzlich', 'privat']),
      kirche: vielleicht(),
      bundesland: eins(['', 'Sachsen', 'Bayern']),
      inflation: von(0, 8),
      rentenPlus: vielleicht() ? von(0, 6) : null,
      kapSteuerAb: vielleicht() ? von(2027, 2060) : null,
      kapSteuerSatz: von(0, 60),
    }),
    vorsorgen,
    entnahmen: [
      neueEntnahme(1, {
        art: eins(['aufbrauchen', 'erhalten', 'fest', 'prozent', 'leitplanken'] satisfies EntnahmeArt[]),
        ab: vielleicht() ? von(17, 90) : null,
        bis: von(76, 105),
        einmal: eins([0, 100000]),
        boerse: eins(['normal', 'crash', 'schwach']),
        crash: von(5, 80),
        crashAlter: von(50, 104),
        schwachRendite: von(-5, 6),
        barreserve: von(0, 5),
      }),
    ],
  });
}

describe('Robustheit', () => {
  it('400 zufällige Pläne: nur endliche Zahlen, Summe der Posten ist das Netto, nichts wird negativ angespart', () => {
    for (let i = 0; i < 400; i++) {
      const p = plan();
      const kontext = () => `Plan ${i}: ${JSON.stringify(p)}`;
      const e = rechne(p, 'aktuell', 1, HEUTE);
      const zahlen = [
        e.nettoImMonat,
        e.sicher,
        e.kapital,
        e.preisindex,
        e.vollAlter,
        ...e.jahre.flatMap(j => [
          j.netto,
          ...j.posten.flatMap(q => [q.netto, q.stand, q.steuer, q.krankenkasse, q.einzahlung]),
        ]),
      ];
      if (!zahlen.every(Number.isFinite)) expect.fail(`keine Zahl in ${kontext()}`);
      if (e.jahre.some(j => j.posten.some(q => q.stand < -0.01 || q.einzahlung < -0.01)))
        expect.fail(`negativer Stand in ${kontext()}`);
      if (Math.abs(e.posten.reduce((a, q) => a + q.netto, 0) - e.nettoImMonat) > 0.01)
        expect.fail(`Summe stimmt nicht in ${kontext()}`);
      if (e.sicher > Math.max(0, e.nettoImMonat) + 0.01)
        expect.fail(
          `sicherer Teil ${e.sicher} über Netto ${e.nettoImMonat}: ${JSON.stringify(e.posten.map(q => [q.art, q.brutto, q.steuer, q.krankenkasse, q.netto, q.sicher]))}`,
        );
    }
  });
  it('40 weitere Pläne mit Börsenverläufen: schlecht ≤ gut, Quoten zwischen 0 und 100', () => {
    for (let i = 0; i < 40; i++) {
      const p = plan();
      const v = spanne(p, 'aktuell', 1, HEUTE, 20);
      if (
        ![v.schlecht, v.gut, v.treffer, v.reicht, v.tragbar].every(Number.isFinite) ||
        v.schlecht > v.gut + 0.01 ||
        v.treffer < 0 ||
        v.treffer > 100 ||
        v.reicht < 0 ||
        v.reicht > 100
      )
        expect.fail(`Plan ${i}: ${JSON.stringify(p)}`);
    }
  });
});

describe('Rechenweg ohne Unsinn', () => {
  it('auch wenn überall 0 eingetragen ist', () => {
    const null0 = <T extends object>(v: T): T =>
      Object.fromEntries(
        Object.entries(v).map(([k, x]) => [
          k,
          typeof x === 'number' && !['beginn', 'planBis', 'briefJahr', 'briefHalbjahr'].includes(k) ? 0 : x,
        ]),
      ) as T;
    for (const kaufkraft of [true, false])
      for (const auszahlung of ['rente', 'plan'] as const) {
        const p = neuerPlan({
          vorsorgen: [
            neueGesetzliche({ id: 'g' }),
            neueBetriebliche({ id: 'b' }),
            neuesAvd({ id: 'a', auszahlung }),
            neuesDepot({ id: 'd' }),
            neuesRiester({ id: 'r' }),
            neueEinnahme({ id: 'e' }),
          ].map(null0),
        });
        p.ich.brutto = 0;
        p.ich.wunsch = 0;
        p.einstellungen.kaufkraft = kaufkraft;
        expect(JSON.stringify(rechne(p, 'aktuell', 1, '2026-12-28').rechenweg)).not.toMatch(
          /NaN|Infinity|undefined|null|∞/,
        );
      }
  });
});
