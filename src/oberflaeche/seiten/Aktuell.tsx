import type { Vorsorge } from '../../daten/modell';
import {
  auszahlwege,
  grenzenVon,
  beginnMonat,
  alterAm,
  nettoHeute,
  wirkungBav,
  type Auszahlweg,
  type Ergebnis,
  type Schritt,
  type Spanne,
} from '../../rechnung';
import { Abschnitt, Auf, Gruppe, Icon, InfoKnopf, Mehr, Tipp } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { Eingabe } from '../bausteine/Basis';
import { lies, setze } from '../pfade';
import { tabelle, gueltigeWerte } from '../../gesetz';
import { BUNDESLAENDER, gemischteRendite } from '../../daten/modell';
import { FARBE, FELDER, KURZ, STAND, STATUS } from '../felder';
import { e10, e1k, eur, jm, monatName, nf, zahl } from '../format';
import { beitragVon } from '../namen';
import { useApp, useErgebnisse, useKk, ergebnisVon, useLohnt, useSpannen } from '../zustand';
import { Felder, useStandJetzt } from './Posten';
import { Leer } from './Leer';
import { LokalHinweis } from './Lokal';
import { SicherKnopf } from './Sicherung';
import { Abgleich } from './Abgleich';
import { Ereignisse } from './Ereignisse';
import { herunterladen } from '../datei';

export function ListeAktuell({ aktiv }: { aktiv?: string }) {
  const { plan, heute, zeige, setBlatt } = useApp();
  const schaetz = useGeschaetzt();
  const jetzt = useStandJetzt();
  const gehe = (p: string, x?: string) =>
    zeige(u => ({ stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p, x }] }));
  const m = plan.ich;
  return (
    <>
      <p className="s">Deine echte Vorsorge, so wie sie jetzt ist. Ausprobieren kannst du unter „Simulation“.</p>
      {!plan.vorsorgen.length && <Leer />}
      <div>
        {plan.vorsorgen.map(v => (
          <button
            type="button"
            className="po"
            key={v.id}
            aria-current={aktiv === v.id || undefined}
            onClick={() => gehe('detail', v.id)}
          >
            <i style={{ background: `var(${FARBE[v.art]})` }} />
            <span>
              <b style={{ textAlign: 'left' }}>{v.name}</b>
              <span className="s">
                {v.art === 'gesetzlich'
                  ? `laut Rentenbrief, ab ${jm(v.beginn)}`
                  : `${eur(beitragVon(v))} im Monat, ab ${jm(v.beginn)}`}
              </span>
            </span>
            <b>{v.art === 'gesetzlich' ? eur(v.rente) : v.art === 'einnahme' ? eur(v.betrag) : eur(jetzt(v))}</b>
          </button>
        ))}
      </div>
      {!!plan.vorsorgen.length && (
        <button type="button" className="bt v d" onClick={() => setBlatt({ t: 'posten', k: 'aktuell' })}>
          + Vorsorge hinzufügen
        </button>
      )}
      {plan.vorsorgen.some(v => v.art === 'riester') && plan.vorsorgen.some(v => v.art === 'avd') && (
        <p className="warn">
          Riester und AVD zusammen: Der Wechsel in die neue Förderung ist endgültig. <InfoKnopf k="riesterWarnung" />
        </p>
      )}
      <section className="ab">
        <button type="button" className="lk" onClick={() => gehe('ich')}>
          <span>
            Über mich
            <br />
            <span className="s">
              {alterAm(m.geburtsdatum, heute)} Jahre, {STATUS.find(s => s[0] === m.status)![1]}, {eur(m.brutto)} brutto
            </span>
          </span>
        </button>
        <button type="button" className="lk" onClick={() => gehe('annahmen')}>
          <span>
            Wunsch und Annahmen
            <br />
            <span className="s">
              {eur(m.wunsch)} netto, {nf(m.inflation, 1)} % Inflation
            </span>
          </span>
        </button>
        {!!schaetz.length && (
          <button type="button" className="lk" onClick={() => gehe('est')}>
            {schaetz.length} Werte sind geschätzt
          </button>
        )}
        {!!plan.vorsorgen.length && <SicherKnopf />}
      </section>
      {window.innerWidth < 820 && <LokalHinweis />}
    </>
  );
}

