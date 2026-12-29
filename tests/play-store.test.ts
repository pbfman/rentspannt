// Grenzen und Regeln der Play Console für Texte und Bilder
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = (n: string) => readFileSync(`play-store/${n}.txt`, 'utf8').trim();
const png = (n: string) => {
  const b = readFileSync(`play-store/${n}`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: b[25] === 6, kb: b.length / 1024 };
};

describe('Play Store', () => {
  it('Texte sind kurz genug', () => {
    expect(text('titel').length).toBeLessThanOrEqual(30);
    expect(text('kurz').length).toBeLessThanOrEqual(80);
    expect(text('beschreibung').length).toBeLessThanOrEqual(4000);
  });
  it('Titel und Kurztext werben nicht mit Preis oder Superlativen, kein Produkt wird empfohlen', () => {
    expect(`${text('titel')} ${text('kurz')}`).not.toMatch(/kostenlos|gratis|€|rabatt|beste|nr\. ?1|neu\b/i);
    expect(text('beschreibung')).toMatch(/keine Finanz-, Steuer- oder Rechtsberatung/);
    expect(text('beschreibung')).not.toMatch(/Betriebsrente|\bPlus\b/);
  });
  it('Bilder haben die verlangten Maße', () => {
    expect(png('symbol.png')).toMatchObject({ w: 512, h: 512, alpha: true });
    expect(png('symbol.png').kb).toBeLessThan(1024);
    expect(png('titelgrafik.png')).toMatchObject({ w: 1024, h: 500, alpha: false });
    const fotos = readdirSync('play-store').filter(f => f.startsWith('bild-'));
    expect(fotos.length).toBeGreaterThanOrEqual(2);
    expect(fotos.length).toBeLessThanOrEqual(8);
    for (const f of fotos) {
      const x = png(f);
      expect(x.h / x.w).toBeLessThanOrEqual(2.3);
      expect(Math.min(x.w, x.h)).toBeGreaterThanOrEqual(320);
      expect(Math.max(x.w, x.h)).toBeLessThanOrEqual(3840);
      expect(x.kb).toBeLessThan(8192);
    }
  });
});
