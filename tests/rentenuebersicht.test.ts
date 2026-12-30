import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planAus } from '../src/daten/angleichen';
import { neueBetriebliche, neuesAvd } from '../src/daten/modell';
import {
  betragAus,
  datumAus,
  leseRentenuebersicht,
  textAus,
  uebernehmeFunde,
  zeilenAus,
} from '../src/daten/rentenuebersicht';
import { rechne } from '../src/rechnung';
import { HEUTE, planMit } from './hilfen';

const roh = readFileSync(new URL('./rentenuebersicht-beispiel.csv', import.meta.url));
const bytes = new Uint8Array(roh).buffer;
const text = textAus(bytes);
const lies = (t = text) => leseRentenuebersicht(t, HEUTE, '1978-12-15');
const mit = (aenderung: Record<string, string>, zeile = 1) => {
  const z = zeilenAus(text);
  for (const [k, v] of Object.entries(aenderung)) z[zeile]![z[0]!.indexOf(k)] = v;
  return [z[0]!, z[zeile]!].map(x => x.join(';')).join('\r\n');
};

describe('Digitale Rentenübersicht, Aufbau der amtlichen Musterdatei, Namen erfunden', () => {
  const f = lies();
  const [kasse, zusage, gesetzlich] = f.posten;
  it('findet alle drei Ansprüche', () =>
    expect(f.posten.map(p => p.art)).toEqual(['betrieblich', 'betrieblich', 'gesetzlich']));
  it('gesetzliche Rente: der Betrag bei gleichen Beiträgen bis zur Rente, nicht die Hochrechnung', () =>
    expect(gesetzlich).toMatchObject({
      rente: 2882,
      beginn: 67,
      briefJahr: 2023,
      briefHalbjahr: 2,
      geschaetzt: ['versicherungsjahre'],
    }));
  it('Direktzusage ohne Beiträge: Kapitalwert mit Stichtag', () =>
    expect(zusage).toMatchObject({
      name: 'Beitragsorientierte Beispielzusage',
      eigen: 0,
      zuschuss: 0,
      beginn: 65,
      staende: [{ betrag: 2837.73, am: '2023-01-01' }],
    }));
  it('Pensionskasse nur mit Rente: Guthaben geschätzt und so gekennzeichnet', () => {
    expect(kasse!.staende[0]!.betrag).toBeCloseTo((20.91 / 27) * 1e4, 1);
    expect(kasse!.geschaetzt).toContain('stand');
  });
  it('weist auf alte Angaben hin', () => expect(f.hinweise.join()).toContain('von 2022'));
  it('ergibt einen Plan, der sich speichern und rechnen lässt', () => {
    const p = planMit({});
    uebernehmeFunde(p, lies().posten);
    expect(planAus(JSON.parse(JSON.stringify(p))).vorsorgen).toEqual(p.vorsorgen);
    expect(rechne(p, 'aktuell', 1, HEUTE).nettoImMonat).toBeGreaterThan(1000);
  });
});

