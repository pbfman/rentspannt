// Eine Simulation einstellen: Vorsorge, Annahmen, Ereignisse und Entnahme, jeweils nur als Abweichung von „Aktuell“
import { raeumeEreignisse } from '../../daten/ereignisse';
import { istLeer, type Vorsorge, type Welt } from '../../daten/modell';
import { Abschnitt, Icon, InfoKnopf, Klappe } from '../bausteine/Basis';
import { Feld } from '../bausteine/Feld';
import { eur, jm } from '../format';
import { beitragVon, entnahmeName, simName, stilS } from '../namen';
import { alleVon, setze } from '../pfade';
import { useApp } from '../zustand';
import { Ereignisse } from './Ereignisse';
import { Felder } from './Felder';
import { Waehler } from './Waehler';
import { Vorschlaege } from './gemeinsam';

function Karte({ z, v }: { z: Welt; v: Vorsorge }) {
  const { plan, ui, zeige, aendere, melde } = useApp();
  const s = plan.simulationen.find(x => x.id === z)!;
  const offen = !!ui.offen[`p${v.id}`];
  const nurSim = s.dazu.some(x => x.id === v.id);
  const an = !v.aus;
  const neu = nurSim || !!s.vorsorgen[v.id];
  const kurz =
    v.art === 'gesetzlich'
      ? `${eur(v.rente)} laut Rentenbrief, ab ${jm(v.beginn)}`
      : `${eur(beitragVon(v))} im Monat, ab ${jm(v.beginn)}`;
  const auf = () => zeige(u => ({ offen: { ...u.offen, [`p${v.id}`]: !offen } }));
  return (
    <div className={`ka${neu ? ' neu' : ''}`}>
      <div className="kh">
        <button type="button" aria-expanded={offen} onClick={auf}>
          <b>{v.name}</b>
          <br />
          <span className="s">
            {nurSim ? 'nur simuliert, ' : ''}
            {an ? kurz : 'ausgeblendet'}
          </span>
        </button>
        <button
          type="button"
          className="sc2"
          role="switch"
          aria-checked={an}
          aria-label={`${v.name} mitrechnen`}
          onClick={() => aendere(p => setze(p, `${z}.post.${v.id}.aus`, an))}
        />
        <button type="button" className="pf" aria-label={`Details ${v.name}`} aria-expanded={offen} onClick={auf}>
          {offen ? '▴' : '▾'}
        </button>
      </div>
      {offen && (
        <div className="in">
          <div className="ang">
            <Felder z={z} v={v} />
          </div>
          {nurSim && (
            <button
              type="button"
              className="tx"
              onClick={() => {
                const alt = structuredClone(s);
                aendere(p => {
                  const x = p.simulationen.find(q => q.id === z)!;
                  x.dazu = x.dazu.filter(q => q.id !== v.id);
                  delete x.vorsorgen[v.id];
                  raeumeEreignisse(p);
                });
                melde('Aus der Simulation genommen.', 'Rückgängig', () =>
                  aendere(p => {
                    p.simulationen = p.simulationen.map(q => (q.id === z ? alt : q));
                  }),
                );
              }}
            >
              <Icon name="weg" />
              Aus der Simulation nehmen
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Welches Entnahme-Szenario diese Simulation rechnet. Wie überall in der Simulation: „wie Aktuell“, bis man etwas ändert.
function EntnahmeWahl({ z }: { z: Welt }) {
  const { plan, ui, aendere, zeige } = useApp();
  const s = plan.simulationen.find(x => x.id === z)!;
  const hier = plan.entnahmen.find(e => e.id === ui.entnahme)!;
  const id = `sz-${z}`;
  if (!alleVon(plan, z).some(v => v.art === 'depot' && !v.aus)) return null;
  return (
    <Klappe k="se" titel="Entnahme aus dem Depot">
      {plan.entnahmen.length > 1 ? (
        <div className={`fe breitwahl${s.entnahme !== undefined ? ' neu' : ''}`}>
          <span className="la">
            <label htmlFor={id}>Szenario</label>
          </span>
          <select
            id={id}
            value={s.entnahme ?? ''}
            onChange={e => {
              const v = e.target.value;
              aendere(p => {
                const q = p.simulationen.find(x => x.id === z)!;
                if (v) q.entnahme = +v;
                else delete q.entnahme;
              });
            }}
          >
            <option value="">
              wie Aktuell ({hier.id}: {entnahmeName(hier)})
            </option>
            {plan.entnahmen.map(e => (
              <option key={e.id} value={e.id}>
                {e.id}: {entnahmeName(e)}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="s">
          Rechnet wie „Aktuell“: {entnahmeName(hier)}. Ein zweites Szenario legst du unter „Entnahme“ an, dann kannst du
          es hier auswählen.
        </p>
      )}
      <button
        type="button"
        className="tx"
        onClick={() => zeige({ tab: 'ent', stack: [], entT: 'e', basis: z, entnahme: ui.entnahme })}
      >
        Szenarien ansehen und ändern
      </button>
    </Klappe>
  );
}

export function SimEinstellen({ breit }: { breit: boolean }) {
  const { plan, ui, setBlatt, zeige } = useApp();
  const z = ui.sim;
  const s = plan.simulationen.find(x => x.id === z)!;
  return (
    <>
      <Waehler k="S" stil={stilS(z)} titel={`Simulation ${z}`} name={simName(plan, s)} />
      {istLeer(s) && !breit && (
        <Abschnitt titel="Womit möchtest du anfangen?">
          <p className="s">Netto im Monat, wenn du nur das änderst.</p>
          <Vorschlaege />
        </Abschnitt>
      )}
      <Klappe k="sp" titel="Deine Vorsorge">
        <p className="s">
          Aufklappen und ändern. Gestrichelt heißt: anders als aktuell. <InfoKnopf k="sim" />
        </p>
        {alleVon(plan, z).map(v => (
          <Karte key={v.id} z={z} v={v} />
        ))}
        <button type="button" className="bt v d" onClick={() => setBlatt({ t: 'posten', k: z })}>
          + Vorsorge dazustellen
        </button>
      </Klappe>
      <Klappe k="sa" titel="Arbeit und Annahmen">
        <Feld pfad={`${z}.ich.arbeitBis`} />
        <Feld pfad={`${z}.ich.brutto`} />
        <Feld pfad={`${z}.ich.inflation`} />
      </Klappe>
      <Klappe k="sv" titel="Ereignisse">
        <Ereignisse z={z} />
      </Klappe>
      <EntnahmeWahl z={z} />
      <section className="ab">
        <button type="button" className="lk" onClick={() => zeige(u => ({ stack: [...u.stack, { p: 'best' }] }))}>
          <span>
            Beste Aufteilung finden
            <br />
            <span className="s">Depot, AVD und betriebliche Altersvorsorge automatisch verteilen</span>
          </span>
        </button>
      </section>
    </>
  );
}
