// Ereignisse: Was sich ab einem bestimmten Alter ändert. In „Aktuell“ steht, was schon feststeht, in einer Simulation das „Was wäre, wenn“.
import { brauchtVertrag, passendeVertraege, raeumeEreignisse } from '../../daten/ereignisse';
import { neueId, type Ereignis, type Plan, type Welt } from '../../daten/modell';
import { alterAm } from '../../rechnung';
import { Icon } from '../bausteine/Basis';
import { nf } from '../format';
import { ereignisText, EREIGNIS } from '../namen';
import { alleVon } from '../pfade';
import { useApp } from '../zustand';

const ARTEN = Object.keys(EREIGNIS) as Ereignis['art'][];
const EINHEIT: Record<Ereignis['art'], string> = {
  arbeitszeit: '%',
  gehalt: '%',
  sparrate: '€',
  einmalzahlung: '€',
  ruhen: '',
};
const START: Record<Ereignis['art'], number> = {
  arbeitszeit: 80,
  gehalt: 10,
  sparrate: 200,
  einmalzahlung: 5000,
  ruhen: 0,
};
const FRAGE: Record<Ereignis['art'], string> = {
  arbeitszeit: 'Neue Arbeitszeit',
  gehalt: 'Mehr oder weniger Gehalt',
  sparrate: 'Neuer Beitrag im Monat',
  einmalzahlung: 'Betrag',
  ruhen: '',
};

