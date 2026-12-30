// Datenschutz und Impressum: ein Tipp auf der Startseite, zwei Tipps über „Mehr“
import { DATENSCHUTZ, DATENSCHUTZ_STAND } from '../datenschutz';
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
      <Impressum />
    </p>
  );
}

export function DatenschutzBlatt() {
  return (
    <div className="text">
      <p className="s">Stand: {DATENSCHUTZ_STAND}</p>
      <p>
        Verantwortlich ist Patrick Brösamle. Anschrift und E-Mail stehen im <Impressum />.
      </p>
      {DATENSCHUTZ.map(([titel, absaetze]) => (
        <section key={titel}>
          <h3>{titel}</h3>
          {absaetze.map(a => (
            <p key={a}>{a}</p>
          ))}
        </section>
      ))}
      <p className="s">
        Derselbe Text steht auf der{' '}
        <a href={`${WEBSITE}/datenschutz-app/`} target="_blank" rel="noopener">
          Webseite
        </a>
        .
      </p>
    </div>
  );
}
