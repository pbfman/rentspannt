// Fängt Fehler beim Anzeigen ab: Statt einer leeren Seite gibt es einen Weg zurück, und die Zahlen lassen sich noch sichern.
import { Component, type ReactNode } from 'react';
import { exportiere } from '../daten/austausch';
import { Logo } from './bausteine/Logo';
import { herunterladen } from './datei';
import { useApp } from './zustand';

class Netz extends Component<{ children: ReactNode; weiter: () => void; sichern: () => void }, { fehler: boolean }> {
  override state = { fehler: false };
  static getDerivedStateFromError() {
    return { fehler: true };
  }
  override render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <div className="fang" role="alert">
        <p className="mk">
          <Logo />
          Rentspannt
        </p>
        <h1>Hier ist etwas schiefgegangen</h1>
        <p>Das ist ein Fehler in der App, nicht bei dir. Deine Zahlen sind weiter gespeichert.</p>
        <button
          type="button"
          className="bt h v"
          onClick={() => {
            this.props.weiter();
            this.setState({ fehler: false });
          }}
        >
          Zurück zur Übersicht
        </button>
        <button type="button" className="bt v" onClick={() => location.reload()}>
          Seite neu laden
        </button>
        <button type="button" className="bt v" onClick={this.props.sichern}>
          Zahlen als Datei sichern
        </button>
        <p className="s">
          Hilf mit:{' '}
          <a href="https://github.com/pbfman/rentspannt/issues/new" target="_blank" rel="noopener noreferrer">
            Beschreibe kurz, was du zuletzt angetippt hast.
          </a>{' '}
          Schreib dort keine persönlichen Zahlen hinein.
        </p>
      </div>
    );
  }
}

export function Fangnetz({ children }: { children: ReactNode }) {
  const { plan, heute, zeige, setBlatt } = useApp();
  return (
    <Netz
      weiter={() => {
        setBlatt(null);
        zeige({
          start: plan.vorsorgen.length ? null : 'welcome',
          tab: 'ov',
          stack: [],
          entnahme: plan.entnahmen[0]!.id,
          zeigS: [],
          zeigP: [plan.entnahmen[0]!.id],
          basis: 'aktuell',
        });
      }}
      sichern={() => void exportiere(plan).then(t => herunterladen(`rentspannt-${heute}.json`, 'application/json', t))}
    >
      {children}
    </Netz>
  );
}
