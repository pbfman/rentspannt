// Baut die Oberfläche für die Android-App aus dem Play Store: wie build:android, dazu Links zu Impressum und Datenschutz und die Suche nach neuen Werten.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const web = JSON.parse(readFileSync('web.json', 'utf8'));
execFileSync('npm', ['run', 'build:android'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_WEBSITE: web.website, VITE_WERTE_URL: web.werte, VITE_WERTE_SCHLUESSEL: web.schluessel },
});
