// Zählt die Version nach jeder Änderung an der App weiter, für Webversion und Android gemeinsam. Läuft in der Aktion „Version“.
// Entscheidend sind Marken in den Commit-Nachrichten seit der letzten Version: [major] erhöht die erste Stelle, [minor] die zweite,
// ohne Marke steigt die letzte. Die Baunummer für den Play Store zählt GitHub getrennt.
//   node tools/version.mjs    schreibt package.json und package-lock.json und gibt die neue Version aus
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function naechsteVersion(version, nachrichten) {
  const teile = version.split('.').map(Number);
  if (teile.length !== 3 || teile.some(x => !Number.isInteger(x) || x < 0))
    throw new Error(`Unlesbare Version: ${version}`);
  const [haupt, neben, klein] = teile;
  if (nachrichten.includes('[major]')) return `${haupt + 1}.0.0`;
  if (nachrichten.includes('[minor]')) return `${haupt}.${neben + 1}.0`;
  return `${haupt}.${neben}.${klein + 1}`;
}

// Ersetzt nur die eigene Version, nicht die der Bausteine
export function schreibe(datei, neu) {
  const inhalt = JSON.parse(readFileSync(datei, 'utf8'));
  inhalt.version = neu;
  if (inhalt.packages?.['']) inhalt.packages[''].version = neu;
  writeFileSync(datei, `${JSON.stringify(inhalt, null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const marke = `v${version}`;
  const seit = git('tag', '--list', marke) ? [`${marke}..HEAD`] : ['-1'];
  const neu = naechsteVersion(version, git('log', '--format=%B', ...seit));
  schreibe('package.json', neu);
  schreibe('package-lock.json', neu);
  console.log(neu);
}
