// Sichern und Laden als Datei: für den Wechsel in einen anderen Browser und falls der Browser seinen Speicher leert.
import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { brauchtPasswort, exportiere, importiere } from '../../daten/austausch';
import { beispielPlan } from '../../daten/beispiel';
import { fingerabdruck } from '../../daten/fingerabdruck';
import { herunterladen } from '../datei';
import { tag } from '../format';
import { lies, merke } from '../sperre';
import { ANDROID } from '../umgebung';
import { useApp } from '../zustand';

// Datum und Fingerabdruck der letzten Sicherung. Gilt für dieses Gerät und gehört nicht zum Plan.
const GESICHERT = 'rentspannt-gesichert';
const hoerer = new Set<() => void>();
const notiere = (wert: string) => {
  merke(GESICHERT, wert);
  hoerer.forEach(f => f());
};
export const vergissSicherung = () => notiere('');

function useStand() {
  const { plan } = useApp();
  const roh = useSyncExternalStore(
    f => {
      hoerer.add(f);
      return () => {
        hoerer.delete(f);
      };
    },
    () => lies(GESICHERT, ''),
  );
  const jetzt = useMemo(() => fingerabdruck(plan), [plan]);
  const [am, abdruck] = roh.split(' ');
  // Unveränderte Beispieldaten und ein leerer Plan brauchen keine Sicherung
  const beispielTag = plan.vorsorgen.at(-1)?.staende[0]?.am;
  const beispiel = useMemo(
    () => !am && !!beispielTag && fingerabdruck(beispielPlan(beispielTag)) === jetzt,
    [am, jetzt, beispielTag],
  );
  return { am: am || null, offen: plan.vorsorgen.length > 0 && abdruck !== jetzt && !beispiel };
}

// Bittet den Browser, die Daten nicht von selbst wegzuräumen. Manche fragen dabei nach, deshalb nur auf einen Klick hin.
const halteFest = () => {
  void navigator.storage?.persist?.().catch(() => false);
};

function useLaden() {
  const { plan, heute, ersetze, zeige, setBlatt, melde } = useApp();
  return async (text: string, passwort: string) => {
    const neu = await importiere(text, passwort);
    const alt = plan;
    const vorher = lies(GESICHERT, '');
    ersetze(neu);
    notiere(`${heute} ${fingerabdruck(neu)}`);
    halteFest();
    setBlatt(null);
    zeige({
      start: null,
      sim: neu.simulationen[0]!.id,
      entnahme: neu.einstellungen.szenario,
      zeigS: [],
      basis: 'aktuell',
    });
    melde('Sicherung geladen.', 'Rückgängig', () => {
      ersetze(alt);
      notiere(vorher);
    });
  };
}

export function LadeKnopf() {
  const { setBlatt } = useApp();
  const lade = useLaden();
  const [fehler, setFehler] = useState('');
  const nimm = async (f: File | undefined) => {
    setFehler('');
    if (!f) return;
    if (f.size > 2_000_000) return setFehler('Die Datei ist zu groß.');
    try {
      const t = await f.text();
      if (brauchtPasswort(t)) setBlatt({ t: 'passwort', datei: t });
      else await lade(t, '');
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
    }
  };
  return (
    <>
      <label className="bt v">
        Sicherung laden
        <input
          type="file"
          accept="application/json,.json"
          onChange={e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void nimm(f);
          }}
        />
      </label>
      {fehler && (
        <p className="warn" role="alert">
          {fehler}
        </p>
      )}
    </>
  );
}

export function PasswortBlatt({ datei }: { datei: string }) {
  const lade = useLaden();
  const [pw, setPw] = useState('');
  const [fehler, setFehler] = useState('');
  const id = useId();
  return (
    <form
      className="sp"
      onSubmit={e => {
        e.preventDefault();
        setFehler('');
        void lade(datei, pw).catch(x => setFehler(x instanceof Error ? x.message : 'Das hat nicht geklappt.'));
      }}
    >
      <label htmlFor={id}>Diese Sicherung braucht ein Passwort</label>
      <div className="gr">
        <input id={id} type="password" autoComplete="off" value={pw} onChange={e => setPw(e.target.value)} />
      </div>
      {fehler && (
        <p className="warn" role="alert">
          {fehler}
        </p>
      )}
      <button type="submit" className="bt h v">
        Öffnen
      </button>
    </form>
  );
}

