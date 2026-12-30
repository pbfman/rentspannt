// Speicher im Browser: IndexedDB. Ist sie gesperrt (privates Fenster), bleibt alles nur bis zum Schließen erhalten.
import { migriere } from './migration';
import type { Plan } from './modell';

const DB = 'rentspannt';
const LADEN = 'plan';
const KEY = 'aktuell';

export interface Ablage {
  lies(): Promise<unknown>;
  schreib(wert: unknown): Promise<void>;
  loesche(): Promise<void>;
}

function indexedDbAblage(): Ablage {
  const offen = () =>
    new Promise<IDBDatabase>((ok, nein) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore(LADEN);
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nein(r.error);
    });
  const tu = async <T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
    const db = await offen();
    try {
      return await new Promise<T>((ok, nein) => {
        const t = db.transaction(LADEN, modus);
        const r = f(t.objectStore(LADEN));
        t.oncomplete = () => ok(r.result);
        t.onerror = t.onabort = () => nein(t.error);
      });
    } finally {
      db.close();
    }
  };
  return {
    lies: () => tu('readonly', s => s.get(KEY)),
    schreib: async w => {
      await tu('readwrite', s => s.put(w, KEY));
    },
    loesche: async () => {
      await tu('readwrite', s => s.delete(KEY));
    },
  };
}

export const fluechtigeAblage = (): Ablage => {
  let w: unknown;
  return {
    lies: async () => w,
    schreib: async x => {
      w = structuredClone(x);
    },
    loesche: async () => {
      w = undefined;
    },
  };
};

// Auf Android liegt der Plan in der verschlüsselten Datenbank. Die Webversion lädt diesen Teil gar nicht erst.
const android = (): Ablage => {
  const a = () => import('./android').then(m => m.androidAblage);
  return {
    lies: async () => (await a()).lies(),
    schreib: async w => (await a()).schreib(w),
    loesche: async () => (await a()).loesche(),
  };
};
export const ablage: Ablage =
  import.meta.env?.VITE_PLATTFORM === 'android'
    ? android()
    : typeof indexedDB === 'undefined'
      ? fluechtigeAblage()
      : indexedDbAblage();

export async function ladePlan(a: Ablage = ablage): Promise<Plan | null> {
  const roh = await a.lies();
  return roh ? migriere(roh) : null;
}
