// Schritt für Schritt vom Eintrag bis zum Netto, dazu die Werte Jahr für Jahr. Beides lässt sich als CSV speichern.
import type { Schritt } from '../../rechnung';
import { Eingabe, Mehr } from '../bausteine/Basis';
import { herunterladen } from '../datei';
import { FELDER, KURZ } from '../felder';
import { nf, zahl } from '../format';
import { lies, setze } from '../pfade';
import { useApp, useErgebnisse, useKk } from '../zustand';

const HERKUNFT = {
  eingabe: 'von dir',
  geschaetzt: 'geschätzt',
  gesetz: 'Gesetz',
  annahme: 'Annahme',
  gerechnet: 'gerechnet',
} as const;

export function Rechenweg({ id }: { id: string }) {
  const { plan, aendere, setBlatt } = useApp();
  const e = useErgebnisse()('aktuell');
  const kk = useKk();
  const zeilen: Schritt[] = e.rechenweg[id] ?? [];
  const v = plan.vorsorgen.find(x => x.id === id)!;
  const jahre = e.jahre
    .map(j => ({ j, p: j.posten.find(p => p.id === id)! }))
    .filter(x => x.p && (x.p.einzahlung > 0 || x.p.stand > 0 || x.p.brutto > 0));
  const topf = v.art !== 'gesetzlich' && v.art !== 'einnahme';
  const f = (x: number, i: number) => nf(Math.round(kk(x, i)));
  type P = (typeof jahre)[number]['p'];
  const spalten: [string, string, (p: P) => number][] = topf
    ? [
        ['Einzahlung', 'Einzahlung im Jahr', p => p.einzahlung],
        ...(v.art === 'avd'
          ? [['Zulagen', 'Zulagen im Jahr', p => p.zulage] as [string, string, (p: P) => number]]
          : []),
        ...(v.art === 'depot'
          ? [['Zufluss', 'Zufluss aus anderer Vorsorge im Jahr', p => p.zufluss] as [string, string, (p: P) => number]]
          : []),
        ['Rendite', 'Rendite im Jahr', p => p.rendite],
        ['Kosten', 'Kosten im Jahr', p => -p.kosten],
        ['Auszahlung', 'Auszahlung im Jahr', p => -p.auszahlung],
        ['Steuern', 'Steuern im Jahr', p => -p.steuerJahr],
        ['Stand', 'Stand am Jahresende', p => p.stand],
        ['Netto/Monat', 'Netto im Monat', p => p.netto],
      ]
    : [
        ['Brutto/Monat', 'Brutto im Monat', p => p.brutto],
        ['Kranken/Pflege', 'Kranken- und Pflegeversicherung im Monat', p => -p.krankenkasse],
        ['Steuer', 'Steuer im Monat', p => -p.steuer],
        ['Netto/Monat', 'Netto im Monat', p => p.netto],
      ];
  const zelle = (s: string) => (/[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const wegCsv = () =>
    void herunterladen(
      `rentspannt-${KURZ[v.art]}-rechenweg.csv`,
      'text/csv',
      '\ufeff' +
        [
          ['Schritt', 'Wert', 'So gerechnet', 'Herkunft', 'Quelle'],
          ...zeilen.map(r => [r.label, r.wert, r.formel, HERKUNFT[r.herkunft], r.quelle ?? '']),
        ]
          .map(z => z.map(zelle).join(';'))
          .join('\r\n'),
    );
  // Eigene Angaben lassen sich gleich hier ändern
  const aendern = (r: Schritt) => {
    if (r.feld === 'stand')
      return (
        <button type="button" className="bt" onClick={() => setBlatt({ t: 'stand', k: id })}>
          Stand ändern
        </button>
      );
    const m = r.feld ? FELDER[`${v.art}.${r.feld}`] : undefined;
    const pfad = `aktuell.post.${id}.${r.feld}`;
    const x = m ? lies(plan, pfad) : null;
    if (!m || typeof x !== 'number') return null;
    return (
      <span className="wert">
        <Eingabe
          aria-label={r.label}
          inputMode="decimal"
          autoComplete="off"
          wert={nf(x, 2).replace('−', '-')}
          fertig={s => {
            const n = zahl(s, m[3], m[4]);
            if (n != null) aendere(p => setze(p, pfad, n));
          }}
        />
        {m[1]}
      </span>
    );
  };
  const experte = plan.einstellungen.experte;
  const netto = zeilen.find(r => r.teil === 'netto');
  // Wie ein Kassenzettel: erst nur Beträge, die Erklärung steckt hinter jeder Zeile
  const zeile = (r: Schritt) => (
    <details className={`zr${/ brutto$/.test(r.label) ? ' zw' : ''}`} key={`${r.label}${experte}`} open={experte}>
      <summary>
        <span>
          {r.label}
          {r.herkunft === 'geschaetzt' && (
            <>
              {' '}
              <span className="tag">geschätzt</span>
            </>
          )}
        </span>
        <b>{r.wert}</b>
      </summary>
      <div>
        <p className="fo">{r.formel}</p>
        {r.teil === 'angabe' && aendern(r)}
        {!['eingabe', 'geschaetzt', 'gerechnet'].includes(r.herkunft) && (
          <p className="s">
            Herkunft:{' '}
            {r.quelle ? (
              <a href={r.quelle} target="_blank" rel="noopener noreferrer">
                {HERKUNFT[r.herkunft]}, amtliche Quelle
              </a>
            ) : (
              HERKUNFT[r.herkunft]
            )}
          </p>
        )}
      </div>
    </details>
  );
  const teile: [Schritt['teil'], string][] = [
    ['angabe', 'Damit rechnen wir'],
    [
      'rechnung',
      v.art === 'depot' || (v.art === 'avd' && v.auszahlung === 'plan')
        ? 'So entsteht deine Rate'
        : v.art === 'einnahme'
          ? 'So viel kommt an'
          : 'So entsteht deine Rente',
    ],
    ['abzug', 'Das geht davon ab'],
  ];
  const csv = () =>
    void herunterladen(
      `rentspannt-${KURZ[v.art]}-jahre.csv`,
      'text/csv',
      '﻿' +
        [
          ['Alter', 'Jahr', ...spalten.map(s => s[1])].join(';'),
          ...jahre.map(({ j, p }) =>
            [
              j.alter,
              j.jahr,
              ...spalten.map(s => s[2](p)).map(x => kk(x, j.preisindex).toFixed(2).replace('.', ',')),
            ].join(';'),
          ),
        ].join('\r\n'),
    );
  return (
    <>
      <div className="zettel">
        {!experte && <p className="s">Tippe auf eine Zeile, dann siehst du, wie der Betrag entsteht.</p>}
        {teile
          .filter(([t]) => zeilen.some(z => z.teil === t))
          .map(([t, titel], i) => (
            <section key={t}>
              <h3>
                <i>{i + 1}</i>
                {titel}
              </h3>
              {zeilen.filter(z => z.teil === t).map(zeile)}
            </section>
          ))}
        {netto && (
          <div className="ne">
            <span>
              Netto im Monat<span className="s">{netto.formel}</span>
            </span>
            <b>{netto.wert}</b>
          </div>
        )}
      </div>
      <button type="button" className="tx" onClick={wegCsv}>
        Rechenweg als CSV speichern
      </button>
      {!!jahre.length && (
        <Mehr k={`jj${id}`} titel="Jahr für Jahr">
          {() => (
            <>
              <div className="sc">
                <table>
                  <thead>
                    <tr>
                      <th>Alter</th>
                      {spalten.map(s => (
                        <th key={s[0]}>{s[0]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {jahre.map(({ j, p }) => (
                      <tr key={j.jahr}>
                        <td>{j.alter}</td>
                        {spalten.map(s => (
                          <td key={s[0]}>{f(s[2](p), j.preisindex)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="s">
                In €. {topf ? 'Stand am Jahresende. ' : ''}
                {plan.einstellungen.kaufkraft
                  ? 'Alle Beträge in heutiger Kaufkraft, deshalb wächst der Stand langsamer als die Rendite.'
                  : 'Beträge, wie sie dann auf dem Konto stehen.'}
              </p>
              <button type="button" className="tx" onClick={csv}>
                Jahre als CSV speichern
              </button>
            </>
          )}
        </Mehr>
      )}
    </>
  );
}
