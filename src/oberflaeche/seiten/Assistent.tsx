// Jede Vorsorge beginnt mit „Nein“. Jedes Feld darf leer bleiben, dann schätzt die App.
import { useState } from 'react';
import type { Vorsorge } from '../../daten/modell';
import type { Fund } from '../../daten/rentenuebersicht';
import { alterAm, beginnMonat, grenzenVon } from '../../rechnung';
import {
  anfang,
  antworten,
  FELD,
  fertigerPlan,
  GRENZEN,
  KURZFRAGE,
  SCHRITTE,
  type Umstaende,
  type Werte,
} from '../assistent';
import { Auf, DatumEingabe, InfoKnopf, Segment } from '../bausteine/Basis';
import { STATUS } from '../felder';
import { eur, jm, monatName, nf, zahl } from '../format';
import { useApp } from '../zustand';
import { CsvImport, fundText } from './CsvImport';
import { LokalHinweis } from './Lokal';

export function Assistent() {
  const { plan, heute, ui, zeige, ersetze, melde } = useApp();
  const [i, setI] = useState(0);
  const [w, setW] = useState<Werte>(() =>
    ui.wizVoll ? anfang(plan) : { status: 'angestellt', g: 0, b: 0, d: 0, a: 0 },
  );
  // Was gerade im Feld steht. Gerechnet wird schon beim Tippen, damit beim Verlassen nichts mehr springt.
  const [roh, setRoh] = useState<Record<string, string | undefined>>({});
  const setze = (k: string, v: string | number | undefined) => setW(x => ({ ...x, [k]: v }));

  // Aus der Digitalen Rentenübersicht: Der erste betriebliche Vertrag füllt die Felder, alles Weitere kommt am Ende dazu
  const [fund, setFund] = useState<Vorsorge[]>([]);
  const uebernimm = (f: Fund) => {
    setFund(f.posten);
    setW(x => {
      const n: Werte = { ...x };
      for (const p of [...f.posten].reverse()) {
        const s = p.staende[0];
        const echt = s && !p.geschaetzt.includes('stand') ? { betrag: s.betrag, am: s.am } : null;
        if (p.art === 'gesetzlich') Object.assign(n, { g: 1, rente: p.rente });
        if (p.art === 'betrieblich')
          Object.assign(n, {
            b: 1,
            bStand: echt?.betrag,
            bStandD: echt?.am,
            ...(p.geschaetzt.includes('eigen') ? {} : { bEigen: 0, bAg: 0 }),
          });
        if (p.art === 'avd') Object.assign(n, { a: 1, aStand: echt?.betrag, aStandD: echt?.am });
      }
      return n;
    });
    melde(fundText(f));
  };

  const [umstaende] = useState<Umstaende>(() => ({
    plan,
    heute,
    nochmal: ui.wizVoll,
    vorhanden: ui.wizVoll ? anfang(plan, true) : {},
  }));
  const { zahl: zahlVon, schaetz } = antworten(w, umstaende);

  function fertig() {
    const neu = fertigerPlan(w, umstaende, fund);
    ersetze(neu);
    zeige({
      start: null,
      tab: 'ov',
      stack: [],
      sim: neu.simulationen[0]!.id,
      basis: 'aktuell',
      zeigS: [],
      simT: 'e',
      entT: 'e',
    });
    const n = neu.vorsorgen.reduce((s, p) => s + p.geschaetzt.length, 0);
    melde(
      n ? `Fertig. ${n} Werte sind noch geschätzt.` : 'Fertig.',
      n ? 'Ansehen' : undefined,
      n ? () => zeige(u => ({ stack: [...u.stack, { p: 'est' }] })) : undefined,
    );
  }

  const s = SCHRITTE[i]!;
  const an = !s.tor || w[s.tor] === 1;
  const pause = w.status === 'alg' || w.status === 'ohne';
  const feld = (k: string) => {
    const [frage0, einheit, hilfe0, info] = FELD[k]!;
    const frage =
      k === 'brutto' && w.status !== 'angestellt'
        ? pause
          ? 'Dein letztes oder nächstes Bruttogehalt im Monat'
          : 'Dein Gewinn im Monat, vor Steuern'
        : frage0;
    const hilfe =
      k === 'brutto' && w.status !== 'angestellt'
        ? pause
          ? 'Damit rechnen wir danach weiter.'
          : 'Ungefähr reicht.'
        : hilfe0;
    if (k === 'geb') {
      const x = w.geb as string | undefined;
      const G = x ? grenzenVon(x, plan) : null;
      return (
        <div className="sp" key={k}>
          <label htmlFor="w-geb">
            <b>{frage}</b>
          </label>
          <div className="gr">
            <DatumEingabe id="w-geb" max={heute} wert={x ?? ''} fertig={v => setze('geb', v)} />
          </div>
          <p className="s">
            {x && G
              ? `${alterAm(x, heute)} Jahre alt. Reguläre Rente mit ${jm(G.regel)}, ab ${monatName(beginnMonat(x, G.regel))}.`
              : 'Davon hängt ab, wann du in Rente gehen kannst.'}
          </p>
        </div>
      );
    }
    const x = w[k] as number | undefined;
    const fest = ['kinder', 'kidAge', 'ret', 'aRiester'].includes(k);
    const g = schaetz(k) as number;
    return (
      <div className="sp" key={k}>
        <div className="ti">
          <label htmlFor={`w-${k}`}>
            <b>{frage}</b>
          </label>
          <InfoKnopf k={info} />
        </div>
        {hilfe && <p className="s">{hilfe}</p>}
        <div className="gr">
          <input
            id={`w-${k}`}
            inputMode="decimal"
            autoComplete="off"
            value={roh[k] ?? (x == null ? '' : nf(x, 2))}
            placeholder={nf(g, 2)}
            onChange={e => {
              const s = e.target.value;
              setRoh(r => ({ ...r, [k]: s }));
              setze(k, zahl(s, 0, GRENZEN[k] ?? 5e6) ?? undefined);
            }}
            onBlur={() => setRoh(r => ({ ...r, [k]: undefined }))}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <span className="s">{einheit}</span>
        </div>
        {['bStand', 'dStand', 'aStand', 'aRiester'].includes(k) && (
          <div className="row">
            <label className="s" htmlFor={`w-${k}D`}>
              Stand vom
            </label>
            <DatumEingabe
              style={{ width: 168 }}
              id={`w-${k}D`}
              max={heute}
              wert={(w[`${k}D`] as string) || heute}
              fertig={v => setze(`${k}D`, v)}
            />
          </div>
        )}
        {x == null && !fest && (
          <p className="s">
            Leer lassen geht auch: Dann schätzen wir {nf(g, 2)} {einheit}.
          </p>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="pg" aria-hidden="true">
        {SCHRITTE.map((_, j) => (
          <i key={j} className={j < i ? 'y' : j === i ? 'n' : ''} />
        ))}
      </div>
      <div className="row">
        <span className="s">
          Schritt {i + 1} von {SCHRITTE.length}
        </span>
        <button type="button" className="tx" onClick={() => zeige({ start: null, tab: 'vor', stack: [] })}>
          Gleich zu den Details
        </button>
      </div>
      <h2 style={{ fontSize: 26 }}>{s.titel}</h2>
      {i === 1 && (
        <>
          <p>
            <b>Was trifft gerade auf dich zu?</b>
          </p>
          <div className="g2">
            {STATUS.map(([k, t]) => (
              <button
                type="button"
                className="bt"
                key={k}
                aria-pressed={w.status === k}
                onClick={() => setze('status', k)}
              >
                {t}
              </button>
            ))}
          </div>
          {pause && (
            <>
              {feld('pauseJ')}
              <p className="s">
                {w.status === 'alg'
                  ? 'Mit Arbeitslosengeld laufen 80 % deiner Rentenbeiträge weiter.'
                  : 'In dieser Zeit fließen keine Rentenbeiträge. Zum Beispiel Elternzeit, Studium, Pflege oder Grundsicherung.'}
              </p>
            </>
          )}
        </>
      )}
      {s.tor && (
        <div className="sp">
          <p>
            <b>{s.frage}</b>
          </p>
          {s.hilfe && <p className="s">{s.hilfe}</p>}
          <Segment
            label={s.frage}
            liste={
              [
                ['1', 'Ja'],
                ['0', 'Nein'],
              ] as const
            }
            wert={w[s.tor] ? '1' : '0'}
            wahl={k => setze(s.tor!, +k)}
          />
        </div>
      )}
      {s.tor === 'g' && <CsvImport geburtsdatum={(w.geb as string | undefined) ?? null} fertig={uebernimm} />}
      {an && s.felder.filter(k => k !== 'kidAge' || zahlVon('kinder') > 0).map(feld)}
      {s.tor === 'b' && an && (
        <p className="kl">
          Zusammen fließen <b>{eur(zahlVon('bEigen') + zahlVon('bAg'))}</b> im Monat in den Vertrag.
        </p>
      )}
      {s.weitere && an && (
        <Auf
          k={`wiz${i}`}
          art="angaben"
          icon="regler"
          titel="Weitere Angaben"
          unter={s.weitere.map(k => KURZFRAGE[k] ?? FELD[k]![0]).join(', ')}
        >
          {() => <div className="sp innen">{s.weitere!.map(feld)}</div>}
        </Auf>
      )}
      <div className="row">
        <button
          type="button"
          className="bt"
          onClick={() => {
            if (i) setI(i - 1);
            else zeige({ start: plan.vorsorgen.length ? null : 'welcome' });
          }}
        >
          Zurück
        </button>
        <button
          type="button"
          className="bt h"
          onClick={() => {
            if (i < SCHRITTE.length - 1) setI(i + 1);
            else fertig();
          }}
        >
          {i < SCHRITTE.length - 1 ? 'Weiter' : 'Ergebnis ansehen'}
        </button>
      </div>
      <LokalHinweis />
    </>
  );
}
