// Angaben zur Person, die für Steuer, Krankenkasse und Rente zählen
import { BUNDESLAENDER } from '../../daten/modell';
import { alterAm, beginnMonat, grenzenVon, nettoHeute } from '../../rechnung';
import { Abschnitt, InfoKnopf } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { STATUS } from '../felder';
import { e10, jm, monatName } from '../format';
import { useApp } from '../zustand';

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
            info="kvAlter"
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
