import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/outfit/600.css';
import './app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { starteAnsicht } from './ansicht';

if (import.meta.env.PROD && 'serviceWorker' in navigator && !import.meta.env.VITE_PLATTFORM) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* ohne Offline-Vorrat geht es auch */
    });
  });
}

starteAnsicht(); // vor dem ersten Bild
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