describe('Digitale Rentenübersicht, andere Fälle', () => {
  it('Zahlen und Daten', () => {
    expect(betragAus('1.440,80')).toBe(1440.8);
    expect(betragAus('')).toBeNull();
    expect(betragAus('0,00')).toBe(0);
    expect(datumAus('01.02.2046')).toBe('2046-02-01');
    expect(datumAus('01-02-2046')).toBe('2046-02-01');
    expect(datumAus('31.02.2046')).toBeNull();
  });
  it('Anführungszeichen, Umbruch im Feld, einfache Zeilenenden', () =>
    expect(zeilenAus('a;"b;""c""\nd"\n1;2')).toEqual([
      ['a', 'b;"c"\nd'],
      ['1', '2'],
    ]));
  it('Jahresrente wird geteilt', () =>
    expect(
      lies(mit({ 'Intervall Rentenangabe': 'Jahresrente', 'Garantiert erreichbare Rente': '24.000,00' }, 3)).posten[0],
    ).toMatchObject({ rente: 2000 }));
  it('Riester, Altersvorsorgedepot und unbekannte Arten', () => {
    expect(
      lies(mit({ Produktart: 'Riester-Rentenversicherung', 'Stand Kapital': '12.500,00' })).posten[0],
    ).toMatchObject({ art: 'riester', staende: [{ betrag: 12500, am: '2023-01-01' }] });
    expect(lies(mit({ Produktart: 'Altersvorsorgedepot', 'Stand Kapital': '900,00' })).posten[0]).toMatchObject({
      art: 'avd',
    });
    expect(lies(mit({ Produktart: 'Private Rentenversicherung' })).posten[0]).toMatchObject({
      art: 'einnahme',
      betrag: 277,
      waechst: 0,
    });
  });
  it('fremde Dateien werden abgelehnt', () => {
    for (const t of ['', 'Name;Wert\n1;2', '{"a":1}', text.slice(0, 40)])
      expect(() => lies(t)).toThrow('rentenuebersicht.de');
  });
  it('Datei im Windows-Zeichensatz', () =>
    expect(textAus(Uint8Array.from([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72]).buffer)).toBe('Müller'));
  it('zweiter Import: neuer Stand statt doppelter Verträge', () => {
    const p = planMit({ vorsorgen: [neueBetriebliche({ id: 'b', name: 'Mein Vertrag' })] });
    uebernehmeFunde(p, lies().posten);
    expect(p.vorsorgen).toHaveLength(4);
    uebernehmeFunde(p, lies(text.replaceAll('01.01.2023', '01.01.2024').replace('2.837,73', '3.000,00')).posten);
    expect(p.vorsorgen).toHaveLength(4);
    expect(p.vorsorgen.find(v => v.name.startsWith('Beitrags'))!.staende.map(s => s.betrag)).toEqual([2837.73, 3000]);
  });
});

describe('Übernehmen in einen Plan, der schon etwas enthält', () => {
  it('das AVD gibt es nur einmal, auch unter anderem Namen, und es ersetzt ein nur simuliertes', () => {
    const p = planMit({
      vorsorgen: [neuesAvd({ id: 'a', name: 'Mein AVD', staende: [{ betrag: 100, am: '2026-01-01' }] })],
    });
    uebernehmeFunde(p, [neuesAvd({ name: 'Anbieter X', staende: [{ betrag: 900, am: '2026-11-30' }] })]);
    expect(p.vorsorgen).toHaveLength(1);
    expect(p.vorsorgen[0]).toMatchObject({ id: 'a', name: 'Mein AVD' });
    expect(p.vorsorgen[0]!.staende.at(-1)).toEqual({ betrag: 900, am: '2026-11-30' });
    const q = planMit({
      vorsorgen: [],
      simulationen: [{ id: 'A', ich: {}, vorsorgen: {}, dazu: [neuesAvd({ id: 's' })] }],
    });
    uebernehmeFunde(q, [neuesAvd({ name: 'Anbieter X' })]);
    expect(q.vorsorgen).toHaveLength(1);
    expect(q.simulationen[0]!.dazu).toEqual([]);
  });
  it('betriebliche Verträge unterscheiden sich am Namen', () => {
    const p = planMit({ vorsorgen: [neueBetriebliche({ id: 'b', name: 'Kasse A' })] });
    uebernehmeFunde(p, [neueBetriebliche({ name: 'Kasse A' }), neueBetriebliche({ name: 'Kasse B' })]);
    expect(p.vorsorgen.map(v => v.name)).toEqual(['Kasse A', 'Kasse B']);
  });
  it.each([
    ['30.06.2025', 1],
    ['01.07.2025', 2],
    ['31.10.2025', 2],
    ['31.12.2025', 2],
  ])('Rentenauskunft vom %s stammt aus dem %d. Halbjahr', (tag, halbjahr) =>
    expect(lies(mit({ 'Stichtag Wertangaben': tag }, 3)).posten[0]).toMatchObject({
      briefJahr: 2025,
      briefHalbjahr: halbjahr,
    }),
  );
});
