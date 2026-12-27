// Neue Werte suchen: eine signierte Wertedatei von einer festen Adresse. Ohne hinterlegten Schlüssel ist die Suche aus.
// Die Signatur (Ed25519) liegt daneben als <Datei>.sig in Base64. Übernommen wird nie etwas von allein.
import type { Wertedatei } from './format';
import { pruefeDatei } from './pruefen';

export interface Quelle { url: string; schluessel: string }   // Adresse und öffentlicher Schlüssel (Base64, 32 Byte)

const bytes = (b64: string) => Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0));

export async function pruefeSignatur(inhalt: ArrayBuffer, signatur: string, schluessel: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', bytes(schluessel), { name: 'Ed25519' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'Ed25519' }, key, bytes(signatur), inhalt);
}

export async function sucheWerte(quelle: Quelle, holen: typeof fetch = fetch): Promise<Wertedatei> {
  const [a, b] = await Promise.all([holen(quelle.url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }), holen(`${quelle.url}.sig`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })]);
  if (!a.ok || !b.ok) throw new Error('Die Wertedatei ist gerade nicht erreichbar.');
  const inhalt = await a.arrayBuffer();
  if (inhalt.byteLength > 500_000 || !(await pruefeSignatur(inhalt, await b.text(), quelle.schluessel))) throw new Error('Die Signatur stimmt nicht. Die Datei wird verworfen.');
  const datei = JSON.parse(new TextDecoder().decode(inhalt)) as Wertedatei;
  const fehler = pruefeDatei(datei);
  if (fehler.length) throw new Error(`Die Datei ist unplausibel und wird verworfen: ${fehler[0]}`);
  return datei;
}
