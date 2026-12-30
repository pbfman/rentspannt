import { Logo } from '../bausteine/Logo';
import { beispielPlan } from '../../daten/beispiel';
import { useApp } from '../zustand';
import { Rechtliches } from './Datenschutz';
import { LokalHinweis } from './Lokal';
import { LadeKnopf } from './Sicherung';

export function Start() {
  const { heute, zeige, ersetze, plan } = useApp();
  return (
    <div className="start">
      <p className="mk">
        <Logo />
        Rentspannt
      </p>
      <h1>Was habe ich im Alter?</h1>
      <p style={{ fontSize: 17 }}>Netto im Monat, nach Steuern und Krankenkasse.</p>
      <button
        type="button"
        className="bt h v"
        onClick={() => {
          ersetze(beispielPlan(heute));
          zeige({ start: null, tab: 'ov', stack: [], zeigS: [], zeigP: [1] });
        }}
      >
        Mit Beispieldaten ansehen
      </button>
      <button type="button" className="bt v" onClick={() => zeige({ start: 'wiz', wizVoll: !!plan.vorsorgen.length })}>
        Schritt für Schritt, etwa 5 Minuten
      </button>
      <button type="button" className="bt v" onClick={() => zeige({ start: null, tab: 'vor', stack: [] })}>
        Ich kenne mich aus: gleich zu den Details
      </button>
      <LadeKnopf />
      <p>Kein Konto, keine Werbung, kein Internet nötig.</p>
      <div style={{ marginTop: 'auto' }}>
        <LokalHinweis />
      </div>
      <p style={{ fontSize: 13 }}>
        Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr.
      </p>
      <Rechtliches />
    </div>
  );
}
