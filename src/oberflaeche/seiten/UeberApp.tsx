// Über die App: Hinweise, Datenschutz, Quelltext und Lizenzen
import rentspanntLizenz from '../../../LICENSE?raw';
import kernLizenz from '../../../kern/vorsorgeplan/LICENSE?raw';
import interLizenz from '../../../node_modules/@fontsource/inter/LICENSE?raw';
import outfitLizenz from '../../../node_modules/@fontsource/outfit/LICENSE?raw';
import reactLizenz from '../../../node_modules/react/LICENSE?raw';
import { ANDROID, WEBSITE, WERTE_QUELLE } from '../umgebung';

export function Ueber() {
  return (
    <div className="text">
      <p>
        <b>Rentspannt – dein Rentenplaner.</b> Open Source, ohne Konto, ohne Werbung.
      </p>
      <p>
        Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr. Die App
        empfiehlt keine einzelnen Produkte oder Anbieter.
      </p>
      <h3>Deine Daten</h3>
      <p>
        Alle Eingaben bleiben {ANDROID ? 'verschlüsselt auf diesem Gerät' : 'in diesem Browser'}. Es gibt kein Konto,
        keine Messung deines Verhaltens und keine Werbung.{' '}
        {WERTE_QUELLE
          ? 'Nur bei der Suche nach neuen Werten ruft die App die Wertedatei ab, automatisch nur, wenn du das einstellst. Dabei sieht der Server deine IP-Adresse.'
          : 'Die App ruft im Betrieb nichts aus dem Internet ab.'}
      </p>
      {WEBSITE && (
        <p>
          <a href={`${WEBSITE}/impressum`} target="_blank" rel="noopener">
            Impressum
          </a>{' '}
          ·{' '}
          <a href={`${WEBSITE}/datenschutz-app`} target="_blank" rel="noopener">
            Datenschutz
          </a>
        </p>
      )}
      <p>
        <a href="https://github.com/pbfman/rentspannt" target="_blank" rel="noopener noreferrer">
          Quelltext auf GitHub
        </a>
      </p>
      <h3>Lizenzen</h3>
      <p>
        Rentspannt, Copyright (C) 2026 Patrick Brösamle, ist freie Software unter der GNU AGPL 3.0 oder neuer, ohne jede
        Gewährleistung. Du darfst sie nutzen, verändern und weitergeben. Wer eine veränderte Fassung anbietet, muss
        deren Quelltext offenlegen. Name und Logo sind ausgenommen.
      </p>
      <p>Der Rechenkern stammt aus Vorsorgeplan, Copyright (c) 2026 Stephan Ohm, MIT-Lizenz.</p>
      {(
        [
          ['Rentspannt (GNU AGPL 3.0)', rentspanntLizenz],
          ['Vorsorgeplan', kernLizenz],
          ['React', reactLizenz],
          ['Schrift Inter', interLizenz],
          ['Schrift Outfit', outfitLizenz],
        ] as const
      ).map(([n, t]) => (
        <details key={n}>
          <summary>{n}</summary>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{t}</pre>
        </details>
      ))}
    </div>
  );
}
