import { describe, expect, it } from 'vitest';
import { Sperrlogik } from '../src/oberflaeche/sperrlogik';

const neu = (minuten = '0') => {
  const u = { t: 1000 };
  const s = new Sperrlogik(
    () => minuten,
    () => undefined,
    () => u.t,
  );
  return { s, u };
};
describe('App-Sperre', () => {
  it('ist beim Start zu, mit „aus“ offen', () => {
    expect(neu('5').s.zu).toBe(true);
    expect(neu('aus').s.zu).toBe(false);
  });
  it('öffnet nur nach erfolgreicher Prüfung', async () => {
    const { s } = neu();
    await s.oeffne(async () => false, 0);
    expect(s.zu).toBe(true);
    await s.oeffne(async () => true, 0);
    expect(s.zu).toBe(false);
  });
  it('ein Fehler der Abfrage sperrt nicht für immer aus', async () => {
    const { s } = neu();
    await s.oeffne(async () => {
      throw new Error('Sensor weg');
    }, 0);
    expect(s.zu).toBe(true);
    await s.oeffne(async () => true, 0);
    expect(s.zu).toBe(false);
  });
  it('die PIN-Eingabe selbst sperrt nicht gleich wieder', async () => {
    const { s } = neu('0');
    await s.oeffne(async () => {
      s.wechsel(false);
      return true;
    }, 5);
    s.wechsel(true);
    expect(s.zu).toBe(false);
  });
  it('sperrt erst nach der eingestellten Zeit', async () => {
    const { s, u } = neu('5');
    await s.oeffne(async () => true, 0);
    s.wechsel(false);
    u.t += 4 * 60_000;
    s.wechsel(true);
    expect(s.zu).toBe(false);
    s.wechsel(false);
    u.t += 5 * 60_000;
    s.wechsel(true);
    expect(s.zu).toBe(true);
  });
});
