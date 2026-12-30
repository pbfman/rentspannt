// Kaputte, alte oder manipulierte Sicherungen dürfen die App nie lahmlegen.
import { describe, expect, it } from 'vitest';
import { migriere } from '../src/daten/migration';
import {
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  leereSimulation,
} from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { HEUTE } from './hilfen';

const lade = (t: object) => migriere({ version: 1, ich: {}, vorsorgen: [], ...t });
describe('Import', () => {
  it('ungültige Daten fallen auf Startwerte zurück', () => {
    expect(lade({ ich: { geburtsdatum: '9999-99-99' } }).ich.geburtsdatum).toBe(neuesIch().geburtsdatum);
    expect(lade({ ich: { geburtsdatum: '2001-02-30' } }).ich.geburtsdatum).toBe(neuesIch().geburtsdatum);
    expect(
      lade({
        vorsorgen: [
          {
            art: 'depot',
            staende: [
              { betrag: 5, am: 'gestern' },
              { betrag: 7, am: '2026-01-01' },
            ],
          },
        ],
      }).vorsorgen[0]!.staende,
    ).toEqual([{ betrag: 7, am: '2026-01-01' }]);
  });
  it('unbekannte Auswahlwerte fallen auf Startwerte zurück', () => {
    const p = lade({
      ich: { status: 'xx', kvAlter: 'yy', steuerklasse: 99 },
      vorsorgen: [{ art: 'avd', auszahlung: 'zz' }],
      entnahmen: [{ id: 1, art: 'quatsch', boerse: 'q' }],
    });
    expect(p.ich.status).toBe('angestellt');
    expect(p.ich.kvAlter).toBe('gesetzlich');
    expect(p.ich.steuerklasse).toBe(6);
    expect(p.vorsorgen[0]).toMatchObject({ auszahlung: 'plan' });
    expect(p.entnahmen[0]).toMatchObject({ art: 'aufbrauchen', boerse: 'normal' });
  });
  it('Kennungen sind eindeutig und in Pfaden benutzbar, Verweise bleiben erhalten', () => {
    const p = lade({
      vorsorgen: [
        { art: 'depot', id: 'a.b' },
        { art: 'depot', id: 'x' },
        { art: 'depot', id: 'x' },
      ],
      simulationen: [
        { id: 'A', ich: {}, vorsorgen: { 'a.b': { sparrate: 999 } }, dazu: [] },
        { id: 'A', ich: {}, vorsorgen: {}, dazu: [] },
      ],
    });
    const ids = p.vorsorgen.map(v => v.id);
    expect(new Set(ids).size).toBe(3);
    for (const i of ids) expect(i).toMatch(/^[\w-]+$/);
    expect(p.simulationen).toHaveLength(1);
    expect(p.simulationen[0]!.vorsorgen[ids[0]!]).toEqual({ sparrate: 999 });
  });
  it('höchstens eine gesetzliche Rente und ein AVD', () =>
    expect(
      lade({ vorsorgen: [{ art: 'gesetzlich' }, { art: 'gesetzlich' }, { art: 'avd' }, { art: 'avd' }] }).vorsorgen,
    ).toHaveLength(2));

  it('800 verfälschte Sicherungen: nie ein Absturz, immer eine endliche Zahl, immer schnell', () => {
    let s = 7;
    const z = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const gift = [
      null,
      -1,
      0,
      1e308,
      -1e308,
      NaN,
      Infinity,
      1e6,
      999,
      '',
      'x',
      '9999-99-99',
      '__proto__',
      true,
      [],
      {},
      [null],
      { ab: 1e9, jahre: 1e9, beitrag: -5 },
    ];
    const basis = () =>
      neuerPlan({
        vorsorgen: [
          neueGesetzliche({ id: 'g' }),
          neueBetriebliche({ id: 'b' }),
          neuesAvd({ id: 'a' }),
          neuesDepot({ id: 'd', staende: [{ betrag: 1000, am: '2026-01-01' }] }),
        ],
        simulationen: [{ ...leereSimulation('A'), ich: { inflation: 3 }, vorsorgen: { d: { sparrate: 5 } } }],
        entnahmen: [neueEntnahme(1)],
      });
    const verderbe = (o: unknown): void => {
      if (!o || typeof o !== 'object') return;
      const k = Object.keys(o);
      if (!k.length) return;
      const f = k[Math.floor(z() * k.length)]!;
      const r = o as Record<string, unknown>;
      if (r[f] && typeof r[f] === 'object' && z() < 0.8) verderbe(r[f]);
      else r[f] = structuredClone(gift[Math.floor(z() * gift.length)]);
    };
    for (let i = 0; i < 800; i++) {
      const roh = structuredClone(basis()) as unknown as Record<string, unknown>;
      for (let n = 0; n < 4; n++) verderbe(roh);
      const text = JSON.stringify(roh);
      let p;
      try {
        p = migriere(JSON.parse(JSON.stringify({ ...roh, version: 1 })));
      } catch (e) {
        if (/keine Sicherung/.test(String(e))) continue;
        throw new Error(`Import ${i}: ${String(e)} ${text}`);
      }
      const t = Date.now();
      for (const w of ['aktuell', p.simulationen[0]!.id] as const) {
        let e;
        try {
          e = rechne(p, w, 1, HEUTE);
        } catch (f) {
          throw new Error(`Rechnung ${i}: ${String(f)} ${text}`);
        }
        if (!Number.isFinite(e.nettoImMonat)) throw new Error(`keine Zahl ${i}: ${text}`);
      }
      if (Date.now() - t > 1500) throw new Error(`zu langsam ${i}: ${text}`);
    }
  });
});
