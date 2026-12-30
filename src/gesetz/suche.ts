// Neue Werte suchen: eine signierte Wertedatei von einer festen Adresse. Ohne hinterlegten Schlüssel ist die Suche aus.
// Die Signatur (Ed25519) liegt daneben als <Datei>.sig in Base64. Übernommen wird nie etwas von allein.
import { version } from '../../package.json';
import type { Wertedatei } from './format';
import { pruefeDatei } from './pruefen';

export interface Quelle {
  url: string;
  schluessel: string;
} // Adresse und öffentlicher Schlüssel (Base64, 32 Byte)

const bytes = (b64: string) => Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0));

export async function pruefeSignatur(inhalt: ArrayBuffer, signatur: string, schluessel: string): Promise<boolean> {
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey('raw', bytes(schluessel), { name: 'Ed25519' }, false, ['verify']);
  } catch {
    throw new Error('Dieser Browser kann die Signatur nicht prüfen. Neue Werte kommen dann mit einem App-Update.');
  }
  return crypto.subtle.verify({ name: 'Ed25519' }, key, bytes(signatur), inhalt);
}

// Neue Formeln stecken in der App, nicht in der Datei: Dann nennt sie eine höhere App-Version
export function brauchtUpdate(ab: string, app: string = version): boolean {
  const x = String(ab).split('.').map(Number);
  const y = app.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

export async function sucheWerte(quelle: Quelle, holen: typeof fetch = fetch): Promise<Wertedatei> {
  const [a, b] = await Promise.all([
    holen(quelle.url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }),
    holen(`${quelle.url}.sig`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }),
  ]);
  if (!a.ok || !b.ok) throw new Error('Die Wertedatei ist gerade nicht erreichbar.');
  const inhalt = await a.arrayBuffer();
  if (inhalt.byteLength > 500_000 || !(await pruefeSignatur(inhalt, await b.text(), quelle.schluessel)))
    throw new Error('Die Signatur stimmt nicht. Die Datei wird verworfen.');
  const datei = JSON.parse(new TextDecoder().decode(inhalt)) as Wertedatei;
  if (brauchtUpdate(datei.abAppVersion))
    throw new Error('Für die neuen Werte ist ein App-Update nötig. Bis dahin gelten die bisherigen.');
  const fehler = pruefeDatei(datei);
  if (fehler.length) throw new Error(`Die Datei ist unplausibel und wird verworfen: ${fehler[0]}`);
  return datei;
}
