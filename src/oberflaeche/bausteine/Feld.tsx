import type { ReactNode } from 'react';
import type { Plan, Welt } from '../../daten/modell';
import { alterAm, wertHeute } from '../../rechnung';
import { FELDER, JAHRESZAHL, NULLBAR, startwert, type Meta } from '../felder';
import { dauer, nf, zahl } from '../format';
import { lies, setze } from '../pfade';
import { useApp, useErgebnisse } from '../zustand';
import { Eingabe, InfoKnopf } from './Basis';

const Beschriftung = ({ id, text, info }: { id: string; text: string; info?: string }) => {
  const k = text.lastIndexOf(' ') + 1;
  return (
    <>
      {k > 0 && <label htmlFor={id}>{text.slice(0, k)}</label>}
      <span className="nw">
        <label htmlFor={id}>{text.slice(k)}</label>
        <InfoKnopf k={info} />
      </span>
    </>
  );
};
const idVon = (pfad: string) => `f-${pfad.replace(/\./g, '-')}`;

function useFeld(pfad: string) {
  const { plan, aendere, heute } = useApp();
  const rechne = useErgebnisse();
  const ergebnis = (w: Welt | 'P', entnahme?: number) => rechne(w === 'P' ? 'aktuell' : w, entnahme);
  const t = pfad.split('.');
  const z = t[0] as Welt | 'P';
  const istPost = t[1] === 'post';
  const art = istPost ? (lies(plan, `${z}.post.${t[2]}.art`) as string) : z === 'P' ? 'P' : 'ich';
  const feld = istPost ? t.slice(3).join('.') : t[2]!;
  const meta = FELDER[`${art}.${feld}`] as Meta;
  let wert = lies(plan, pfad) as number | null | undefined;
  let auto = '';
  // Werte, die sich ohne eigene Angabe von selbst ergeben
  if (wert == null) {
    if (feld.startsWith('pause.'))
      wert = feld === 'pause.ab' ? Math.max(alterAm(plan.ich.geburtsdatum, heute) + 1, 40) : 0;
    else if (feld === 'arbeitBis') {
      wert = ergebnis(z).arbeitBis;
      auto = 'bis zur gesetzlichen Rente';
    } else if (feld === 'sparBis') {
      wert = ergebnis(z).arbeitBis;
      auto = 'solange du arbeitest';
    } else if (feld === 'rentenPlus') {
      wert = 2.8;
      auto = 'laut Annahmen: 2,8 % bis 2040, dann 2,6 %';
    } else if (z === 'P' && feld === 'ab') {
      wert = ergebnis('aktuell', +t[1]!).entnahme?.ab ?? 67;
      auto = 'wie beim Depot';
    } else if (z === 'P' && feld === 'rendite') {
      wert = (plan.vorsorgen.find(v => v.art === 'depot') as { rendite?: number } | undefined)?.rendite ?? 6;
      auto = 'wie beim Depot';
    } else if (feld === 'bis') {
      wert = 95;
      auto = 'lebenslang';
    } else if (feld === 'zusatzbeitrag') {
      wert = Math.round(wertHeute('kv.zusatz', plan, heute) * 1e4) / 100;
      auto = 'Durchschnitt aller Kassen';
    } else if (feld === 'avdFoerderungBis') {
      wert = +heute.slice(0, 4) + 30;
      auto = 'bleibt wie im Gesetz';
    } else if (feld === 'kapSteuerAb') {
      wert = 2027;
      auto = 'nicht geändert';
    } else wert = 0;
  }
  let [min, max] = [meta[3], meta[4]];
  const alter = alterAm(plan.ich.geburtsdatum, heute);
  if (feld === 'briefJahr') max = +heute.slice(0, 4);
  else if (feld === 'freistellung') max = plan.ich.verheiratet ? 2000 : 1000;
  // Das AVD beginnt mit 65, früher nur zusammen mit der gesetzlichen Rente
  else if (art === 'avd' && feld === 'beginn') {
    min = Math.max(alter, Math.min(meta[3], Math.ceil(ergebnis(z).rente?.ab ?? meta[3])));
    max = Math.max(max, min);
  }
  // Eine gesetzliche Rente kann schon laufen, ihr Beginn darf deshalb in der Vergangenheit liegen
  else if (art === 'gesetzlich' && feld === 'beginn') min = meta[3];
  else if (['beginn', 'pause.ab', 'arbeitBis', 'sparBis'].includes(feld) || (z === 'P' && feld === 'ab')) {
    min = Math.max(min, Math.min(alter, 90));
    max = Math.max(max, min);
  }
  const setzen = (w: number | null) =>
    aendere(p => {
      setze(p, pfad, w);
      // Eine neue Pause beginnt nie in der Vergangenheit
      if (feld === 'pause.jahre' && w) {
        const ab = pfad.replace(/jahre$/, 'ab');
        const x = lies(p, ab) as number | undefined;
        if (x == null || x < alter) setze(p, ab, Math.max(alter + 1, x ?? 40));
      }
    });
  // Ein krummes Alter (66 Jahre und 10 Monate) springt zuerst auf das nächste volle Jahr
  const naechster = (d: number) =>
    einheitJahre && !Number.isInteger(wert)
      ? d > 0
        ? Math.ceil(wert!)
        : Math.floor(wert!)
      : (wert ?? 0) + meta[2] * d;
  const einheitJahre = meta[1] === 'J.';
  const stufe = (d: number) => setzen(Math.min(max, Math.max(min, Math.round(naechster(d) * 1000) / 1000)));
  return { z, art, feld, meta, wert: wert as number, auto, min, max, setzen, stufe };
}

