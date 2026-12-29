import { useEffect, useRef, useState, type ReactNode } from 'react';
import { INFO } from '../texte';
import { useApp } from '../zustand';
import type { Stil } from '../namen';

const PFADE: Record<string, string> = {
  punkte: 'M5 12h.01M12 12h.01M19 12h.01',
  kopie: 'M9 9h11v11H9zM5 15H4V4h11v1',
  weg: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5',
  stift: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  sichern: 'M12 3v11M8 10l4 4 4-4M4 17v3h16v-3',
  schloss: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  brief: 'M6 3.5h9l3.5 3.5v13.5H6zM14.5 3.5V7.5H18M9 11h6M9 14h6M9 17h4',
  regler: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  frage:
    'M9.2 9.3a2.9 2.9 0 1 1 4 2.7c-.8.3-1.2.9-1.2 1.7v.3M12 17.2h.01M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z',
  rechner: 'M6 3.5h12v17H6zM9 7.5h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  tipp: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.4 10.9c.6.5.9 1 .9 1.6h5c0-.6.3-1.1.9-1.6A6 6 0 0 0 12 3Z',
  reset: 'M4 5v5h5M4.5 10a8 8 0 1 1-.5 4',
  zu: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
};
export const Icon = ({ name, d }: { name?: string; d?: string }) => (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d ?? PFADE[name!]} />
  </svg>
);

// betrag: der Betrag, neben dem der Knopf steht (nur für die Erklärung „In heutiger Kaufkraft“)
export function InfoKnopf({ k, betrag }: { k?: string; betrag?: number }) {
  const { setBlatt } = useApp();
  if (!k) return null;
  return (
    <button
      type="button"
      className="i"
      aria-label={`Erklärung${INFO[k] ? `: ${INFO[k][0]}` : ''}`}
      onClick={() => setBlatt({ t: 'info', k, betrag })}
    >
      i
    </button>
  );
}

export const Muster = ({ s }: { s: Stil }) => (
  <svg className="sw" viewBox="0 0 26 8" aria-hidden="true">
    <line x1="0" x2="26" y1="4" y2="4" stroke={`var(${s.f})`} strokeDasharray={s.d || undefined} />
  </svg>
);