// Hinweis, solange es Änderungen gibt, die in keiner Datei stehen: am Desktop in der Seitenleiste, am Handy oben auf „Mehr“
export function SicherHinweis() {
  const { setBlatt } = useApp();
  const { am, offen } = useStand();
  if (!offen) return null;
  return (
    <button type="button" className="offen" onClick={() => setBlatt({ t: 'sicherung' })}>
      <i aria-hidden="true" />
      <span>
        {am ? <>Änderungen seit {tag(am)} noch nicht gesichert</> : 'Noch nicht als Datei gesichert'} <u>Sichern</u>
      </span>
    </button>
  );
}
// Derselbe Punkt am Reiter „Mehr“ (nur am Handy), an der Überschrift und vor dem Satz, der ihn erklärt. So führt er bis zum Knopf.
export const SicherPunkt = () => (useStand().offen ? <i className="punkt" aria-hidden="true" /> : null);

// Ob die letzte Datei noch passt
function Sicherungsstand() {
  const { am, offen } = useStand();
  if (!am && !offen) return null;
  return (
    <p className={offen ? 'or stark' : 's'} role="status">
      <SicherPunkt />
      {am ? `Zuletzt gesichert am ${tag(am)}${offen ? ', seitdem geändert.' : '.'}` : 'Noch nicht als Datei gesichert.'}
    </p>
  );
}

export function Sicherung() {
  const { plan, heute, melde } = useApp();
  const [passwort, setPasswort] = useState('');
  const id = useId();
  const voll = plan.vorsorgen.length > 0;
  const sichern = async () => {
    if (!(await herunterladen(`rentspannt-${heute}.json`, 'application/json', await exportiere(plan, passwort))))
      return;
    notiere(`${heute} ${fingerabdruck(plan)}`);
    halteFest();
    melde(passwort ? 'Verschlüsselte Sicherung gespeichert.' : 'Sicherung gespeichert.');
  };
  return (
    <>
      <Sicherungsstand />
      <p className="s">
        Deine Eingaben speichert {ANDROID ? 'die App' : 'dieser Browser'} von selbst. Die Datei ist deine Kopie für den
        Notfall.
      </p>
      <p>
        Mit einer Sicherung kannst du{' '}
        {ANDROID ? 'auf ein anderes Gerät' : 'in einen anderen Browser oder auf ein anderes Gerät'} umziehen. Dabei sind
        alle Angaben, Simulationen, Entnahme-Szenarien und Einstellungen.
      </p>
      {!ANDROID && (
        <p className="s">
          Sie hilft auch, wenn du deine Browserdaten löschst. Safari räumt von selbst auf, wenn du länger nicht hier
          warst.
        </p>
      )}
      <div className="sp">
        <label htmlFor={id} className="s">
          Passwort für die Datei (freiwillig)
        </label>
        <div className="gr">
          <input
            id={id}
            type="password"
            autoComplete="new-password"
            value={passwort}
            onChange={e => setPasswort(e.target.value)}
          />
        </div>
      </div>
      <button type="button" className="bt h v" onClick={() => void sichern()}>
        Als Datei sichern
      </button>
      <LadeKnopf />
      {voll && <p className="s">Das Laden ersetzt, was hier gerade eingetragen ist.</p>}
    </>
  );
}

// Zeile auf „Aktuell“: sagt ohne Mahnung, ob die Sicherung noch passt
export function SicherKnopf() {
  const { setBlatt } = useApp();
  const { am, offen } = useStand();
  return (
    <button type="button" className="lk" onClick={() => setBlatt({ t: 'sicherung' })}>
      <span>
        Sichern und laden
        <br />
        <span className={offen ? 's or' : 's'}>
          <SicherPunkt />
          {am
            ? `Gesichert am ${tag(am)}${offen ? ', seitdem geändert' : ''}`
            : offen
              ? 'Noch nicht als Datei gesichert'
              : 'Als Datei, für einen anderen Browser oder ein anderes Gerät'}
        </span>
      </span>
    </button>
  );
}
