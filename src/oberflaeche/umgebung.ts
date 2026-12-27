// Einstellungen, die erst beim Bauen feststehen. Ohne Angaben ruft die App nichts im Netz auf.
import type { Quelle } from '../gesetz';

const env = import.meta.env;
export const WERTE_QUELLE: Quelle | null = env.VITE_WERTE_URL && env.VITE_WERTE_SCHLUESSEL ? { url: env.VITE_WERTE_URL, schluessel: env.VITE_WERTE_SCHLUESSEL } : null;
export const WEBSITE: string = env.VITE_WEBSITE ?? '';          // Projektseite mit Impressum und Datenschutz
export const ANDROID = env.VITE_PLATTFORM === 'android';        // Plus kostet nur in der App aus dem Store