export function Feld({ pfad, hinweis, label }: { pfad: string; hinweis?: ReactNode; label?: string }) {
  const { plan } = useApp();
  const { z, art, feld, meta, wert, auto, min, max, setzen, stufe } = useFeld(pfad);
  const [la, einheit, , , , info] = meta;
  const text = label ?? la;
  const id = idVon(pfad);
  const nullbar =
    NULLBAR.includes(feld) ||
    (z === 'P' && (feld === 'ab' || feld === 'rendite')) ||
    (art === 'einnahme' && feld === 'bis');
  const roh = lies(plan, pfad);
  const aktuell = z !== 'aktuell' && z !== 'P' ? lies(plan, `aktuell${pfad.slice(z.length)}`) : undefined;
  const neu = z !== 'aktuell' && z !== 'P' && JSON.stringify(aktuell ?? null) !== JSON.stringify(roh ?? null);
  const t = pfad.split('.');
  const geschaetzt =
    z === 'aktuell' && t[1] === 'post' && plan.vorsorgen.find(v => v.id === t[2])?.geschaetzt.includes(t[3]!);
  const standard = z === 'aktuell' || z === 'P' ? startwert(art, feld) : undefined;
  const krumm = einheit === 'J.' && !Number.isInteger(wert);
  return (
    <div className={`fe${neu ? ' neu' : ''}`}>
      <span className="la">
        <Beschriftung id={id} text={text} info={info} />
        {geschaetzt && <span className="tag">geschätzt</span>}
        {neu && (
          <small className="neu">
            Aktuell {aktuell == null ? 'automatisch' : `${nf(aktuell as number, 2)} ${einheit}`}
          </small>
        )}
        {nullbar && roh != null ? (
          <small>
            <button type="button" onClick={() => setzen(null)}>
              wieder automatisch
            </button>
          </small>
        ) : (
          (auto || hinweis) && <small>{auto || hinweis}</small>
        )}
        {krumm && <small>das sind {dauer(wert)}</small>}
        {standard != null &&
          !geschaetzt &&
          (wert !== standard ? (
            <small>
              <button
                type="button"
                aria-label={`${text} zurück auf ${nf(standard, 2)} ${einheit}`}
                onClick={() => setzen(standard)}
              >
                zurück auf {nf(standard, 2)} {einheit}
              </button>
            </small>
          ) : (
            plan.einstellungen.experte && <small>Startwert</small>
          ))}
      </span>
      <span className="st">
        <button type="button" onClick={() => stufe(-1)} aria-label={`${text} weniger`}>
          −
        </button>
        <Eingabe
          id={id}
          aria-label={text}
          inputMode="decimal"
          autoComplete="off"
          wert={JAHRESZAHL.includes(feld) ? String(wert) : nf(wert, 2).replace('−', '-')}
          fertig={s => {
            const x = zahl(s, min, max);
            if (x != null) setzen(x);
          }}
        />
        <em>{einheit}</em>
        <button type="button" onClick={() => stufe(1)} aria-label={`${text} mehr`}>
          +
        </button>
      </span>
    </div>
  );
}

export function Wahl({
  pfad,
  label,
  liste,
  info,
}: {
  pfad: string;
  label: string;
  liste: readonly (readonly [string, string])[];
  info?: string;
}) {
  const { plan, aendere } = useApp();
  const z = pfad.split('.')[0]!;
  const id = idVon(pfad);
  const wert = lies(plan, pfad);
  const neu = z !== 'aktuell' && z !== 'P' && lies(plan, `aktuell${pfad.slice(z.length)}`) !== wert;
  return (
    <div className={`fe${neu ? ' neu' : ''}`}>
      <span className="la">
        <Beschriftung id={id} text={label} info={info} />
      </span>
      <select
        id={id}
        aria-label={label}
        value={String(wert ?? '')}
        onChange={e => {
          const v = e.target.value;
          aendere(p => setze(p, pfad, typeof wert === 'number' ? +v : typeof wert === 'boolean' ? v === 'true' : v));
        }}
      >
        {liste.map(([k, n]) => (
          <option key={k} value={k}>
            {n}
          </option>
        ))}
      </select>
    </div>
  );
}

// Ohne „setzen“ ist das Feld ein Ja/Nein, sonst sagt „setzen“, welcher Wert beim Umschalten hineinkommt
export function Schalter({
  pfad,
  label,
  info,
  dabei,
  wert,
  setzen,
}: {
  pfad: string;
  label: string;
  info?: string;
  dabei?: (p: Plan, an: boolean) => void;
  wert?: boolean;
  setzen?: (an: boolean) => unknown;
}) {
  const { plan, aendere } = useApp();
  const an = wert ?? !!lies(plan, pfad);
  return (
    <div className="fe">
      <span className="la">
        <span>{label}</span>
        <InfoKnopf k={info} />
      </span>
      <button
        type="button"
        className="sc2"
        role="switch"
        aria-checked={an}
        aria-label={label}
        onClick={() =>
          aendere(p => {
            setze(p, pfad, setzen ? setzen(!an) : !an);
            dabei?.(p, !an);
          })
        }
      />
    </div>
  );
}

export function Datum({ pfad, label, hinweis }: { pfad: string; label: string; hinweis?: ReactNode }) {
  const { plan, aendere, heute } = useApp();
  const id = idVon(pfad);
  const wert = (lies(plan, pfad) as string | null) ?? '';
  return (
    <div className="fe">
      <span className="la">
        <label htmlFor={id}>{label}</label>
        {hinweis && <small>{hinweis}</small>}
      </span>
      <Eingabe
        id={id}
        type="date"
        max={heute}
        wert={wert}
        fertig={v => {
          if (v && v <= heute && v > '1930') aendere(p => setze(p, pfad, v));
        }}
      />
    </div>
  );
}
