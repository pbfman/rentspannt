// Altersgrenzen gegen die Tabellen im Gesetz, abgelesen am 30.12.2026 auf gesetze-im-internet.de:
// § 235 Abs. 2 (Regelaltersrente), § 236a Abs. 2 (schwerbehinderte Menschen), § 236b Abs. 2 (45 Jahre) SGB VI
import { describe, expect, it } from 'vitest';
import { grenzen } from '../src/rechnung/rente';

// Geburtsjahr: Anhebung in Monaten gegenüber 65 (Regelaltersrente)
const ANHEBUNG: Record<number, number> = {
  1947: 1,
  1948: 2,
  1949: 3,
  1950: 4,
  1951: 5,
  1952: 6,
  1953: 7,
  1954: 8,
  1955: 9,
  1956: 10,
  1957: 11,
  1958: 12,
  1959: 14,
  1960: 16,
  1961: 18,
  1962: 20,
  1963: 22,
};
const monate = (alter: number) => Math.round(alter * 12);

describe('Altersgrenzen nach Geburtsjahr', () => {
  for (const [jahr, m] of Object.entries(ANHEBUNG))
    it(`${jahr}: Regelalter 65 Jahre und ${m} Monate`, () => {
      expect(monate(grenzen(Number(jahr)).regel)).toBe(65 * 12 + m);
    });
  it('vor 1947 mit 65, ab 1964 mit 67', () => {
    expect(grenzen(1946).regel).toBe(65);
    expect(grenzen(1964).regel).toBe(67);
    expect(grenzen(1990).regel).toBe(67);
  });
  // Ältere Jahrgänge haben ihre Regelaltersgrenze hinter sich, für sie spielen die früheren Wege keine Rolle mehr
  for (const jahr of [1958, 1959, 1960, 1961, 1962, 1963])
    it(`${jahr}: mit 45 Jahren und mit Schwerbehinderung`, () => {
      const g = grenzen(jahr);
      const m = ANHEBUNG[jahr]!;
      expect(monate(g.lang45)).toBe(63 * 12 + m);
      expect(monate(g.sbVoll)).toBe(63 * 12 + m);
      expect(monate(g.sb)).toBe(60 * 12 + m);
      expect(g.lang35).toBe(63);
    });
});
