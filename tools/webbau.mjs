// Baut die Webversion für das Webhosting nach dist/: mit Links zu Impressum und Datenschutz und, wenn der Signierschlüssel
// da ist (WERTE_SIGNIER_SCHLUESSEL), mit signierter Wertedatei und Suche nach neuen Werten.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { oeffentlich, signiere } from './signieren.mjs';

const web = JSON.parse(readFileSync('web.json', 'utf8'));
const geheim = process.env.WERTE_SIGNIER_SCHLUESSEL?.trim();
if (geheim && oeffentlich(geheim) !== web.schluessel)
  throw new Error('Der Signierschlüssel passt nicht zum Schlüssel in web.json.');
const env = {
  ...process.env,
  VITE_WEBSITE: web.website,
  ...(geheim ? { VITE_WERTE_URL: web.werte, VITE_WERTE_SCHLUESSEL: web.schluessel } : {}),
};
execFileSync('npm', ['run', 'build'], { stdio: 'inherit', env });
copyFileSync('tools/web/htaccess', 'dist/.htaccess');
if (geheim) {
  const inhalt = readFileSync('werte/2027-01.json');
  mkdirSync('dist/werte', { recursive: true });
  writeFileSync('dist/werte/werte.json', inhalt);
  writeFileSync('dist/werte/werte.json.sig', signiere(inhalt, geheim));
}
console.log(
  geheim
    ? 'Webversion mit signierten Werten gebaut.'
    : 'Webversion gebaut, ohne Suche nach neuen Werten (Signierschlüssel fehlt).',
);
