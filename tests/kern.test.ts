import { describe, expect, it } from 'vitest';
import { neuerKern } from '../src/rechnung/kern';

describe('Original eingebunden', () => {
  it('lädt die Bausteine', () => {
    const K = neuerKern();
    expect(typeof K.lawYear).toBe('function');
    expect(K.zulageGrund(1800, K.AVD)).toBe(540);
  });
  it('liefert je Aufruf eigene Gesetzestabellen', () => {
    const a = neuerKern();
    const b = neuerKern();
    a.SV.bbgRV[2026] = 1;
    expect(b.SV.bbgRV[2026]).toBe(101400);
  });
});