export function Ereignisse({ z }: { z: Welt }) {
  const { plan, heute, aendere, melde, ersetze } = useApp();
  const H = z === 'aktuell';
  const alter = alterAm(plan.ich.geburtsdatum, heute);
  const sim = plan.simulationen.find(s => s.id === z);
  const vertraege = alleVon(plan, z);
  const eigene = H ? plan.ich.ereignisse : (sim?.ereignisseDazu ?? []);
  // Die Liste, die hier geändert wird: die von „Aktuell“ oder die eigene der Simulation
  const inListe = (f: (l: Ereignis[]) => Ereignis[]) =>
    aendere((p: Plan) => {
      if (H) p.ich.ereignisse = f(p.ich.ereignisse);
      else {
        const s = p.simulationen.find(x => x.id === z)!;
        s.ereignisseDazu = f(s.ereignisseDazu ?? []);
      }
      raeumeEreignisse(p);
    });
  const eines = (id: string, neu: Partial<Ereignis>) => inListe(l => l.map(e => (e.id === id ? { ...e, ...neu } : e)));
  const dazu = (art: Ereignis['art']) => {
    const passt = passendeVertraege(
      art,
      vertraege.filter(v => !v.aus),
    );
    inListe(l => [
      ...l,
      {
        id: neueId('e'),
        art,
        ab: Math.min(90, alter + 5),
        wert: START[art],
        an: true,
        ...(brauchtVertrag(art) ? { vorsorge: (passt.find(v => v.art === 'depot') ?? passt[0])!.id } : {}),
      },
    ]);
  };
  const umschalten = (e: Ereignis, an: boolean) =>
    aendere(p => {
      const s = p.simulationen.find(x => x.id === z)!;
      s.ereignisAn = { ...s.ereignisAn, [e.id]: !an };
      raeumeEreignisse(p);
    });
  return (
    <>
      <p className="s">
        {H
          ? 'Was schon feststeht und sich ab einem bestimmten Alter ändert. Ausprobieren kannst du in der Simulation.'
          : 'Was wäre, wenn? Neue Ereignisse gelten nur in dieser Simulation.'}
      </p>
      {!H &&
        plan.ich.ereignisse.map(echt => {
          const an = sim?.ereignisAn?.[echt.id] ?? echt.an;
          return (
            <div className={`fe${an !== echt.an ? ' neu' : ''}`} key={echt.id}>
              <span className="la">
                {ereignisText(echt, plan.vorsorgen)}
                <small>aus „Aktuell“{echt.ab < alter ? ', liegt in der Vergangenheit' : ''}</small>
                {an !== echt.an && <small className="neu">Aktuell {echt.an ? 'eingeschaltet' : 'ausgeschaltet'}</small>}
              </span>
              <button
                type="button"
                className="sc2"
                role="switch"
                aria-checked={an}
                aria-label={`${EREIGNIS[echt.art]} ab ${echt.ab} in Simulation ${z}`}
                onClick={() => umschalten(echt, an)}
              />
            </div>
          );
        })}
      {eigene.map(e => {
        const passt = passendeVertraege(e.art, vertraege);
        const wahl = vertraege.filter(v => passt.includes(v) || v.id === e.vorsorge);
        const v = vertraege.find(x => x.id === e.vorsorge);
        const name = EREIGNIS[e.art];
        return (
          <div className={`ka ev${H ? '' : ' neu'}${e.an ? '' : ' aus'}`} key={e.id}>
            <div className="row">
              <b>{name}</b>
              <button
                type="button"
                className="sc2"
                role="switch"
                aria-checked={e.an}
                aria-label={`${name} mitrechnen`}
                onClick={() => eines(e.id, { an: !e.an })}
              />
            </div>
            {e.vorsorge !== undefined && (
              <div className="fe">
                <label className="la" htmlFor={`ev${e.id}`}>
                  Betrifft
                </label>
                <select id={`ev${e.id}`} value={e.vorsorge} onChange={x => eines(e.id, { vorsorge: x.target.value })}>
                  {wahl.map(x => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <ZahlZeile
              name={name}
              label={e.art === 'einmalzahlung' ? 'Im Alter von' : 'Ab Alter'}
              einheit="J."
              wert={e.ab}
              min={alter}
              max={90}
              schritt={1}
              setze={x => eines(e.id, { ab: Math.round(x) })}
            />
            {e.art !== 'ruhen' && (
              <ZahlZeile
                name={name}
                label={FRAGE[e.art]}
                hinweis={e.art === 'sparrate' && v?.art === 'betrieblich' ? 'zusammen mit dem Zuschuss' : undefined}
                einheit={EINHEIT[e.art]}
                wert={e.wert}
                min={e.art === 'gehalt' ? -90 : 0}
                max={e.art === 'arbeitszeit' ? 100 : e.art === 'gehalt' ? 500 : 1e6}
                schritt={e.art === 'einmalzahlung' ? 1000 : e.art === 'sparrate' ? 10 : 5}
                setze={x => eines(e.id, { wert: x })}
              />
            )}
            {e.ab < alter && (
              <p className="s">
                Liegt in der Vergangenheit und zählt nicht mehr. Trag neue Werte bei der Vorsorge oder unter „Über mich“
                ein.
              </p>
            )}
            {!passt.includes(v!) && e.vorsorge !== undefined && (
              <p className="s">Wirkt hier nicht, weil in diesen Vertrag gerade nichts eingezahlt wird.</p>
            )}
            <button
              type="button"
              className="tx"
              onClick={() => {
                const alt = plan;
                inListe(l => l.filter(x => x.id !== e.id));
                melde('Ereignis gelöscht.', 'Rückgängig', () => ersetze(alt));
              }}
            >
              <Icon name="weg" />
              Löschen
            </button>
          </div>
        );
      })}
      <select
        aria-label="Ereignis hinzufügen"
        value=""
        onChange={e => {
          if (e.target.value) dazu(e.target.value as Ereignis['art']);
        }}
      >
        <option value="">+ Ereignis hinzufügen</option>
        {ARTEN.filter(
          a =>
            !brauchtVertrag(a) ||
            passendeVertraege(
              a,
              vertraege.filter(v => !v.aus),
            ).length,
        ).map(a => (
          <option key={a} value={a}>
            {EREIGNIS[a]}
          </option>
        ))}
      </select>
      {eigene.length > 0 && <p className="s">Ein Alter zählt ab Januar des Jahres, in dem du so alt wirst.</p>}
    </>
  );
}

function ZahlZeile({
  name,
  label,
  hinweis,
  einheit,
  wert,
  min,
  max,
  schritt,
  setze,
}: {
  name: string;
  label: string;
  hinweis?: string;
  einheit: string;
  wert: number;
  min: number;
  max: number;
  schritt: number;
  setze: (x: number) => void;
}) {
  const klemm = (x: number) => Math.min(max, Math.max(min, x));
  const voll = `${name}: ${label}`;
  const text = nf(wert, 2).replace('−', '-');
  return (
    <div className="fe">
      <span className="la">
        {label}
        {hinweis && <small>{hinweis}</small>}
      </span>
      <span className="st">
        <button type="button" aria-label={`${voll} weniger`} onClick={() => setze(klemm(wert - schritt))}>
          −
        </button>
        <input
          aria-label={voll}
          inputMode="decimal"
          key={wert}
          defaultValue={text}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          onBlur={e => {
            const x = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.'));
            if (Number.isFinite(x)) {
              const k = klemm(x);
              if (k !== wert) return setze(k);
            }
            e.target.value = text;
          }}
        />
        <em>{einheit}</em>
        <button type="button" aria-label={`${voll} mehr`} onClick={() => setze(klemm(wert + schritt))}>
          +
        </button>
      </span>
    </div>
  );
}
