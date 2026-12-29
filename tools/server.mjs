// Kleiner Dateiserver für Tests und Bildschirmfotos: node tools/server.mjs dist 4174
// dateien: zusätzliche Inhalte je Pfad, die sich im Lauf ändern lassen
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYP = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
};

export const liefere = (ordner, port, dateien = {}) =>
  createServer((frage, antwort) => {
    const pfad = normalize(new URL(frage.url, 'http://localhost').pathname);
    try {
      const inhalt = dateien[pfad] ?? readFileSync(join(ordner, pfad.endsWith('/') ? `${pfad}index.html` : pfad));
      antwort.setHeader('Content-Type', TYP[extname(pfad)] ?? 'text/html').end(inhalt);
    } catch {
      antwort.writeHead(404).end();
    }
  }).listen(port, '127.0.0.1');

if (process.argv[1]?.endsWith('server.mjs')) liefere(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 4174));
