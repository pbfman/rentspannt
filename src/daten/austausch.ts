// Export und Import als Datei, auf Wunsch mit eigenem Passwort (AES-256-GCM, Schlüssel aus PBKDF2).
import { migriere } from './migration';
import type { Plan } from './modell';

const RUNDEN = 600_000;
const b64 = (b: Uint8Array) => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
const aus64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function schluessel(passwort: string, salz: Uint8Array<ArrayBuffer>, runden: number) {
  const basis = await crypto.subtle.importKey('raw', new TextEncoder().encode(passwort), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden },
    basis,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function exportiere(plan: Plan, passwort = ''): Promise<string> {
  if (!passwort) return JSON.stringify({ app: 'rentspannt', plan }, null, 1);
  const salz = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const geheim = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await schluessel(passwort, salz, RUNDEN),
    new TextEncoder().encode(JSON.stringify(plan)),
  );
  return JSON.stringify({
    app: 'rentspannt',
    verschluesselt: { runden: RUNDEN, salz: b64(salz), iv: b64(iv), daten: b64(new Uint8Array(geheim)) },
  });
}

export const brauchtPasswort = (text: string) => {
  try {
    return !!JSON.parse(text)?.verschluesselt;
  } catch {
    return false;
  }
};

export async function importiere(text: string, passwort = ''): Promise<Plan> {
  let x: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    x = JSON.parse(text);
  } catch {
    throw new Error('Die Datei lässt sich nicht lesen.');
  }
  if (x?.app !== 'rentspannt') throw new Error('Das ist keine Sicherung von Rentspannt.');
  if (!x.verschluesselt) return migriere(x.plan);
  const v = x.verschluesselt;
  if (!(v.runden > 0 && v.runden <= 5_000_000)) throw new Error('Die Datei ist beschädigt.');
  let klar: ArrayBuffer;
  try {
    klar = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: aus64(v.iv) },
      await schluessel(passwort, aus64(v.salz), v.runden),
      aus64(v.daten),
    );
  } catch {
    throw new Error('Das Passwort stimmt nicht.');
  }
  return migriere(JSON.parse(new TextDecoder().decode(klar)));
}
