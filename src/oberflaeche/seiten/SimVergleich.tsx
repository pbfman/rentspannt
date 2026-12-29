// „Aktuell“ und bis zu fünf Simulationen nebeneinander
import {
  istLeer,
  MAX_PLAENE,
  MAX_ZEIGEN,
  type Entnahme,
  type SimId,
  type Simulation,
  type Vorsorge,
  type Welt,
} from '../../daten/modell';
import { gleichmaessig, type Ergebnis, type Jahr, type Spanne } from '../../rechnung';
import { Abschnitt, InfoKnopf, Mehr, Muster } from '../bausteine/Basis';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { FARBE, LANG } from '../felder';
import { e10, e1k, nf, r10 } from '../format';
import { entnahmeName, simName, stilS, type Stil } from '../namen';
import { alleVon } from '../pfade';
import { szenarioVon, useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { Balken } from './Balken';
import { ABZUG_TEXT, AbzugTabelle, PlanEnde, SzenarioWahl, Vorschlaege } from './gemeinsam';

// Alles, was die Abschnitte über „Aktuell“ oder eine Simulation wissen müssen
interface Spalte {
  welt: Welt;
  name: string; // „Aktuell“, „A“, „B“ …
  titel: string; // „A: AVD 150 € dazu“
  stil: Stil;
  e: Ergebnis;
  spanne: Spanne | undefined; // fehlt, solange die Börsenverläufe gerechnet werden
  szenario: Entnahme;
}
interface Spalten {
  spalten: Spalte[];
}

export function SimVergleich({ breit }: { breit: boolean }) {
  const { plan, ui } = useApp();
  const ergebnis = useErgebnisse();
  const belegt = plan.simulationen.filter(s => !istLeer(s));
  const gezeigt = (ui.zeigS.length ? ui.zeigS : belegt.map(s => s.id))
    .filter(id => belegt.some(s => s.id === id))
    .slice(0, MAX_ZEIGEN);
  const welten: Welt[] = ['aktuell', ...gezeigt];
  const spannen = useSpannen(welten);
  if (!belegt.length) return <NochNichts breit={breit} />;

  const spalten = welten.map((welt): Spalte => {
    const name = welt === 'aktuell' ? 'Aktuell' : welt;
    const sim = plan.simulationen.find(s => s.id === welt);
    return {
      welt,
      name,
      titel: sim ? `${name}: ${simName(plan, sim)}` : name,
      stil: stilS(welt),
      e: ergebnis(welt),
      spanne: spannen[welt],
      szenario: plan.entnahmen.find(e => e.id === szenarioVon(plan, welt, ui.entnahme))!,
    };
  });
  return (
    <>
      <Auswahl breit={breit} belegt={belegt} gezeigt={gezeigt} />
      <Netto spalten={spalten} />
      <Abzuege spalten={spalten} />
      <Boerse spalten={spalten} />
      <Einkommen spalten={spalten} />
      <Kapital spalten={spalten} />
      <Depot spalten={spalten} />
    </>
  );
}

function NochNichts({ breit }: { breit: boolean }) {
  return (
    <>
      <section className="ab oz">
        <h2>Noch nichts zu vergleichen</h2>
        <p>
          {breit
            ? 'Ändere links etwas oder nimm einen Vorschlag. Das Ergebnis erscheint sofort hier.'
            : 'Lege eine Simulation an. Dann siehst du sie hier neben deinem aktuellen Stand.'}
        </p>
      </section>
      <Abschnitt titel="Zum Beispiel">
        <Vorschlaege />
      </Abschnitt>
    </>
  );
}

function Auswahl({ breit, belegt, gezeigt }: { breit: boolean; belegt: Simulation[]; gezeigt: SimId[] }) {
  const { plan, zeige, melde } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const netto = (welt: Welt) => e10(kk(ergebnis(welt).nettoImMonat, ergebnis(welt).preisindex));
  const umschalten = (id: SimId) => {
    if (gezeigt.includes(id)) return zeige({ zeigS: gezeigt.filter(x => x !== id) });
    if (gezeigt.length >= MAX_ZEIGEN) return melde(`Bis zu ${MAX_ZEIGEN} nebeneinander. Blende zuerst eine Linie aus.`);
    zeige({ zeigS: [...gezeigt, id].sort() });
  };
  return (
    <section className="ab oz">
      {breit && <h2>Aktuell und Simulationen im Vergleich</h2>}
      <div className="lg">
        <button type="button" role="checkbox" aria-checked="true" disabled>
          <Muster s={stilS('aktuell')} />
          <span>Aktuell</span>
          <b>{netto('aktuell')}</b>
        </button>
        {belegt.map(s => (
          <button
            type="button"
            role="checkbox"
            key={s.id}
            aria-checked={gezeigt.includes(s.id)}
            onClick={() => umschalten(s.id)}
          >
            <Muster s={stilS(s.id)} />
            <span>
              {s.id}: {simName(plan, s)}
            </span>
            <b>{netto(s.id)}</b>
          </button>
        ))}
      </div>
      <SzenarioWahl id="szsim" />
      <p className="s">
        {plan.simulationen.length} von {MAX_PLAENE} Simulationen angelegt, bis zu {MAX_ZEIGEN} zeigen wir nebeneinander.
      </p>
    </section>
  );
}

function Netto({ spalten }: Spalten) {
  const kk = useKk();
  const alter = new Set(spalten.map(s => s.e.vollAlter));
  const arten = [...new Set(spalten.flatMap(s => s.e.posten.map(p => p.art)))];
  // Alle Balken mit demselben Maßstab, in heutiger Kaufkraft
  const real = (s: Spalte, x: number) => x / s.e.preisindex;
  const laenge = Math.max(...spalten.flatMap(s => [real(s, s.e.wunsch), real(s, s.e.nettoImMonat)])) * 1.03;
  return (
    <Abschnitt titel="Netto im Monat">
      <p className="s">
        Im ersten Jahr, in dem alles läuft:{' '}
        {alter.size < 2
          ? `mit ${spalten[0]!.e.vollAlter}`
          : spalten.map(s => `${s.name} mit ${s.e.vollAlter}`).join(', ')}
        .
      </p>
      {spalten.map(s => (
        <div className="vb" key={s.welt}>
          <span>
            <Muster s={s.stil} />
            <span className="s">{s.name}</span>
          </span>
          <Balken
            posten={s.e.posten.map(p => ({ ...p, netto: real(s, p.netto) }))}
            mx={laenge}
            wunsch={real(s, s.e.wunsch)}
          />
          <b>{e10(kk(s.e.nettoImMonat, s.e.preisindex))}</b>
        </div>
      ))}
      <Legende liste={arten.map(a => ({ n: LANG[a]!, f: FARBE[a]! }))} />
      <Gleichmaessig spalten={spalten} />
    </Abschnitt>
  );
}

// Ein Auszahlplan beginnt niedrig und steigt. Dann ist das erste Jahr allein kein fairer Vergleich.
const steigt = (v: Vorsorge) =>
  !v.aus && ((v.art === 'avd' && v.auszahlung === 'plan') || (v.art === 'riester' && v.verwendung === 'uebertragen'));

function Gleichmaessig({ spalten }: Spalten) {
  const { plan, ui, heute } = useApp();
  if (!spalten.some(s => alleVon(plan, s.welt).some(steigt))) return null;
  const werte = spalten.map(s => ({ s, ...gleichmaessig(plan, s.welt, ui.entnahme, heute) }));
  return (
    <div className="kl">
      <div className="ti">
        <b>Gleichmäßig verteilt bis {werte[0]!.bis}</b>
        <InfoKnopf k="gleich" />
      </div>
      <p className="s">
        Oben steht das erste Jahr. Das Altersvorsorgedepot zahlt anfangs wenig und jedes Jahr mehr. Fairer vergleichst
        du so, in heutiger Kaufkraft:
      </p>
      {werte.map(({ s, netto }) => (
        <div className="row" key={s.welt}>
          <span className="ti">
            <Muster s={s.stil} />
            {s.name}
          </span>
          <b>{e10(netto)}</b>
        </div>
      ))}
    </div>
  );
}

function Abzuege({ spalten }: Spalten) {
  const kk = useKk();
  // In ganzen Euro, damit die Spalten aufgehen
  const euro = (s: Spalte, x: number) => Math.round(kk(x, s.e.preisindex));
  const aktuell = euro(spalten[0]!, spalten[0]!.e.nettoImMonat);
  const zeile = (name: string, wert: (s: Spalte) => string, klasse?: string) => (
    <tr className={klasse}>
      <td>{name}</td>
      {spalten.map(s => (
        <td key={s.welt}>{wert(s)}</td>
      ))}
    </tr>
  );
  return (
    <Abschnitt titel="Was davon abgeht">
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th>€ im Monat</th>
              {spalten.map(s => (
                <th key={s.welt}>
                  <Muster s={s.stil} />
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zeile('Vor Abzügen', s => nf(euro(s, s.e.bruttoImMonat)))}
            {zeile('Steuern', s => nf(euro(s, -s.e.steuer)))}
            {zeile('Kranken- und Pflegekasse', s => nf(euro(s, -s.e.krankenkasse)))}
            {zeile('Netto', s => nf(euro(s, s.e.nettoImMonat)), 'su')}
            {spalten.length > 1 &&
              zeile('Gegenüber aktuell', s => {
                const mehr = euro(s, s.e.nettoImMonat) - aktuell;
                return s.welt === 'aktuell' ? '–' : `${mehr > 0 ? '+' : ''}${nf(mehr)}`;
              })}
          </tbody>
        </table>
      </div>
      <Mehr k="abzs" titel="Abzüge je Vorsorge">
        {() => (
          <>
            {spalten.map(s => (
              <div className="sp" key={s.welt}>
                <p className="ti">
                  <Muster s={s.stil} />
                  <b>{s.titel}</b>
                </p>
                <AbzugTabelle e={s.e} />
              </div>
            ))}
            <p className="s">{ABZUG_TEXT}</p>
          </>
        )}
      </Mehr>
    </Abschnitt>
  );
}

function Boerse({ spalten }: Spalten) {
  const real = (s: Spalte, x: number) => x / s.e.preisindex;
  const laenge =
    Math.max(...spalten.flatMap(s => [real(s, s.e.wunsch), real(s, s.spanne?.gut ?? s.e.nettoImMonat)])) * 1.03;
  return (
    <Abschnitt titel="Wenn die Börse schwankt" info="boerse">
      <p className="s">
        Netto in € im Monat. Der farbige Balken umfasst 80 von 100 Börsenverläufen. Je 10 laufen noch schlechter oder
        noch besser, auch sie zählen beim Wunsch mit.
      </p>
      {spalten.map(s =>
        s.spanne ? (
          <BoersenBalken key={s.welt} s={s} spanne={s.spanne} anteil={x => `${(real(s, x) / laenge) * 100}%`} />
        ) : (
          <p className="s" key={s.welt} role="status">
            {s.name}: wird gerechnet …
          </p>
        ),
      )}
      <div className="ml">
        <span>
          <i style={{ background: 'var(--edge)' }} />
          sicher
        </span>
        <span>
          <i style={{ background: 'var(--s1)', width: 22 }} />
          schlecht bis gut
        </span>
        <span>
          <i className="ek" />
          erwartet
        </span>
        <span>
          <i style={{ background: 'var(--ab)', width: 4 }} />
          Wunsch
        </span>
      </div>
    </Abschnitt>
  );
}

function BoersenBalken({ s, spanne, anteil }: { s: Spalte; spanne: Spanne; anteil: (x: number) => string }) {
  const kk = useKk();
  const werte: [string, number][] = [
    ['sicher', s.e.sicher],
    ['schlecht', spanne.schlecht],
    ['erwartet', s.e.nettoImMonat],
    ['gut', spanne.gut],
  ];
  const text = (x: number) => nf(r10(kk(x, s.e.preisindex)));
  return (
    <div className="bo" style={{ ['--f' as string]: `var(${s.stil.f})` }}>
      <div className="row">
        <span className="ti">
          <Muster s={s.stil} />
          <b>{s.name}</b>
        </span>
        <span className="s">Wunsch erreicht in {spanne.treffer} von 100</span>
      </div>
      <div className="bb" role="img" aria-label={`${werte.map(([n, x]) => `${n} ${text(x)}`).join(', ')} Euro`}>
        <i className="si" style={{ width: anteil(s.e.sicher) }} />
        <i className="sp" style={{ left: anteil(spanne.schlecht), width: anteil(spanne.gut - spanne.schlecht) }} />
        <i className="er" style={{ left: anteil(s.e.nettoImMonat) }} />
        <i className="wu" style={{ left: anteil(s.e.wunsch) }} />
      </div>
      <div className="bz">
        {werte.map(([name, x]) => (
          <span key={name}>
            {name} <b>{text(x)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

const linien = (spalten: Spalte[]) => spalten.map(s => ({ n: s.name, ...s.stil, linie: true }));

function Einkommen({ spalten: alle }: Spalten) {
  const { plan } = useApp();
  const kk = useKk();
  const spalten = alle.filter(s => s.e.posten.length);
  if (!spalten.length) return null;
  // Ein paar Jahre vor dem Beginn, damit die Stufe zu sehen ist
  const reihen = spalten.map(s => ({ s, jahre: s.e.jahre.filter(j => j.alter >= s.e.vollAlter - 8) }));
  return (
    <Abschnitt titel="Einkommen im Alter" info="einkommen">
      <Diagramm
        id="veink"
        o={{
          titel: 'Einkommen im Vergleich',
          monat: true,
          stufen: true,
          rechts: true,
          wunsch: plan.einstellungen.kaufkraft ? plan.ich.wunsch : 0,
          x0: Math.min(...reihen.map(r => r.jahre[0]!.alter)),
          x1: Math.max(...reihen.map(r => r.jahre.at(-1)!.alter + 1)),
          serien: reihen.map(({ s, jahre }) => ({
            n: s.name,
            ...s.stil,
            x0: jahre[0]!.alter,
            y: jahre.map(j => kk(j.netto, j.preisindex)),
          })),
        }}
      />
      <Legende liste={linien(alle)} />
      {spalten.map(s => (
        <PlanEnde key={s.welt} z={s.welt} />
      ))}
    </Abschnitt>
  );
}

function Kapital({ spalten: alle }: Spalten) {
  const kk = useKk();
  const spalten = alle.filter(s => s.e.posten.length);
  const bis = Math.max(...spalten.map(s => s.e.vollAlter));
  if (!spalten.length || bis <= alle[0]!.e.jahre[0]!.alter) return null;
  const guthaben = (j: Jahr) => j.posten.reduce((summe, p) => summe + p.stand, 0);
  return (
    <Abschnitt titel="So wächst dein Kapital">
      <p className="s">Bis zum Beginn aller Auszahlungen, darunter das Guthaben zu diesem Zeitpunkt.</p>
      <Diagramm
        id="vkap"
        o={{
          titel: 'Kapital im Vergleich',
          x0: alle[0]!.e.alterHeute,
          x1: bis,
          serien: spalten.map(s => ({
            n: s.name,
            ...s.stil,
            x0: s.e.alterHeute,
            y: s.e.jahre.filter(j => j.alter <= bis).map(j => kk(guthaben(j), j.preisindex)),
          })),
        }}
      />
      <Legende
        liste={alle.map(s => ({ n: `${s.name} ${e1k(kk(s.e.kapital, s.e.preisindex))}`, ...s.stil, linie: true }))}
      />
    </Abschnitt>
  );
}

function Depot({ spalten: alle }: Spalten) {
  const { zeige } = useApp();
  const kk = useKk();
  const spalten = alle.flatMap(s => (s.e.entnahme ? [{ ...s, entnahme: s.e.entnahme }] : []));
  if (!spalten.length) return null;
  const alleGleich = new Set(spalten.map(s => s.szenario.id)).size < 2;
  const x0 = Math.min(...spalten.map(s => s.entnahme.ab));
  return (
    <Abschnitt titel="Entnahme aus dem Depot">
      {alleGleich ? (
        <p className="s">
          Alle mit Szenario {spalten[0]!.szenario.id}: {entnahmeName(spalten[0]!.szenario)}
        </p>
      ) : (
        spalten.map(s => (
          <p className="s" key={s.welt}>
            <Muster s={s.stil} /> {s.name}: Szenario {s.szenario.id}, {entnahmeName(s.szenario)}
          </p>
        ))
      )}
      <Diagramm
        id="vent"
        o={{
          titel: 'Depot in der Rente im Vergleich',
          rechts: true,
          x0,
          x1: Math.max(...spalten.map(s => s.szenario.bis), x0 + 1),
          serien: spalten.map(s => ({
            n: s.name,
            ...s.stil,
            x0: s.entnahme.ab,
            y: [
              kk(s.entnahme.kapital, s.entnahme.preisindex),
              ...s.entnahme.verlauf
                .filter(v => v.alter >= s.entnahme.ab && v.alter < s.szenario.bis)
                .map(v => kk(v.stand, v.preisindex)),
            ],
          })),
        }}
      />
      <Legende liste={linien(alle)} />
      <button type="button" className="lk" onClick={() => zeige({ tab: 'ent', stack: [] })}>
        Entnahme einstellen
      </button>
    </Abschnitt>
  );
}
