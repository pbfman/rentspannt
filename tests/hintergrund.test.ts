// Warteschlange der langen Rechnungen: Überholtes wird nicht mehr gerechnet, sonst wartet man auf langsamen Handys auf alte Stände
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { beispielPlan } from '../src/daten/beispiel';
import { neueEntnahme } from '../src/daten/modell';

const HEUTE = '2026-12-29';
class Attrappe {
  static alle: Attrappe[] = [];
  post: { id: number; anfrage: { was: string; entnahme: number } }[] = [];
  beendet = false;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    Attrappe.alle.push(this);
  }
  postMessage(m: never) {
    this.post.push(m);
  }
  terminate() {
    this.beendet = true;
  }
  fertig(wert: unknown) {
    this.onmessage!({ data: { id: this.post.at(-1)!.id, wert } });
  }
}
const plan = () => {
  const p = beispielPlan(HEUTE);
  p.entnahmen = [1, 2, 3, 4].map(i => neueEntnahme(i, { bis: 90 + i }));
  return p;
};
const gefragt = () => Attrappe.alle.flatMap(w => w.post.map(x => x.anfrage.entnahme));
let h: typeof import('../src/rechnung/hintergrund');

beforeEach(async () => {
  Attrappe.alle = [];
  vi.stubGlobal('Worker', Attrappe);
  vi.resetModules();
  h = await import('../src/rechnung/hintergrund');
});

describe('Rechnen im Hintergrund', () => {
  it('rechnet eins nach dem anderen und lässt aus, was niemand mehr sehen will', async () => {
    const p = plan();
    const b = new AbortController();
    const c = new AbortController();
    const erste = h.verlaeufe(p, 'aktuell', 1, HEUTE);
    void h.verlaeufe(p, 'aktuell', 2, HEUTE, b.signal);
    void h.verlaeufe(p, 'aktuell', 3, HEUTE, c.signal);
    const letzte = h.verlaeufe(p, 'aktuell', 4, HEUTE);
    expect(gefragt()).toEqual([1]);
    b.abort();
    c.abort();
    Attrappe.alle[0]!.fertig('eins');
    await expect(erste).resolves.toBe('eins');
    expect(gefragt()).toEqual([1, 4]);
    Attrappe.alle[0]!.fertig('vier');
    await expect(letzte).resolves.toBe('vier');
    // Wird es doch wieder gebraucht, rechnet es neu
    void h.verlaeufe(p, 'aktuell', 2, HEUTE);
    expect(gefragt()).toEqual([1, 4, 2]);
  });
  it('was noch jemand sehen will oder schon läuft, bleibt', async () => {
    const p = plan();
    const a = new AbortController();
    const b = new AbortController();
    const laeuft = h.verlaeufe(p, 'aktuell', 1, HEUTE, a.signal);
    void h.verlaeufe(p, 'aktuell', 2, HEUTE, b.signal);
    const zweite = h.verlaeufe(p, 'aktuell', 2, HEUTE);
    a.abort();
    b.abort();
    Attrappe.alle[0]!.fertig('eins');
    await expect(laeuft).resolves.toBe('eins');
    expect(gefragt()).toEqual([1, 2]);
    Attrappe.alle[0]!.fertig('zwei');
    await expect(zweite).resolves.toBe('zwei');
  });
  it('ein geändertes Szenario lässt die Verläufe der anderen gelten', async () => {
    const p = plan();
    const q = structuredClone(p);
    q.entnahmen[1]!.bis = 80;
    const e = h.verlaeufe(p, 'aktuell', 1, HEUTE);
    Attrappe.alle[0]!.fertig('eins');
    await e;
    await expect(h.verlaeufe(q, 'aktuell', 1, HEUTE)).resolves.toBe('eins');
    expect(gefragt()).toEqual([1]);
    void h.verlaeufe(q, 'aktuell', 2, HEUTE);
    expect(gefragt()).toEqual([1, 2]);
  });
  it('jede Simulation und jede Frage hat ihr eigenes Ergebnis', async () => {
    const p = plan();
    p.simulationen = [
      { id: 'A', ich: {}, vorsorgen: { d: { sparrate: 500 } }, dazu: [] },
      { id: 'B', ich: {}, vorsorgen: { d: { sparrate: 900 } }, dazu: [] },
    ];
    const fragen = [
      () => h.verlaeufe(p, 'aktuell', 1, HEUTE),
      () => h.verlaeufe(p, 'A', 1, HEUTE),
      () => h.verlaeufe(p, 'B', 1, HEUTE),
      () => h.vorschlaegeImHintergrund(p, 1, HEUTE),
      () => h.besteImHintergrund(p, 1, HEUTE),
      () => h.lohntImHintergrund(p, 'b', 1, HEUTE),
      () => h.lohntImHintergrund(p, 'x', 1, HEUTE),
    ];
    for (const [i, f] of fragen.entries()) {
      const antwort = f();
      Attrappe.alle[0]!.fertig(i);
      await expect(antwort).resolves.toBe(i);
    }
    // Beim zweiten Mal kommt alles aus dem Speicher
    for (const [i, f] of fragen.entries()) await expect(f()).resolves.toBe(i);
    expect(gefragt()).toHaveLength(fragen.length);
  });
  it('fällt der Arbeiter aus, scheitert nur die laufende Rechnung', async () => {
    const p = plan();
    const eins = h.verlaeufe(p, 'aktuell', 1, HEUTE);
    const zwei = h.verlaeufe(p, 'aktuell', 2, HEUTE);
    Attrappe.alle[0]!.onerror!();
    await expect(eins).rejects.toThrow('ausgefallen');
    expect(Attrappe.alle[0]!.beendet).toBe(true);
    expect(Attrappe.alle).toHaveLength(2);
    Attrappe.alle[1]!.fertig('zwei');
    await expect(zwei).resolves.toBe('zwei');
    void h.verlaeufe(p, 'aktuell', 1, HEUTE);
    expect(gefragt()).toEqual([1, 2, 1]);
  });
});
