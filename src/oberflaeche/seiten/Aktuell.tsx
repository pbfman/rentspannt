// „Aktuell“: alles, was wirklich da ist, und die Detailseite je Vorsorge
import { alterAm } from '../../rechnung';
import { Abschnitt, Auf, InfoKnopf } from '../bausteine/Basis';
import { FARBE, STATUS } from '../felder';
import { e10, eur, jm, nf } from '../format';
import { beitragVon } from '../namen';
import { useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { Abgleich } from './Abgleich';
import { Auszahlwege, Dreifach, LohntSich, RiesterWege, Wirkung } from './Entscheidung';
import { useGeschaetzt } from './Geschaetzt';
import { Leer } from './Leer';
import { LokalHinweis } from './Lokal';
import { Felder } from './Felder';
import { useStandJetzt } from './Stand';
import { Rechenweg } from './Rechenweg';
import { SicherKnopf } from './Sicherung';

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
                  : v.art === 'riester' && v.verwendung === 'uebertragen'
                    ? 'wird ins AVD übertragen'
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
      {plan.vorsorgen.some(v => v.art === 'riester' && v.verwendung === 'behalten') &&
        plan.vorsorgen.some(v => v.art === 'avd') && (
          <p className="warn">
            Mit dem AVD gilt auch für deinen Riester-Vertrag die neue Förderung, endgültig.{' '}
            <InfoKnopf k="riesterWarnung" />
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
      {!x && v.art === 'riester' && v.verwendung === 'uebertragen' && !v.aus && (
        <p>Dieses Guthaben zählt bei deinem Altersvorsorgedepot mit.</p>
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
      {v.art === 'riester' && !!v.staende.at(-1)?.betrag && e.alterHeute < v.beginn && (
        <Abschnitt titel="Was lohnt sich mehr?" klasse="fragen">
          <Auf
            k={`ri${id}`}
            art="frage"
            icon="frage"
            titel="Ruhen lassen oder übertragen?"
            unter="Was dein Guthaben hier bringt und was im AVD"
          >
            {() => <RiesterWege id={id} />}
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
