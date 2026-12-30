// Fehler, die bei der Durchsicht der Jahresschleife gefunden wurden. Jeder Test beschreibt die Regel.
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuesDepot,
  neuesIch,
  neuesRiester,
  type Plan,
} from '../src/daten/modell';
import { rechne, type Ergebnis } from '../src/rechnung';
import { HEUTE, planMit, stand } from './hilfen';

const r = (p: Plan) => rechne(p, 'aktuell', 1, HEUTE);
const bei = (e: Ergebnis, alter: number, id: string) =>
  e.jahre.find(j => j.alter === alter)!.posten.find(p => p.id === id)!;

describe('Durchsicht der Rechnung', () => {
  it('Riester-Übertrag ohne vorhandenes AVD: das Geld zählt weiter mit', () => {
    const e = r(planMit({ vorsorgen: [neuesRiester({ id: 'r', staende: stand(30000), verwendung: 'uebertragen' })] }));
    expect(e.posten.map(p => p.id)).toEqual(['r']);
    expect(e.nettoImMonat).toBeGreaterThan(0);
    expect(e.rechenweg.r!.at(-1)!.label).toBe('Netto');
  });

  it('private Krankenkasse wird auch ohne gesetzliche Rente abgezogen', () => {
    const ich = neuesIch({ geburtsdatum: '1970-05-05', kvAlter: 'privat', pkvBeitrag: 600 });
    const e = r(
      planMit({
        ich,
        vorsorgen: [
          neueBetriebliche({ id: 'b', staende: stand(100000) }),
          neuesDepot({ id: 'd', staende: stand(100000) }),
        ],
      }),
    );
    expect(e.krankenkasse / e.preisindex).toBeCloseTo(600, 0);
  });

  it('zwei Depots: die Entnahme aus dem einen kostet das andere nichts', () => {
    // Ohne Freistellungsauftrag, denn den teilen sich alle Depots
    const spaeter = neuesDepot({
      freistellung: 0,
      id: 'spaet',
      sparrate: 300,
      staende: stand(20000),
      beginn: 75,
      sparBis: 75,
    });
    const frueh = neuesDepot({
      freistellung: 0,
      id: 'frueh',
      sparrate: 0,
      staende: stand(600000),
      einstand: 100000,
      beginn: 67,
    });
    const allein = r(planMit({ vorsorgen: [spaeter] }));
    const beide = r(planMit({ vorsorgen: [spaeter, frueh] }));
    expect(bei(beide, 72, 'spaet').stand / bei(allein, 72, 'spaet').stand).toBeCloseTo(1, 2);
  });

  it('die Steuer auf eine Einmalentnahme bezahlt das Depot', () => {
    const plan = (einmal: number) =>
      planMit({
        vorsorgen: [neuesDepot({ id: 'd', sparrate: 0, staende: stand(400000), einstand: 1000 })],
        entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 500, einmal })],
      });
    const ohne = r(plan(0));
    const mit = r(plan(100000));
    // 100.000 € plus Steuer auf den Gewinn (70 % steuerpflichtig, 26,375 %) fehlen danach im Depot
    expect(bei(ohne, 67, 'd').stand - bei(mit, 67, 'd').stand).toBeGreaterThan(115000);
  });

  it('nur gezahlte Entgeltumwandlung kostet Rentenpunkte', () => {
    const punkte = (t: object) =>
      r(
        planMit({
          vorsorgen: [
            neueGesetzliche({ id: 'g', rente: 1670 }),
            neueBetriebliche({ id: 'b', eigen: 300, staende: stand(5000), ...t }),
          ],
        }),
      ).rente!.punkte;
    expect(punkte({})).toBeCloseTo(1670 / 42.52, 6); // wie im Rentenbrief
    expect(punkte({ pause: { ab: 40, jahre: 5, beitrag: 0 } })).toBeGreaterThan(punkte({}) + 0.2);
    expect(punkte({ beginn: 62 })).toBeGreaterThan(punkte({}) + 0.2); // ab 62 wird nichts mehr umgewandelt
  });

  it('eine Pause nach dem Arbeitsende bringt keine Punkte', () => {
    const punkte = (pause?: object) =>
      r(
        planMit({
          ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, arbeitBis: 50 }),
          vorsorgen: [
            neueGesetzliche({ id: 'g', rente: 1670, pauseAnteil: 80, ...(pause ? { pause: pause as never } : {}) }),
          ],
        }),
      ).rente!.punkte;
    expect(punkte({ ab: 55, jahre: 5, beitrag: 0 })).toBeCloseTo(punkte(), 6);
  });
});
