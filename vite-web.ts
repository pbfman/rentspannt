// Für die gebaute Webseite: strenge Content-Security-Policy und ein Service Worker, damit sie ohne Netz läuft.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// Setzt die gewählte Ansicht vor dem ersten Bild, sonst blitzt beim Öffnen kurz die Farbe des Geräts auf.
// Eine eigene kleine Datei, weil die Sicherheitsregeln keine Skripte direkt in der Seite erlauben. Name wie in src/oberflaeche/ansicht.ts.
export function ansichtPlugin(): Plugin {
  const quelle = `try{const a=localStorage.getItem('rentspannt-ansicht');if(a==='light'||a==='dark')document.documentElement.dataset.theme=a}catch{}\n`;
  const datei = `assets/ansicht-${createHash('sha256').update(quelle).digest('hex').slice(0, 8)}.js`;
  return {
    name: 'rentspannt-ansicht',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'asset', fileName: datei, source: quelle });
    },
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: `./${datei}` }, injectTo: 'head' }],
  };
}

export function webPlugin(werteUrl = process.env.VITE_WERTE_URL): Plugin {
  // Im Hintergrund ist nur die Datei mit den Gesetzeswerten erlaubt, sonst keine Verbindung, auch nicht zum eigenen Server
  const quellen = werteUrl ? `${werteUrl} ${werteUrl}.sig` : "'none'";
  const csp = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src ${quellen}; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`;
  return {
    name: 'rentspannt-web',
    apply: (_, umgebung) => umgebung.command === 'build' && process.env.VITE_PLATTFORM !== 'android',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
    ],
    generateBundle(_, bundle) {
      const dateien = [
        './',
        './index.html',
        './icon.svg',
        './manifest.webmanifest',
        ...Object.keys(bundle)
          .filter(f => f !== 'index.html')
          .map(f => `./${f}`),
      ];
      const version = createHash('sha256')
        .update(dateien.join())
        .update(readFileSync('public/icon.svg'))
        .update(readFileSync('public/manifest.webmanifest'))
        .digest('hex')
        .slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Erzeugt beim Bauen. Hält nur die eigenen Dateien der App vor, dazu die der vorigen Version für noch offene Fenster.
const NAME = 'rentspannt-${version}', DATEIEN = ${JSON.stringify(dateien)};
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).slice(0, -1).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.open(NAME).then(c => c.match('./index.html', { ignoreVary: true })))); return; }
  const wie = { ignoreSearch: true, ignoreVary: true };
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, wie)).then(r => r || caches.match(e.request, wie)).then(r => r || fetch(e.request)));
});
`,
      });
    },
  };
}
