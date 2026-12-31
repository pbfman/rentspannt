// Helle oder dunkle Ansicht. Ohne eigene Wahl gilt das Gerät. Eine Einstellung dieses Geräts, nicht Teil des Plans.
import { ANDROID } from './umgebung';

export type Ansicht = 'auto' | 'light' | 'dark';
const NAME = 'rentspannt-ansicht';
const geraet = matchMedia('(prefers-color-scheme: dark)');

export const ansicht = (): Ansicht => {
  try {
    const x = localStorage.getItem(NAME);
    return x === 'light' || x === 'dark' ? x : 'auto';
  } catch {
    return 'auto';
  }
};

function zeige(a: Ansicht) {
  if (a === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = a;
  const dunkel = a === 'auto' ? geraet.matches : a === 'dark';
  // Farbe der Browserleiste wie --himmel in app.css
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dunkel ? '#112f48' : '#7cc6ee');
  if (ANDROID) void import('./geraet').then(g => g.statusleiste(a, dunkel)).catch(() => undefined);
}

export function waehleAnsicht(a: Ansicht) {
  try {
    if (a === 'auto') localStorage.removeItem(NAME);
    else localStorage.setItem(NAME, a);
  } catch {
    /* gilt dann bis zum Schließen */
  }
  zeige(a);
}

export function starteAnsicht() {
  zeige(ansicht());
  geraet.addEventListener('change', () => {
    if (!document.documentElement.dataset.theme) zeige('auto');
  });
  // Andere offene Fenster ziehen mit
  window.addEventListener('storage', e => {
    if (e.key === NAME) zeige(ansicht());
  });
}