export function Segment<T extends string>({
  liste,
  wert,
  wahl,
  label,
}: {
  liste: readonly (readonly [T, string])[];
  wert: T;
  wahl: (k: T) => void;
  label?: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {liste.map(([k, t]) => (
        <button type="button" key={k} aria-pressed={k === wert} onClick={() => wahl(k)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function Abschnitt({
  titel,
  info,
  children,
  klasse = '',
}: {
  titel?: ReactNode;
  info?: string;
  children: ReactNode;
  klasse?: string;
}) {
  return (
    <section className={`ab ${klasse}`}>
      {titel != null && (
        <div className="ti">
          <h2>{titel}</h2>
          <InfoKnopf k={info} />
        </div>
      )}
      {children}
    </section>
  );
}

// Aufklappbarer Abschnitt, anfangs offen
export function Klappe({ k, titel, children }: { k: string; titel: ReactNode; children: ReactNode }) {
  const { ui, zeige } = useApp();
  const zu = !!ui.zu[k];
  return (
    <section className="ab">
      <button
        type="button"
        className="kt"
        aria-expanded={!zu}
        onClick={() => zeige(u => ({ zu: { ...u.zu, [k]: !zu } }))}
      >
        <h2>{titel}</h2>
      </button>
      {!zu && children}
    </section>
  );
}

// „Weitere Angaben“, anfangs zu
export function Mehr({
  k,
  titel,
  children,
  linie = true,
}: {
  k: string;
  titel: ReactNode;
  children: () => ReactNode;
  linie?: boolean;
}) {
  const { ui, zeige } = useApp();
  const offen = !!ui.offen[k];
  return (
    <>
      <button
        type="button"
        className={`kt${linie ? ' z' : ''}`}
        aria-expanded={offen}
        onClick={() => zeige(u => ({ offen: { ...u.offen, [k]: !offen } }))}
      >
        <b>{titel}</b>
      </button>
      {offen && children()}
    </>
  );
}

// Deutlich erkennbarer Bereich zum Aufklappen. „angaben“: noch mehr zum Eintragen, „frage“: eine Entscheidung, zu der die App rechnet
export function Auf({
  k,
  art,
  icon,
  titel,
  unter,
  marke,
  children,
}: {
  k: string;
  art: 'angaben' | 'frage';
  icon: string;
  titel: string;
  unter?: string;
  marke?: string;
  children: () => ReactNode;
}) {
  const { ui, zeige } = useApp();
  const offen = !!ui.offen[k];
  return (
    <div className={`auf ${art}`}>
      <button type="button" aria-expanded={offen} onClick={() => zeige(u => ({ offen: { ...u.offen, [k]: !offen } }))}>
        <Icon name={icon} />
        <span>
          <b>{titel}</b>
          {unter && <span className="s">{unter}</span>}
        </span>
        {marke && <span className="tag">{marke}</span>}
      </button>
      {offen && <div className="in">{children()}</div>}
    </div>
  );
}

// Eingaben, die zusammengehören
export const Gruppe = ({ titel, children }: { titel?: string; children: ReactNode }) => (
  <div className="gru">
    {titel && <h3>{titel}</h3>}
    {children}
  </div>
);

// Ein Hinweis, der sich zu lesen lohnt, immer direkt bei der Angabe, um die es geht
export const Tipp = ({ children }: { children: ReactNode }) => (
  <div className="tipp">
    <Icon name="tipp" />
    <p>{children}</p>
  </div>
);

// Summenstrich unter mehreren Beträgen
export const Summe = ({ text, wert }: { text: string; wert: string }) => (
  <div className="summe">
    <span>{text}</span>
    <b>{wert}</b>
  </div>
);

export function Blatt({ titel, zu, children }: { titel: ReactNode; zu: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vorher = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => vorher?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div
      className="sheet"
      onClick={e => {
        if (e.target === e.currentTarget) zu();
      }}
      onKeyDown={e => {
        if (e.key === 'Escape') zu();
        if (e.key !== 'Tab') return;
        const f = [...ref.current!.querySelectorAll<HTMLElement>('button,input,select,a[href]')].filter(
          x => !x.hasAttribute('disabled'),
        );
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f.at(-1)!.focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0]!.focus();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof titel === 'string' ? titel : undefined}
        tabIndex={-1}
        ref={ref}
      >
        <div className="row">
          <h2>{titel}</h2>
          <button type="button" className="x" onClick={zu} aria-label="Schließen">
            <Icon name="zu" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Textfeld, das erst beim Verlassen übernimmt
export function Eingabe({
  wert,
  fertig,
  ...rest
}: { wert: string; fertig: (text: string) => void } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'onBlur'
>) {
  const [t, setT] = useState<string | null>(null);
  return (
    <input
      {...rest}
      value={t ?? wert}
      onChange={e => setT(e.target.value)}
      onBlur={() => {
        if (t !== null) fertig(t);
        setT(null);
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

// Datum tippen: Der Browser meldet dabei Zwischenstände wie das Jahr 199. Sie bleiben stehen, übernommen wird erst ein mögliches Datum.
export function DatumEingabe({
  wert,
  fertig,
  max,
  ...rest
}: {
  wert: string;
  fertig: (v: string | undefined) => void;
  max: string;
  id: string;
  style?: React.CSSProperties;
}) {
  const [t, setT] = useState<string | null>(null);
  const geht = (v: string) => v >= '1930-01-01' && v <= max;
  const jahr = Number((t ?? '').split('-')[0]);
  return (
    <>
      <input
        type="date"
        {...rest}
        min="1930-01-01"
        max={max}
        value={t ?? wert}
        onChange={e => {
          const v = e.target.value;
          setT(v);
          if (geht(v)) fertig(v);
        }}
        onBlur={() => {
          if (t && !geht(t)) return;
          if (t === '') fertig(undefined);
          setT(null);
        }}
      />
      {t && !geht(t) && jahr >= 1000 && (
        <span className="s datumfehler" role="alert">
          Bitte ein Datum zwischen 1930 und heute.
        </span>
      )}
    </>
  );
}
