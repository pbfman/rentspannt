// Probelauf: Eine geänderte Zahl wird gefunden, bei Widerspruch hält die Suche an.
import { describe, expect, it } from 'vitest';
import { pruefeDatei, sucheWerte } from '../src/gesetz';
import datei from '../werte/2027-01.json';
import { exitCode, frageKi, seite, suche, trageEin } from '../tools/wertesuche.mjs';
import { QUELLEN } from '../tools/quellen.mjs';
import { neuesPaar, signiere } from '../tools/signieren.mjs';

const quellen = QUELLEN.filter(q => q.id === 'alv.beitragssatz');
const holen = (satz: string) => (async () => new Response(`<p>Der Beitragssatz betr&#228;gt ${satz} Prozent.</p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } })) as unknown as typeof fetch;
const ki = (wert: number, zitat: string) => async () => ({ gefunden: true, wert, zitat, erklaerung: 'Beitrag.' });
const lauf = (satz: string, k: ReturnType<typeof ki> | null) => suche({ werte: datei.werte, jahr: 2027, holen: holen(satz), ki: k as never, quellen });

describe('Wertesuche', () => {
  it('ohne Änderung ist nichts zu tun', async () => { const t = await lauf('2,6', null); expect(t).toEqual([]); expect(exitCode(t)).toBe(0); });
  it('findet eine geänderte Zahl, wenn beide dasselbe lesen', async () => {
    const t = await lauf('2,8', ki(0.028, 'Der Beitragssatz beträgt 2,8 Prozent.'));
    expect(t[0]).toMatchObject({ alt: 0.026, neu: 0.028, ergebnis: 'bestaetigt' }); expect(exitCode(t)).toBe(10);
  });
  it.each([
    ['andere Zahl', ki(0.03, 'Der Beitragssatz beträgt 2,8 Prozent.')],
    ['erfundenes Zitat', ki(0.028, 'Der Satz steigt auf 2,8 Prozent.')],
  ])('hält bei Widerspruch an: %s', async (_, k) => { const t = await lauf('2,8', k); expect(t[0]!.ergebnis).toBe('widerspruch'); expect(exitCode(t)).toBe(20); });
  it('hält bei einem unplausiblen Sprung an', async () => expect((await lauf('26', ki(0.26, 'Der Beitragssatz beträgt 26 Prozent.')))[0]!.ergebnis).toBe('widerspruch'));
  it('veröffentlicht ohne KI nichts von selbst', async () => expect(exitCode(await lauf('2,8', null))).toBe(20));
  it('versucht es bei kurzen Ausfällen erneut und gibt danach auf', async () => {
    let n = 0;
    const wackelig = (async () => { if (++n < 3) throw new TypeError('fetch failed'); return new Response('<p>da</p>'); }) as unknown as typeof fetch;
    expect(await seite('https://example.org/', wackelig, 1)).toBe('da'); expect(n).toBe(3);
    await expect(seite('https://example.org/', (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch, 1)).rejects.toThrow('fetch failed');
  });
  it('wartet bei einem ausgefallenen Server nicht für jede Seite neu', async () => {
    let n = 0;
    const weg = (async () => { n++; throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
    const t = await suche({ werte: datei.werte, jahr: 2027, holen: weg, pause: 1 });
    expect(n).toBe(4); expect(t.length).toBeGreaterThan(5); expect(exitCode(t)).toBe(20);
  });
  it('meldet eine geänderte Seite statt still zu bleiben', async () => {
    const t = await suche({ werte: datei.werte, jahr: 2027, holen: (async () => new Response('<p>Ganz anderer Text</p>')) as unknown as typeof fetch, quellen });
    expect(t[0]!.ergebnis).toBe('quelle-fehlt');
  });
  it('fragt die KI mit strukturierter Ausgabe und verwirft abgebrochene Antworten', async () => {
    let anfrage: Record<string, unknown> = {};
    const client = (stop: string) => ({ messages: { create: async (a: Record<string, unknown>) => { anfrage = a; return { stop_reason: stop, content: [{ type: 'text', text: '{"gefunden":true,"wert":1,"zitat":"x","erklaerung":"y"}' }] }; } } });
    expect(await frageKi(client('end_turn') as never, 'Wert', 2027, 'Text')).toMatchObject({ wert: 1 });
    expect(anfrage.model).toBe('claude-haiku-5-5');
    expect(await frageKi(client('refusal') as never, 'Wert', 2027, 'Text')).toBeNull();
  });
});

describe('Signierte Wertedatei', () => {
  const inhalt = Buffer.from(JSON.stringify(datei)), paar = neuesPaar(), sig = signiere(inhalt, paar.privat);
  const server = (bytes: Buffer) => (async (u: string) => new Response(u.endsWith('.sig') ? sig : new Uint8Array(bytes))) as unknown as typeof fetch;
  const quelle = { url: 'https://werte.example/werte.json', schluessel: paar.oeffentlich };
  it('wird mit gültiger Signatur angenommen', async () => expect((await sucheWerte(quelle, server(inhalt))).paket).toBe(datei.paket));
  it('wird verworfen, wenn jemand sie verändert hat', async () => await expect(sucheWerte(quelle, server(Buffer.from(inhalt.toString().replace('101400', '101401'))))).rejects.toThrow('Signatur'));
  it('wird verworfen bei fremdem Schlüssel', async () => await expect(sucheWerte({ ...quelle, schluessel: neuesPaar().oeffentlich }, server(inhalt))).rejects.toThrow('Signatur'));
});

describe('Bestätigte Werte eintragen', () => {
  const treffer = (ergebnis: string, wert = 44) => ({ id: 'rentenwert', jahr: 2027, url: 'https://www.gesetze-im-internet.de/rwbestv_2027/__1.html', alt: 42.52, neu: wert, zitat: 'ab dem 1. Juli 2027 44,00 Euro', ergebnis, erklaerung: 'Ein Punkt bringt mehr.', grund: '' });
  it('nur Bestätigtes, mit Quelle und Zitat, und die Datei bleibt gültig', () => {
    const d = structuredClone(datei) as typeof datei; expect(trageEin(d, [treffer('widerspruch')], '2027-07-05')).toBe(0); expect(d).toEqual(datei);
    expect(trageEin(d, [treffer('bestaetigt')], '2027-07-05')).toBe(1); expect(d.stand).toBe('2027-07-05'); expect(d.werte.at(-1)).toMatchObject({ id: 'rentenwert', jahr: 2027, wert: 44, status: 'geltend', erklaerungVon: 'ki' }); expect(pruefeDatei(d)).toEqual([]);
  });
  it('ein geänderter Wert ersetzt den alten, statt doppelt zu stehen', () => { const d = structuredClone(datei) as typeof datei; trageEin(d, [{ ...treffer('bestaetigt', 43), jahr: 2026 }], '2027-07-05'); expect(d.werte).toHaveLength(datei.werte.length); expect(pruefeDatei(d)).toEqual([]); });
});