const HERKUNFT = {
  eingabe: 'von dir',
  geschaetzt: 'geschätzt',
  gesetz: 'Gesetz',
  annahme: 'Annahme',
  gerechnet: 'gerechnet',
} as const;

function Rechenweg({ id }: { id: string }) {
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

export function Detail({ id }: { id: string }) {
  const { plan } = useApp();
  const e = useErgebnisse()('aktuell');
  const kk = useKk();
  const v = plan.vorsorgen.find(x => x.id === id);
  const topf = v?.art === 'betrieblich' || v?.art === 'avd';
  const spanne = useSpannen(topf ? ['aktuell'] : []).aktuell;
  if (!v) return null;
  const x = e.posten.find(p => p.id === id);
  const einmal = e.einmalig.filter(l => l.id === id);
  const spart = topf && e.alterHeute < Math.min(e.posten.find(p => p.id === id)?.beginn ?? 0, e.arbeitBis);
  return (
    <>
      {x && (
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div>
            <p>Bringt dir netto im Monat</p>
            <p className="big">
              {e10(kk(x.netto, e.preisindex))}
              <InfoKnopf k="betrag" betrag={x.netto} />
            </p>
          </div>
          <span className="tag">ab {jm(x.beginn)}</span>
        </div>
      )}
      {topf && x && x.kapital > 0 && <Dreifach e={e} x={x} spanne={spanne} />}
      {einmal.map(l => (
        <p className="kl" key={l.alter}>
          Einmalig {eur(Math.round(kk(l.netto, l.preisindex) / 1000) * 1000)} nach Abzügen mit {l.alter}
          {l.insDepot ? '. Wir rechnen das Geld in deinem Depot weiter.' : '.'}
        </p>
      ))}
      <Abschnitt titel="Angaben">
        {!!v.geschaetzt.length && (
          <p className="s">„geschätzt“ hat die App angenommen. Trägst du deinen Wert ein, verschwindet der Hinweis.</p>
        )}
        <div className="ang">
          <Felder z="aktuell" v={v} tipp={v.art === 'betrieblich' && spart ? <Wirkung id={id} /> : undefined} />
          {v.art === 'betrieblich' && (
            <Auf
              k={`vb${id}`}
              art="angaben"
              icon="brief"
              titel="Mit deinem Jahresbrief abgleichen"
              unter="Holt Rentenfaktor und Kosten aus der Modellrechnung"
            >
              {() => <Abgleich v={v} />}
            </Auf>
          )}
        </div>
      </Abschnitt>
      {topf && (
        <Abschnitt titel="Was lohnt sich mehr?" klasse="fragen">
          {spart && (
            <Auf
              k={`lo${id}`}
              art="frage"
              icon="frage"
              titel={v.art === 'avd' ? 'Hier oder ins Depot?' : 'Mehr oder weniger einzahlen?'}
              unter="Was dein Beitrag hier bringt und was im Depot"
            >
              {() => <LohntSich id={id} bav={v.art === 'betrieblich'} />}
            </Auf>
          )}
          <Auf
            k={`em${id}`}
            art="frage"
            icon="frage"
            titel="Einmal oder monatlich?"
            unter={
              v.art === 'betrieblich'
                ? 'Lebenslange Rente oder alles auf einmal'
                : 'Alles in Raten oder ein Teil sofort'
            }
          >
            {() => <Auszahlwege id={id} bav={v.art === 'betrieblich'} />}
          </Auf>
        </Abschnitt>
      )}
      <section className="ab">
        <Auf
          k={`rw${id}`}
          art="angaben"
          icon="rechner"
          titel="So gerechnet"
          unter={x ? `Schritt für Schritt zu ${e10(kk(x.netto, e.preisindex))} im Monat` : undefined}
        >
          {() => <Rechenweg id={id} />}
        </Auf>
      </section>
    </>
  );
}

// Guthaben und Monatsrente: zugesagt, bei schlechter Börse, erwartet
function Dreifach({ e, x, spanne }: { e: Ergebnis; x: Ergebnis['posten'][number]; spanne: Spanne | undefined }) {
  const { plan } = useApp();
  const kk = useKk();
  const real = plan.einstellungen.kaufkraft;
  return (
    <div className="sc">
      <table>
        <thead>
          <tr>
            <th>Zum Beginn</th>
            <th>Garantiert</th>
            <th>Schlecht</th>
            <th>Erwartet</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Guthaben</td>
            <td>{e1k(kk(x.kapitalGarantiert, x.kapitalIndex))}</td>
            <td>{spanne ? e1k((spanne.kapitalSchlecht[x.id] ?? 0) * (real ? 1 : x.kapitalIndex)) : '…'}</td>
            <td>
              <b>{e1k(kk(x.kapital, x.kapitalIndex))}</b>
            </td>
          </tr>
          {x.brutto > 0 && (
            <tr>
              <td>Im Monat, vor Abzügen</td>
              <td>{eur(kk(x.garantiert, e.preisindex))}</td>
              <td>{spanne ? eur(kk(spanne.bruttoSchlecht[x.id] ?? 0, e.preisindex)) : '…'}</td>
              <td>
                <b>{eur(kk(x.brutto, e.preisindex))}</b>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {real && x.brutto > 0 && (
        <p className="s">
          Das ist heutige Kaufkraft. Im Vertrag stehen Beträge ohne Abzug der Inflation, erwartet wären das{' '}
          {e1k(x.kapital)} und {eur(x.brutto)} im Monat.
        </p>
      )}
    </div>
  );
}

function Wirkung({ id }: { id: string }) {
  const { plan, heute } = useApp();
  const w = wirkungBav(plan, id, heute);
  return (
    w && (
      <Tipp>
        Deine {eur(w.eigen)} kosten dich heute nur etwa <b>{eur(w.kostetNetto)} netto</b>. Dafür sinkt deine gesetzliche
        Rente um etwa <b>{eur(w.renteWeniger)}</b> im Monat. <InfoKnopf k="wirkung" />
      </Tipp>
    )
  );
}

function LohntSich({ id, bav }: { id: string; bav: boolean }) {
  const l = useLohnt(id);
  if (!l)
    return (
      <p className="s" role="status">
        Beiträge werden verglichen …
      </p>
    );
  const letzte = l.zeilen.at(-1)!.beitrag;
  return (
    <>
      <p>
        {l.bis == null
          ? 'Derselbe Nettobetrag bringt im Depot von Anfang an mehr.'
          : l.bis === letzte
            ? `Bis ${eur(l.bis)} im Monat bringt jeder Euro hier mehr als im Depot.`
            : `Bis etwa ${eur(l.bis)} im Monat bringt jeder Euro hier mehr als im Depot, darüber ist das Depot besser.`}{' '}
        <InfoKnopf k="lohnt" />
      </p>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th>{bav ? 'Dein Anteil' : 'Dein Beitrag'}</th>
              {bav && <th>Kostet netto</th>}
              <th>Bringt hier</th>
              <th>Im Depot</th>
            </tr>
          </thead>
          <tbody>
            {l.zeilen.map(z => (
              <tr key={z.beitrag}>
                <td>{eur(z.beitrag)}</td>
                {bav && <td>{eur(z.kostet)}</td>}
                <td>{z.imVertrag >= z.imDepot ? <b>{eur(z.imVertrag)}</b> : eur(z.imVertrag)}</td>
                <td>{z.imVertrag < z.imDepot ? <b>{eur(z.imDepot)}</b> : eur(z.imDepot)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="s">
        Netto mehr im Monat, gleichmäßig auf die Rente bis {l.bisAlter} verteilt, in heutiger Kaufkraft.
      </p>
      <h3>Warum das so ist</h3>
      <ul className="warum">
        <li>
          Dein Vertrag wächst nach Kosten mit <b>{nf(l.vertragRendite, 1)} %</b> im Jahr, dein Depot mit{' '}
          <b>{nf(l.depotRendite, 1)} %</b>.
        </li>
        {bav ? (
          <li>
            Zuschuss und gesparte Abgaben helfen dem Vertrag. Dafür kostet die Auszahlung später Steuern und Beiträge,
            und deine gesetzliche Rente sinkt.
          </li>
        ) : (
          <li>Zulagen und Steuervorteil helfen dem Vertrag. Dafür ist die Auszahlung später voll steuerpflichtig.</li>
        )}
        {l.gleichBei != null && (
          <li>
            {l.gleichBei < l.depotRendite ? (
              <>
                Der Vertrag ist besser, wenn dein Depot weniger als <b>{nf(l.gleichBei, 1)} %</b> im Jahr nach Kosten
                bringt.
              </>
            ) : (
              <>
                Dein Depot müsste mehr als <b>{nf(l.gleichBei, 1)} %</b> im Jahr nach Kosten bringen, um besser zu sein.
              </>
            )}
          </li>
        )}
        <li>
          Der Vergleich endet mit {l.bisAlter}.{' '}
          {bav
            ? 'Die Rente aus dem Vertrag läuft weiter, solange du lebst, und schwankt nicht.'
            : 'Garantien aus dem Vertrag zählen hier nicht extra.'}{' '}
          Dafür schwankt das Depot, aber du kommst jederzeit an das Geld.
        </li>
      </ul>
    </>
  );
}

function Auszahlwege({ id, bav }: { id: string; bav: boolean }) {
  const { plan, heute, ui } = useApp();
  const w = auszahlwege(plan, id, ui.entnahme, heute);
  if (!w) return null;
  const beginn = plan.vorsorgen.find(v => v.id === id)!.beginn;
  const alter = (n: number) => Math.floor(beginn + n);
  const jahreText = (n: number) => `${Math.ceil(n)} ${Math.ceil(n) === 1 ? 'Jahr' : 'Jahren'}`;
  const ab = (n: number | null) =>
    n == null ? (
      'Der Einmalbetrag bringt mehr, auch wenn du 110 wirst.'
    ) : (
      <>
        Die Rente lohnt sich nach <b>{jahreText(n)}</b>. Wirst du älter als <b>{alter(n)}</b>, bringt sie mehr als das
        Geld auf einmal.
      </>
    );
  const zeile = (t: string, f: (x: Auszahlweg) => string) => (
    <tr>
      <td>{t}</td>
      <td>{f(w.rente)}</td>
      <td>{f(w.einmal)}</td>
    </tr>
  );
  return (
    <>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th />
              <th>{bav ? 'Als Rente' : 'Alles in Raten'}</th>
              <th>{bav ? 'Auf einmal' : `${nf(w.teil)} % sofort`}</th>
            </tr>
          </thead>
          <tbody>
            {zeile('Netto im Monat', x => (x.monatlich ? eur(x.monatlich) : '–'))}
            {zeile('Einmalig vor Abzügen', x => (x.einmalBrutto ? e1k(x.einmalBrutto) : '–'))}
            {zeile('Einmalig nach Abzügen', x => (x.einmalNetto ? e1k(x.einmalNetto) : '–'))}
          </tbody>
        </table>
      </div>
      {w.jahre && (
        <div className="tipp">
          <Icon name="tipp" />
          <p>
            {ab(w.jahre.ohneZins)}
            {w.jahre.ohneZins != null && (
              <>
                {' '}
                Legst du das Geld stattdessen an wie dein Depot ({nf(w.jahre.rendite, 1)} % im Jahr, nach Steuern),{' '}
                {w.jahre.angelegt == null ? (
                  'reicht es länger als bis 110.'
                ) : (
                  <>
                    erst nach <b>{jahreText(w.jahre.angelegt)}</b>, also mit {alter(w.jahre.angelegt)}.
                  </>
                )}
              </>
            )}
          </p>
        </div>
      )}
      <p className="s">
        {bav ? 'Die ganze Summe wird in einem Jahr versteuert, das treibt den Steuersatz hoch. ' : ''}In heutiger
        Kaufkraft. Umstellen kannst du das oben unter „Weitere Angaben“.
      </p>
    </>
  );
}

export function Ich() {
  const { plan, heute, aendere } = useApp();
  const m = plan.ich;
  const G = grenzenVon(m.geburtsdatum, plan);
  const bav = plan.vorsorgen.reduce((s, v) => s + (v.art === 'betrieblich' && !v.aus ? v.eigen : 0), 0);
  const verdient = m.status === 'angestellt' || m.status === 'selbst';
  const grv = plan.vorsorgen.find(v => v.art === 'gesetzlich');
  const pa = m.status === 'alg' || m.status === 'ohne';
  return (
    <>
      <div>
        <Datum
          pfad="aktuell.ich.geburtsdatum"
          label="Geburtsdatum"
          hinweis={`${alterAm(m.geburtsdatum, heute)} Jahre alt. Reguläre Rente mit ${jm(G.regel)}, ab ${monatName(beginnMonat(m.geburtsdatum, G.regel))}.`}
        />
      </div>
      <Abschnitt titel="Arbeit und Einkommen">
        <div className="g2">
          {STATUS.map(([k, t]) => (
            <button
              type="button"
              className="bt"
              key={k}
              aria-pressed={m.status === k}
              onClick={() =>
                aendere(p => {
                  p.ich.status = k;
                  const g = p.vorsorgen.find(v => v.art === 'gesetzlich');
                  if (g?.art !== 'gesetzlich') return;
                  if (k === 'alg' || k === 'ohne') {
                    g.pause = { ab: alterAm(p.ich.geburtsdatum, heute), jahre: g.pause?.jahre || 1, beitrag: 0 };
                    g.pauseAnteil = k === 'alg' ? 80 : 0;
                  } else {
                    g.pause = undefined;
                    g.pauseAnteil = 0;
                  }
                })
              }
            >
              {t}
            </button>
          ))}
        </div>
        {m.status === 'selbst' && (
          <p className="s">Wir nehmen an, dass du nicht mehr in die gesetzliche Rente einzahlst.</p>
        )}
        <div>
          <Feld
            pfad="aktuell.ich.brutto"
            hinweis={pa ? 'dein Gehalt davor oder danach' : m.status === 'selbst' ? 'dein Gewinn vor Steuern' : ''}
          />
          {pa && grv && (
            <Feld
              pfad={`aktuell.post.${grv.id}.pause.jahre`}
              hinweis={
                m.status === 'alg'
                  ? '80 % der Rentenbeiträge laufen weiter'
                  : 'in dieser Zeit fließen keine Rentenbeiträge'
              }
            />
          )}
          <Feld pfad="aktuell.ich.arbeitBis" />
          <Feld pfad="aktuell.ich.gehaelter" />
          <Feld pfad="aktuell.ich.arbeitszeit" />
        </div>
        {verdient && m.brutto > 0 && (
          <p className="kl">
            Netto bleiben dir heute etwa <b>{e10(nettoHeute(m, plan, bav, +heute.slice(0, 4)))}</b> im Monat
            {m.gehaelter > 12 ? ', übers Jahr verteilt' : ''}. <InfoKnopf k="nettoHeute" />
          </p>
        )}
      </Abschnitt>
      <Abschnitt titel="Familie und Abzüge">
        <div>
          <Feld pfad="aktuell.ich.kinder" />
          {m.kinder > 0 ? (
            <Feld pfad="aktuell.ich.alterJuengstes" />
          ) : (
            <Schalter pfad="aktuell.ich.erwachseneKinder" label="Ich habe erwachsene Kinder" info="eltern" />
          )}
          <Schalter
            pfad="aktuell.ich.verheiratet"
            label="Verheiratet"
            dabei={(p, an) => {
              if (an && p.ich.steuerklasse === 1) p.ich.steuerklasse = 4;
              else if (!an && p.ich.steuerklasse > 2 && p.ich.steuerklasse < 6) p.ich.steuerklasse = 1;
            }}
          />
          {m.verheiratet && (
            <p className="s">
              Die Steuer im Alter rechnen wir wie für Alleinstehende, also eher vorsichtig. Zusammen zahlt ihr nie mehr.
            </p>
          )}
          <Wahl
            pfad="aktuell.ich.kvAlter"
            label="Krankenkasse im Alter"
            liste={[
              ['gesetzlich', 'gesetzlich'],
              ['privat', 'privat'],
            ]}
          />
          {m.kvAlter === 'privat' && <Feld pfad="aktuell.ich.pkvBeitrag" />}
          <Schalter pfad="aktuell.ich.kirche" label="Kirchensteuer" />
          <Wahl
            pfad="aktuell.ich.bundesland"
            label="Bundesland"
            liste={[['', 'keine Angabe'], ...BUNDESLAENDER.map(b => [b, b] as const)]}
          />
          <Feld pfad="aktuell.ich.steuerklasse" />
        </div>
      </Abschnitt>
    </>
  );
}

export function Annahmen() {
  const { plan } = useApp();
  const paket = <Pakete />;
  const satz = tabelle(gueltigeWerte(plan.gesetz), 'rv.beitragssatz');
  const saetze = Object.entries(satz)
    .filter(([, x], i, a) => i === 0 || a[i - 1]![1] !== x)
    .map(([j, x]) => `${nf(x * 100, 1)} % ab ${j}`)
    .join(', ');
  const rest = (
    <>
      <Gruppe titel="Gehalt und Rente">
        <Feld pfad="aktuell.ich.gehaltPlus" />
        <Feld pfad="aktuell.ich.lohnPlus" />
        <Feld pfad="aktuell.ich.rentenPlus" />
      </Gruppe>
      <Gruppe titel="Steuern und Beiträge">
        <Schalter pfad="aktuell.ich.steuergrenzenWachsen" label="Steuergrenzen wachsen mit der Inflation" />
        {plan.ich.kvAlter === 'gesetzlich' && <Feld pfad="aktuell.ich.zusatzbeitrag" />}
        <p className="s">
          Rentenbeitrag laut Vorausberechnung: {saetze}. Krankenkasse und Pflege werden in der Rechnung jedes Jahr etwas
          teurer, um 0,03 und 0,02 Punkte.
        </p>
      </Gruppe>
      <Gruppe titel="Wenn sich Gesetze ändern">
        <Feld pfad="aktuell.ich.avdFoerderungBis" />
        <Feld pfad="aktuell.ich.kapSteuerAb" />
        {plan.ich.kapSteuerAb != null && <Feld pfad="aktuell.ich.kapSteuerSatz" />}
      </Gruppe>
    </>
  );
  return (
    <>
      <div>
        <Feld pfad="aktuell.ich.wunsch" />
        <Feld pfad="aktuell.ich.wunschAlter" />
        <Feld pfad="aktuell.ich.inflation" />
      </div>
      {paket}
      {plan.einstellungen.experte ? (
        <div className="ang">{rest}</div>
      ) : (
        <Auf
          k="annahmen"
          art="angaben"
          icon="regler"
          titel="Weitere Annahmen"
          unter="Gehalt, Rente, Steuern, geänderte Gesetze"
        >
          {() => rest}
        </Auf>
      )}
      <p className="s">Rendite und Kosten stehen bei der jeweiligen Vorsorge.</p>
      <Abschnitt titel="Ereignisse">
        <Ereignisse z="aktuell" />
      </Abschnitt>
    </>
  );
}

// Drei Pakete für alle, die nicht einzeln einstellen wollen
const PAKETE = {
  vorsichtig: { r: 4, inflation: 2.5, lohn: 2.5, gehalt: 2 },
  mittel: { r: 6, inflation: 2, lohn: 3, gehalt: 2.5 },
  optimistisch: { r: 8, inflation: 2, lohn: 3, gehalt: 3 },
} as const;
function Pakete() {
  const { plan, aendere, ersetze, melde } = useApp();
  return (
    <div className="sp">
      <p className="s">Oder alles auf einmal:</p>
      <div className="seg">
        {(Object.keys(PAKETE) as (keyof typeof PAKETE)[]).map(k => (
          <button
            type="button"
            key={k}
            onClick={() => {
              const x = PAKETE[k];
              aendere(p => {
                Object.assign(p.ich, { inflation: x.inflation, lohnPlus: x.lohn, gehaltPlus: x.gehalt });
                for (const v of p.vorsorgen) {
                  if (v.art === 'depot' || v.art === 'avd') v.rendite = x.r;
                  if (v.art === 'betrieblich') {
                    v.renditeFonds = x.r;
                    if (v.gesamtrendite != null) v.gesamtrendite = gemischteRendite(v);
                  }
                }
              });
              melde(
                `Annahmen „${k}“ übernommen: ${x.r} % Rendite, ${nf(x.inflation, 1)} % Inflation.`,
                'Rückgängig',
                () => ersetze(plan),
              );
            }}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

// Geschätzte Werte, die wichtigsten zuerst
export function useGeschaetzt() {
  const { plan, heute } = useApp();
  return plan.vorsorgen
    .flatMap(v => v.geschaetzt.map(f => ({ v, f })))
    .map(({ v, f }) => ({
      v,
      f,
      wirkung: () => {
        const q = structuredClone(plan);
        const z = q.vorsorgen.find(x => x.id === v.id) as unknown as Record<string, unknown>;
        if (f === 'stand') {
          const s = (z.staende as { betrag: number }[]).at(-1);
          if (s) s.betrag *= 1.15;
        } else if (typeof z[f] === 'number') z[f] = (z[f] as number) * 1.15;
        return (
          Math.abs(
            ergebnisVon(q, 'aktuell', 1, heute).nettoImMonat - ergebnisVon(plan, 'aktuell', 1, heute).nettoImMonat,
          ) / ergebnisVon(plan, 'aktuell', 1, heute).preisindex
        );
      },
    }));
}

export function Geschaetzt() {
  const { zeige } = useApp();
  const liste = useGeschaetzt()
    .map(x => ({ ...x, d: x.wirkung() }))
    .sort((a, b) => b.d - a.d);
  if (!liste.length) return <p>Alle Werte sind von dir. Nichts ist geschätzt.</p>;
  const wert = (v: Vorsorge, f: string) =>
    f === 'stand'
      ? `${nf(v.staende.at(-1)?.betrag ?? 0)} €`
      : `${nf((v as unknown as Record<string, number>)[f] ?? 0, 2)} ${FELDER[`${v.art}.${f}`]?.[1] ?? ''}`;
  return (
    <>
      <p>Die wichtigsten zuerst. Diese Werte ändern dein Ergebnis am stärksten.</p>
      <div>
        {liste.map(({ v, f, d }) => (
          <button
            type="button"
            className="po"
            key={v.id + f}
            onClick={() =>
              zeige(u => ({
                tab: 'vor',
                offen: { ...u.offen, [`g${v.id}`]: true },
                stack: [...u.stack, { p: 'detail', x: v.id }],
              }))
            }
          >
            <i style={{ background: `var(${FARBE[v.art]})` }} />
            <span>
              {f === 'stand' ? STAND[v.art]![0] : (FELDER[`${v.art}.${f}`]?.[0] ?? f)}
              <span className="s">
                {KURZ[v.art]}, geschätzt {wert(v, f)}
              </span>
            </span>
            <span className="s">
              15 % anders:
              <br />± {eur(d)}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
