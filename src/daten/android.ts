// Speicher auf Android: eine mit AES-256 verschlüsselte Datenbank (SQLCipher). Der Schlüssel entsteht zufällig auf dem Gerät;
// das Plugin legt ihn mit dem Android Keystore verschlüsselt ab.
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { Ablage } from './speicher';

const DB = 'rentspannt';
let offen: Promise<SQLiteDBConnection> | null = null;

async function oeffne(): Promise<SQLiteDBConnection> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  if (!(await sqlite.isSecretStored()).result) {
    const zufall = crypto.getRandomValues(new Uint8Array(32));
    await sqlite.setEncryptionSecret(Array.from(zufall, b => b.toString(16).padStart(2, '0')).join(''));
  }
  await sqlite.checkConnectionsConsistency().catch(() => undefined);
  const db = (await sqlite.isConnection(DB, false)).result
    ? await sqlite.retrieveConnection(DB, false)
    : await sqlite.createConnection(DB, true, 'secret', 1, false);
  await db.open();
  await db.execute('CREATE TABLE IF NOT EXISTS ablage (schluessel TEXT PRIMARY KEY, wert TEXT NOT NULL);');
  return db;
}
const verbindung = () =>
  (offen ??= oeffne().catch(e => {
    offen = null;
    throw e;
  }));

export const androidAblage: Ablage = {
  async lies() {
    const r = await (await verbindung()).query('SELECT wert FROM ablage WHERE schluessel = ?;', ['plan']);
    const wert = r.values?.[0]?.wert as string | undefined;
    return wert ? JSON.parse(wert) : undefined;
  },
  async schreib(x) {
    await (
      await verbindung()
    ).run('INSERT OR REPLACE INTO ablage (schluessel, wert) VALUES (?, ?);', ['plan', JSON.stringify(x)]);
  },
  async loesche() {
    await (await verbindung()).run('DELETE FROM ablage WHERE schluessel = ?;', ['plan']);
  },
};
