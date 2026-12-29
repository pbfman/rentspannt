// Vergleich mit den Rechnern von Finanzfluss. Grenzen aus docs/werte-und-tests.md, Erklärungen in docs/vergleich.md.
import { describe, expect, it } from 'vitest';
import F from './finanzfluss.json';
import { neueEinnahme, neueGesetzliche, neuerPlan, neuesAvd, neuesDepot, neuesIch } from '../src/daten/modell';
import { KEINE_WAHL } from '../src/gesetz';
import { nettoHeute, rateAufbrauchen, rateErhalten, rechne } from '../src/rechnung';
import { weltAufbauen } from '../src/rechnung/schleife';
import { HEUTE, planMit } from './hilfen';

const abweichung = (ist: number, soll: number) => Math.abs(ist / soll - 1);

describe('Entnahmeplan: auf den Cent bzw. den gezeigten Euro', () => {
  it.each(F.entnahme.aufbrauchen)('%i € bei %i %% über %i Jahre', (k, r, j, soll, genau) =>
    expect(Math.abs(rateAufbrauchen(k!, r! / 100, j! * 12) - soll!)).toBeLessThanOrEqual(genau!),
  );
  it.each(F.entnahme.erhalten)('Kapital erhalten: %i € bei %i %%', (k, r, soll) =>
    expect(Math.abs(rateErhalten(k!, r! / 100) - soll!)).toBeLessThanOrEqual(0.02),
  );
});

describe('Brutto-Netto 2026', () => {
  it.each(F.bruttoNetto.faelle)('%i € brutto: höchstens 2 € Unterschied', (brutto, soll) => {
    expect(Math.abs(nettoHeute(neuesIch({ brutto }), neuerPlan(), 0, 2026) - soll!)).toBeLessThan(2);
  });
});

describe('Altersvorsorgedepot: höchstens 3 %', () => {
  // Finanzfluss legt den Steuervorteil mit ins Endvermögen. Bei uns fließt er ins Depot, deshalb zählt beides.
  it.each(F.altersvorsorgedepot.faelle)('Alter %i, zu versteuern %i €, %i € im Jahr', (alter, zvE, sparen, soll) => {
    const ich = neuesIch({
      geburtsdatum: `${2026 - alter!}-12-01`,
      brutto: Math.round((zvE! * 1.27) / 12),
      inflation: 0,
      lohnPlus: 0,
      gehaltPlus: 0,
      rentenPlus: 0,
    });
    const e = rechne(
      planMit({
        ich,
        vorsorgen: [
          neuesAvd({ id: 'a', beitrag: sparen! / 12, kosten: 0.2, planBis: 85 }),
          neuesDepot({ id: 'd', sparrate: 0, kosten: 0.2, dynamik: 0 }),
        ],
      }),
      'aktuell',
      1,
      HEUTE,
    );
    const erstattet = e.jahre.find(j => j.alter === 66)!.posten.find(p => p.id === 'd')!.stand;
    expect(abweichung(e.posten.find(p => p.id === 'a')!.kapital + erstattet, soll!)).toBeLessThan(0.03);
  });
});

describe('Rentenrechner', () => {
  // Finanzfluss zählt 12 Beitragsjahre (2026 bis 2037) zu den heutigen Punkten
  const punkte = (heute: number, brutto: number) => heute + (12 * brutto) / 51944;
  it.each(F.rentenrechner.faelle)(
    '%i Punkte und %i € Brutto: Rentenbrief wird unverändert übernommen',
    (p, brutto, soll) => {
      const rente = punkte(p!, brutto!) * 42.52;
      expect(abweichung(rente, soll!)).toBeLessThan(0.01);
      const e = rechne(
        planMit({
          ich: neuesIch({ geburtsdatum: '1970-01-01', brutto: brutto! / 12, rentenPlus: 0 }),
          vorsorgen: [neueGesetzliche({ id: 'g', rente: soll!, versicherungsjahre: 30 })],
        }),
        'aktuell',
        1,
        HEUTE,
      );
      expect(abweichung(e.posten[0]!.brutto, soll!)).toBeLessThan(0.01);
    },
  );
  it('mit Rentenanpassung: erklärt durch eine Anpassung mehr bei Finanzfluss', () => {
    const m = F.rentenrechner.mitAnpassung;
    const { K } = weltAufbauen(neuesIch({ rentenPlus: m.anpassung }), KEINE_WAHL);
    const unsere = punkte(m.punkte, m.brutto) * K.SV.rw[2037]; // 11 Anpassungen nach dem Wert von 2026
    expect(abweichung(unsere * (1 + m.anpassung / 100), m.rente)).toBeLessThan(0.01);
  });
});

describe('Rentenlücke', () => {
  it('gleiches Netto vor Kranken- und Pflegekasse, die Finanzfluss nicht abzieht', () => {
    const r = F.rentenluecke;
    const ich = neuesIch({
      geburtsdatum: '1958-01-01',
      brutto: 0,
      status: 'ohne',
      inflation: 0,
      rentenPlus: 0,
      wunsch: r.wunsch,
    });
    const e = rechne(
      planMit({
        ich,
        vorsorgen: [
          neueGesetzliche({ id: 'g', rente: r.gesetzlich, versicherungsjahre: 45, beginn: 69 }),
          neueEinnahme({ id: 'b', betrag: r.betrieblich, beginn: 69, waechst: 0 }),
        ],
      }),
      'aktuell',
      1,
      HEUTE,
    );
    const vorKasse = ((e.nettoImMonat + e.krankenkasse) / e.bruttoImMonat) * (r.gesetzlich + r.betrieblich);
    expect(abweichung(vorKasse, r.netto)).toBeLessThan(0.01);
    expect(e.krankenkasse).toBeGreaterThan(90);
  });
});
