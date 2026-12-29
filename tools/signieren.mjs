// Wertedatei signieren (Ed25519).
//   node tools/signieren.mjs schluessel                 erzeugt ein Schlüsselpaar und gibt es aus
//   WERTE_SIGNIER_SCHLUESSEL=… node tools/signieren.mjs werte/2027-01.json   schreibt werte/2027-01.json.sig
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

export const signiere = (inhalt, privatB64) =>
  sign(
    null,
    inhalt,
    createPrivateKey({ key: Buffer.from(privatB64, 'base64'), format: 'der', type: 'pkcs8' }),
  ).toString('base64');
export const oeffentlich = privatB64 =>
  createPublicKey(createPrivateKey({ key: Buffer.from(privatB64, 'base64'), format: 'der', type: 'pkcs8' }))
    .export({ format: 'der', type: 'spki' })
    .subarray(-32)
    .toString('base64');
export const neuesPaar = () => {
  const privat = generateKeyPairSync('ed25519').privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
  return { privat, oeffentlich: oeffentlich(privat) };
};

if (process.argv[1]?.endsWith('signieren.mjs')) {
  const arg = process.argv[2];
  if (arg === 'schluessel') {
    const p = neuesPaar();
    console.log(
      `Geheim (als GitHub-Geheimnis WERTE_SIGNIER_SCHLUESSEL, nie ins Repo):\n${p.privat}\n\nÖffentlich (als Variable WERTE_SCHLUESSEL):\n${p.oeffentlich}`,
    );
  } else if (arg && process.env.WERTE_SIGNIER_SCHLUESSEL) {
    writeFileSync(`${arg}.sig`, signiere(readFileSync(arg), process.env.WERTE_SIGNIER_SCHLUESSEL));
    console.log(`${arg}.sig geschrieben`);
  } else {
    console.error('Aufruf: signieren.mjs schluessel | <datei> (mit WERTE_SIGNIER_SCHLUESSEL)');
    process.exitCode = 1;
  }
}
