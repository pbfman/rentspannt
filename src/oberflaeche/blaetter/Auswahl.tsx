// Simulation oder Entnahme-Szenario wählen, umbenennen, kopieren, löschen. b.k: „S“ für Simulationen, „P“ für Szenarien.
import { useState } from 'react';
import { leereSimulation, MAX_PLAENE, type Plan } from '../../daten/modell';
import { platzFuerSim } from '../aktionen';
import { Blatt, Icon, Muster } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { e10 } from '../format';
import { entnahmeName, simName, stilP, stilS, type Stil } from '../namen';
import { useApp, useErgebnisse, useKk } from '../zustand';
import { useNeueSimulation, useNeuesSzenario } from './Neu';

export const WaehlenBlatt = ({ b, zu }: BlattProps) =>
  b.k === 'S' ? <SimWaehlen zu={zu} /> : <SzenarioWaehlen zu={zu} />;

function Zeile(props: { an: boolean; stil: Stil; name: string; betrag: number | null; waehle: () => void }) {
  return (
    <button type="button" className="ra" role="radio" aria-checked={props.an} onClick={props.waehle}>
      <Muster s={props.stil} />
      <span>{props.name}</span>
      <b>{props.betrag == null ? '–' : e10(props.betrag)}</b>
    </button>
  );
}

function SimWaehlen({ zu }: { zu: () => void }) {
  const { plan, ui, zeige, setBlatt, melde } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  return (
    <Blatt titel="Simulation wählen" zu={zu}>
      <div className="lg" role="radiogroup">
        {plan.simulationen.map(s => (
          <Zeile
            key={s.id}
            an={s.id === ui.sim}
            stil={stilS(s.id)}
            name={`${s.id}: ${simName(plan, s)}`}
            betrag={kk(ergebnis(s.id).nettoImMonat, ergebnis(s.id).preisindex)}
            waehle={() => {
              zeige({ sim: s.id });
              zu();
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="bt d v"
        onClick={() =>
          platzFuerSim(plan) ? setBlatt({ t: 'simneu' }) : melde(`Mehr als ${MAX_PLAENE} Simulationen gehen nicht.`)
        }
      >
        + Neue Simulation
      </button>
    </Blatt>
  );
}

function SzenarioWaehlen({ zu }: { zu: () => void }) {
  const { plan, ui, zeige, setBlatt } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  return (
    <Blatt titel="Szenario wählen" zu={zu}>
      <div className="lg" role="radiogroup">
        {plan.entnahmen.map(s => {
          const e = ergebnis(ui.basis, s.id).entnahme;
          return (
            <Zeile
              key={s.id}
              an={s.id === ui.entnahme}
              stil={stilP(s.id)}
              name={`${s.id}: ${entnahmeName(s)}`}
              betrag={e ? kk(e.monatNetto, e.preisindex) : null}
              waehle={() => {
                zeige({ entnahme: s.id });
                zu();
              }}
            />
          );
        })}
      </div>
      <button type="button" className="bt d v" onClick={() => setBlatt({ t: 'planneu' })}>
        + Neues Szenario
      </button>
    </Blatt>
  );
}

function Punkt({ icon, text, rot, tun }: { icon: string; text: string; rot?: boolean; tun: () => void }) {
  return (
    <button type="button" className={`mz${rot ? ' lo' : ''}`} onClick={tun}>
      <Icon name={icon} />
      {text}
    </button>
  );
}

export function MenueBlatt({ b, zu }: BlattProps) {
  const { plan, ui, aendere, ersetze, setBlatt, melde } = useApp();
  const neueSimulation = useNeueSimulation(zu);
  const neuesSzenario = useNeuesSzenario(zu);
  const istSim = b.k === 'S';
  const mitRueckweg = (text: string, f: (p: Plan) => void) => {
    aendere(f);
    zu();
    melde(text, 'Rückgängig', () => ersetze(plan));
  };
  const loesche = () =>
    istSim
      ? mitRueckweg('Simulation gelöscht.', p => {
          p.simulationen = p.simulationen.filter(s => s.id !== ui.sim);
        })
      : mitRueckweg('Szenario gelöscht.', p => {
          p.entnahmen = p.entnahmen.filter(e => e.id !== ui.entnahme);
          for (const s of p.simulationen) if (s.entnahme === ui.entnahme) delete s.entnahme;
        });
  return (
    <Blatt titel={istSim ? `Simulation ${ui.sim}` : `Szenario ${ui.entnahme}`} zu={zu}>
      <div>
        <Punkt icon="stift" text="Umbenennen" tun={() => setBlatt({ t: 'name', k: b.k })} />
        <Punkt
          icon="kopie"
          text="Kopie anlegen"
          tun={() =>
            istSim
              ? neueSimulation({ ...plan.simulationen.find(s => s.id === ui.sim)!, name: undefined })
              : neuesSzenario('kopie')
          }
        />
        {istSim && (
          <Punkt
            icon="reset"
            text="Alle Änderungen verwerfen"
            tun={() =>
              mitRueckweg('Änderungen verworfen.', p => {
                p.simulationen = p.simulationen.map(s => (s.id === ui.sim ? leereSimulation(s.id) : s));
              })
            }
          />
        )}
        {(istSim ? plan.simulationen : plan.entnahmen).length > 1 && (
          <Punkt icon="weg" text="Löschen" rot tun={loesche} />
        )}
      </div>
    </Blatt>
  );
}

export function NameBlatt({ b, zu }: BlattProps) {
  const { plan, ui, aendere } = useApp();
  const sim = plan.simulationen.find(s => s.id === ui.sim)!;
  const szenario = plan.entnahmen.find(e => e.id === ui.entnahme)!;
  const istSim = b.k === 'S';
  const [name, setName] = useState((istSim ? sim : szenario).name ?? '');
  const speichern = () => {
    aendere(p => {
      const ziel = istSim ? p.simulationen.find(s => s.id === sim.id) : p.entnahmen.find(e => e.id === szenario.id);
      ziel!.name = name.trim().slice(0, 40) || undefined;
    });
    zu();
  };
  return (
    <Blatt titel="Umbenennen" zu={zu}>
      <label htmlFor="nm">Name</label>
      <div className="gr">
        <input
          id="nm"
          maxLength={40}
          value={name}
          placeholder={
            istSim ? simName(plan, { ...sim, name: undefined }) : entnahmeName({ ...szenario, name: undefined })
          }
          onChange={e => setName(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            e.preventDefault(); // sonst löst die Taste den Knopf aus, der nach dem Schließen den Fokus bekommt
            speichern();
          }}
        />
      </div>
      <p className="s">Ohne Namen beschreibt die App selbst, was anders ist.</p>
      <button type="button" className="bt h v" onClick={speichern}>
        Speichern
      </button>
    </Blatt>
  );
}
