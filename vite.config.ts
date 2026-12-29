import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { kernPlugin } from './vite-kern.ts';
import { ansichtPlugin, webPlugin } from './vite-web.ts';

export default defineConfig({
  base: './',
  plugins: [react(), kernPlugin(), ansichtPlugin(), webPlugin()],
  // Schriften nie als data:-URL einbetten, die Sicherheitsregel erlaubt nur eigene Dateien
  // Die Hilfe für alte Browser würde Dateien im Hintergrund nachladen, das sperrt die Sicherheitsregel
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es', plugins: () => [kernPlugin()] },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
});
