// Zeigt, dass alle Angaben auf dem Gerät bleiben, und wie man das selbst nachprüft.
import { useEffect, useState } from 'react';
import { Auf, Icon } from '../bausteine/Basis';
import { ANDROID, WERTE_QUELLE } from '../umgebung';
import { useApp } from '../zustand';

// Ruhiger Hinweis am Rand: am Desktop in der Seitenleiste, sonst am Ende der Seite
export function LokalHinweis() {
  const { setBlatt } = useApp();
  return (
    <button type="button" className="hier" onClick={() => setBlatt({ t: 'lokal' })}>
      <Icon name="schloss" />
      <span>
        Deine Zahlen bleiben auf diesem Gerät. <u>So prüfst du das</u>
      </span>
    </button>
  );
}

export function useOnline() {
  const [an, setAn] = useState(() => navigator.onLine);
  useEffect(() => {
    const f = () => setAn(navigator.onLine);
    window.addEventListener('online', f);
    window.addEventListener('offline', f);
    return () => {
      window.removeEventListener('online', f);
      window.removeEventListener('offline', f);
    };
  }, []);
  return an;
}

// Was der Browser seit dem Öffnen geladen hat, nach Server getrennt
const geladen = () => {
  const je = new Map<string, Set<string>>();
  for (const e of performance.getEntriesByType('resource')) {
    let u: URL;
    try {
      u = new URL(e.name);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    je.set(u.host, (je.get(u.host) ?? new Set()).add(u.pathname.split('/').at(-1) || '/'));
  }
  return [...je].map(([host, d]) => ({ host, dateien: [...d].sort() }));
};

function Nachweis() {
  const [liste] = useState(geladen);
  const eigene = liste.filter(x => x.host === location.host);
  const fremde = liste.filter(x => x.host !== location.host);
  const n = liste.reduce((s, x) => s + x.dateien.length, 0);
  return (
    <>
      <p>
        Dein Browser hat seit dem Öffnen {n} {n === 1 ? 'Datei' : 'Dateien'} geladen
        {fremde.length ? '.' : `, alle von ${location.host}. Das ist die App selbst.`}
      </p>
      {[...eigene, ...fremde].map(x => (
        <details key={x.host}>
          <summary>
            {x.host} ({x.dateien.length})
          </summary>
          <p className="s">{x.dateien.join(', ')}</p>
        </details>
      ))}
      <p>
        {WERTE_QUELLE
          ? 'Außer ihren eigenen Dateien darf diese Seite nur eines laden: die Datei mit neuen Gesetzeswerten. Alles andere sperrt dein Browser.'
          : 'Außer ihren eigenen Dateien darf diese Seite nichts laden. Alles andere sperrt dein Browser.'}
      </p>
      <p>
        Wie die App das macht, steht offen im{' '}
        <a href="https://github.com/pbfman/rentspannt" target="_blank" rel="noopener noreferrer">
          Quelltext
        </a>
        .
      </p>
    </>
  );
}

export function LokalBlatt() {
  const { plan, setBlatt } = useApp();
  const online = useOnline();
  return (
    <>
      <p>
        Was du einträgst, wird nur {ANDROID ? 'verschlüsselt auf diesem Gerät' : 'in diesem Browser'} gespeichert und
        auch hier gerechnet. Es gibt kein Konto und keinen Server, der deine Zahlen bekommt.
      </p>
      <div className="kl sp">
        <p>
          <b>Probier es aus:</b> Schalte WLAN und mobile Daten ab. Rentspannt rechnet einfach weiter.
        </p>
        <p className={`netz${online ? '' : ' aus'}`} role="status">
          {online ? 'Gerade bist du online.' : 'Du bist offline, und alles rechnet weiter.'}
        </p>
      </div>
      {!ANDROID && (
        <Auf k="lokal" art="frage" icon="frage" titel="Was lädt diese Seite?" unter="Jede Datei seit dem Öffnen">
          {() => <Nachweis />}
        </Auf>
      )}
      <p className="s">
        {ANDROID ? 'Löschst du die App, sind deine Zahlen weg.' : 'Löschst du die Browserdaten, sind deine Zahlen weg.'}{' '}
        Eine Sicherung als Datei schützt davor.
      </p>
      {plan.vorsorgen.length > 0 && (
        <>
          <button type="button" className="bt h v" onClick={() => setBlatt({ t: 'sicherung' })}>
            Sichern
          </button>
          <button type="button" className="bt v" onClick={() => setBlatt({ t: 'alles' })}>
            Alle Daten löschen
          </button>
        </>
      )}
    </>
  );
}
