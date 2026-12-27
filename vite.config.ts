import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { kernPlugin } from './vite-kern.ts';

export default defineConfig({
  base: './',
  plugins: [react(), kernPlugin()],
  worker: { format: 'es', plugins: () => [kernPlugin()] },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
});
