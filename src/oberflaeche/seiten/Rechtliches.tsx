// Datenschutz, Nutzungsbedingungen und Impressum: ein Tipp auf der Startseite, zwei Tipps über „Mehr“
import type { Rechtstext } from '../datenschutz';
import { WEBSITE } from '../umgebung';
import { useApp } from '../zustand';

const Impressum = () => (
  <a href={`${WEBSITE}/impressum/`} target="_blank" rel="noopener">
    Impressum
  </a>
);

// Nur wenn beim Bauen eine Webseite angegeben ist. Wer selbst betreibt, ist selbst verantwortlich.
export function Rechtliches() {
  const { setBlatt } = useApp();
  if (!WEBSITE) return null;
  return (
    <p className="recht">
      <button type="button" onClick={() => setBlatt({ t: 'datenschutz' })}>
        Datenschutz
      </button>
      <button type="button" onClick={() => setBlatt({ t: 'nutzung' })}>
        Nutzungsbedingungen
      </button>
      <Impressum />
    </p>
  );
}

// rolle: wofür Patrick Brösamle hier steht. seite: derselbe Text auf der Webseite
export function RechtstextBlatt({ text, rolle, seite }: { text: Rechtstext; rolle: string; seite: string }) {
  return (
    <div className="text">
      <p className="s">Stand: {text.stand}</p>
      <p>
        {rolle} ist Patrick Brösamle. Anschrift und E-Mail stehen im <Impressum />.
      </p>
      {text.teile.map(([titel, absaetze]) => (
        <section key={titel}>
          <h3>{titel}</h3>
          {absaetze.map(a => (
            <p key={a}>{a}</p>
          ))}
        </section>
      ))}
      <p className="s">
        Derselbe Text steht auf der{' '}
        <a href={`${WEBSITE}/${seite}/`} target="_blank" rel="noopener">
          Webseite
        </a>
        .
      </p>
    </div>
  );
}
