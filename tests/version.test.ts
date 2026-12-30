import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { version } from '../package.json';
import lock from '../package-lock.json';
import { naechsteVersion, schreibe } from '../tools/version.mjs';

describe('Version weiterzählen', () => {
  it('ohne Marke steigt die letzte Stelle, auch über 9 hinaus', () => {
    expect(naechsteVersion('1.0.0', 'Fehler behoben')).toBe('1.0.1');
    expect(naechsteVersion('1.4.9', '')).toBe('1.4.10');
  });
  it('[minor] und [major] setzen die Stellen dahinter auf null, das Größere gewinnt', () => {
    expect(naechsteVersion('1.4.9', 'Neue Seite [minor]\n\nText')).toBe('1.5.0');
    expect(naechsteVersion('1.4.9', 'Klein\n\nUmbau [major]\n\nNeu [minor]')).toBe('2.0.0');
  });
  it('Unlesbares wird abgelehnt', () => {
    for (const v of ['1.0', '1.0.x', '', '1.0.0-beta'])
      expect(() => naechsteVersion(v, '')).toThrow('Unlesbare Version');
  });
  it('schreibt nur die eigene Version, nicht die der Bausteine', () => {
    const datei = join(mkdtempSync(join(tmpdir(), 'rentspannt-version-')), 'package-lock.json');
    writeFileSync(
      datei,
      JSON.stringify({
        name: 'x',
        version: '1.0.0',
        packages: { '': { version: '1.0.0' }, 'node_modules/a': { version: '1.0.0' } },
      }),
    );
    schreibe(datei, '1.0.1');
    expect(JSON.parse(readFileSync(datei, 'utf8'))).toEqual({
      name: 'x',
      version: '1.0.1',
      packages: { '': { version: '1.0.1' }, 'node_modules/a': { version: '1.0.0' } },
    });
  });
  it('package.json und package-lock.json nennen dieselbe Version', () => {
    expect(lock.version).toBe(version);
    expect(lock.packages[''].version).toBe(version);
  });
});
