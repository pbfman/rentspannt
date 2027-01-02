// Angaben je Vorsorge, gleich auf der Detailseite und in der Simulation
import type { ReactNode } from 'react';
import { raeumeSimulationen } from '../../daten/ereignisse';
import { gemischteRendite, WECHSELKOSTEN, type Art, type Riester, type Vorsorge, type Welt } from '../../daten/modell';
import { bisherigeRendite, monateZwischen } from '../../rechnung';
import { neuerPosten } from '../aktionen';
import { Auf, Gruppe, InfoKnopf, Summe, Tipp } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { e10, eur, nf, tag } from '../format';
import { beitragVon } from '../namen';
import { alleVon, lies } from '../pfade';
import { useApp, useErgebnisse } from '../zustand';
import { Rentenbeginn } from './Rentenbeginn';
import { Sparplaene } from './Sparplaene';
import { StandZeile } from './Stand';

function Pause({ pre, v }: { pre: string; v: Vorsorge }) {
  return (
    <>
      <Feld pfad={`${pre}.pause.jahre`} hinweis={v.pause?.jahre ? undefined : 'keine'} />
      {!!v.pause?.jahre && (
        <>
          <Feld pfad={`${pre}.pause.ab`} />
          {v.art === 'gesetzlich' ? (
            <Feld pfad={`${pre}.pauseAnteil`} />
          ) : (
            v.art !== 'riester' && <Feld pfad={`${pre}.pause.beitrag`} />
          )}
        </>
      )}
    </>
  );
}

// Bisherige Rendite aus Beginn, Beiträgen und letztem Stand. Steht neben der Annahme, wird aber nie übernommen.
function Bisher({ v }: { v: Vorsorge }) {
  const s = v.staende.at(-1);
  const seit = 'seit' in v ? v.seit : null;
  const r = s && seit ? bisherigeRendite(beitragVon(v), monateZwischen(seit, s.am), s.betrag) : null;
  if (r == null) return null;
  return (
    <Tipp>
      Bisher rund <b>{nf(r * 100, 1)} % im Jahr</b>.{' '}
      <span className="s">
        Geschätzt aus gleichmäßigen Beiträgen seit {tag(seit!)}, Kosten schon abgezogen. Keine Prognose.
      </span>
    </Tipp>
  );
}

// Was das Finanzamt über die Zulage hinaus zurückzahlt, und was damit passiert
function Steuervorteil({ z, v }: { z: Welt; v: Vorsorge }) {
  const jahre = useErgebnisse()(z).jahre.map(j => j.posten.find(p => p.id === v.id)?.steuervorteil ?? 0);
  // Das erste Jahr ist meist angebrochen
  const vorteil = jahre[1] || jahre[0] || 0;
  return (
    <>
      <div className="fe">
        <span className="la">
          <span className="nw">
            Steuervorteil im Jahr
            <InfoKnopf k="steuervorteil" />
          </span>
        </span>
        <b className="fest">{vorteil ? `etwa ${e10(vorteil)}` : 'keiner'}</b>
      </div>
      <Wahl
        pfad={`${z}.post.${v.id}.erstattung`}
        label="Steuererstattung"
        liste={[
          ['depot', 'ins Depot legen'],
          ['ausgeben', 'ausgeben'],
        ]}
      />
    </>
  );
}

// Was oben offen steht und was hinter „Weitere Angaben“ liegt
interface Teile {
  oben: ReactNode;
  weitere: ReactNode;
  inhalt: string; // Vorschau auf „Weitere Angaben“
}
interface Props<V extends Vorsorge> {
  z: Welt;
  v: V;
  pre: string; // Anfang der Pfade, zum Beispiel „aktuell.post.d1“
  tipp?: ReactNode; // Hinweis zur Einzahlung, steht gleich unter der Summe
}
type Fuer<A extends Art> = Props<Extract<Vorsorge, { art: A }>>;

const F = ({ pre, felder }: { pre: string; felder: string[] }) =>
  felder.map(f => <Feld key={f} pfad={`${pre}.${f}`} />);

const gesetzlich = ({ z, v, pre }: Fuer<'gesetzlich'>, mitKind: boolean): Teile => ({
  oben: (
    <>
      <F pre={pre} felder={['rente']} />
      <Rentenbeginn z={z} v={v} />
    </>
  ),
  weitere: (
    <>
      <Gruppe titel="Rentenbrief">
        <F pre={pre} felder={['versicherungsjahre']} />
        {z === 'aktuell' && (
          <>
            <F pre={pre} felder={['briefJahr']} />
            <Wahl
              pfad={`${pre}.briefHalbjahr`}
              label="Rentenbrief aus"
              info="briefdatum"
              liste={[
                ['1', '1. Halbjahr'],
                ['2', '2. Halbjahr'],
              ]}
            />
          </>
        )}
      </Gruppe>
      <Gruppe titel="Was die Rente ändert">
        <Pause pre={pre} v={v} />
        <Schalter pfad={`${pre}.schwerbehindert`} label="Schwerbehinderung (Grad 50 oder mehr)" />
        <F pre={pre} felder={mitKind ? ['erziehungsjahre', 'rentenPlus'] : ['rentenPlus']} />
      </Gruppe>
    </>
  ),
  inhalt: 'Versicherungsjahre, Pausen, Schwerbehinderung',
});

const betrieblich = ({ z, v, pre, tipp }: Fuer<'betrieblich'>): Teile => ({
  oben: (
    <>
      <StandZeile z={z} v={v} />
      <Gruppe titel="Einzahlung im Monat">
        <F pre={pre} felder={['eigen', 'zuschuss']} />
        <Summe text="Zusammen" wert={eur(v.eigen + v.zuschuss)} />
        {tipp}
      </Gruppe>
      <Gruppe>
        <F pre={pre} felder={['beginn']} />
      </Gruppe>
    </>
  ),
  weitere: (
    <>
      <Gruppe titel="Art der Auszahlung">
        <Wahl
          pfad={`${pre}.auszahlung`}
          label="Auszahlung als"
          liste={[
            ['rente', 'Rente'],
            ['kapital', 'Einmalbetrag'],
          ]}
        />
        <F pre={pre} felder={['rentenfaktor']} />
      </Gruppe>
      <Gruppe titel="Rendite und Kosten">
        <Schalter
          pfad={`${pre}.gesamtrendite`}
          label="Fondsanteil ändert sich laufend"
          info="fondsvariabel"
          wert={v.gesamtrendite != null}
          setzen={an => (an ? gemischteRendite(v) : null)}
        />
        {v.gesamtrendite != null ? (
          <>
            <F pre={pre} felder={['gesamtrendite']} />
            <Feld pfad={`${pre}.fondsanteil`} label="Zurzeit in Fonds" />
            <F pre={pre} felder={['kosten']} />
          </>
        ) : (
          <F pre={pre} felder={['fondsanteil', 'renditeFonds', 'renditeRest', 'kosten']} />
        )}
        {z === 'aktuell' && <Bisher v={v} />}
      </Gruppe>
      <Gruppe titel="Was garantiert ist">
        <F pre={pre} felder={['garantie', 'garantiekapital', 'mindestrente', 'rentenfaktorGarantiert']} />
      </Gruppe>
      <Gruppe titel="Beiträge im Lauf der Zeit">
        <F pre={pre} felder={['dynamik']} />
        <Pause pre={pre} v={v} />
        {z === 'aktuell' && <Datum pfad={`${pre}.seit`} label="Vertrag läuft seit" />}
      </Gruppe>
    </>
  ),
  inhalt: 'Rentenfaktor, Rendite, Kosten, Garantien',
});

const depot = ({ z, v, pre }: Fuer<'depot'>): Teile => ({
  oben: (
    <>
      <StandZeile z={z} v={v} />
      <F pre={pre} felder={['sparrate', 'beginn']} />
    </>
  ),
  weitere: (
    <>
      <Gruppe titel="Rendite und Kosten">
        <F pre={pre} felder={['rendite', 'kosten']} />
        {z === 'aktuell' && <Sparplaene v={v} />}
        <F pre={pre} felder={['schwankung']} />
        {z === 'aktuell' && <Bisher v={v} />}
      </Gruppe>
      <Gruppe titel="Sparen im Lauf der Zeit">
        <F pre={pre} felder={['dynamik', 'sparBis', 'einmalig']} />
        <Pause pre={pre} v={v} />
        {z === 'aktuell' && <Datum pfad={`${pre}.seit`} label="Gespart seit" />}
      </Gruppe>
      <Gruppe titel="Steuern">
        <F pre={pre} felder={['einstand', 'freistellung']} />
        <Schalter pfad={`${pre}.aktienfonds`} label="Aktienfonds" />
        <Schalter pfad={`${pre}.ausschuettend`} label="Ausschüttend" />
      </Gruppe>
    </>
  ),
  inhalt: 'Rendite, Kosten, Sparpläne, Steuern',
});

const avd = ({ z, v, pre, tipp }: Fuer<'avd'>, mitKind: boolean, zulageImMonat: number): Teile => ({
  oben: (
    <>
      <StandZeile z={z} v={v} />
      <Gruppe titel="Einzahlung im Monat">
        <F pre={pre} felder={['beitrag']} />
        <div className="fe">
          <span className="la">Zulage vom Staat</span>
          <b className="fest">{eur(zulageImMonat)}</b>
        </div>
        <Summe text="Zusammen" wert={eur(v.beitrag + Math.round(zulageImMonat))} />
        {tipp}
      </Gruppe>
      <Gruppe>
        <F pre={pre} felder={['beginn']} />
      </Gruppe>
      <RiesterDazu z={z} />
    </>
  ),
  weitere: (
    <>
      <Gruppe titel="Art der Auszahlung">
        <Wahl
          pfad={`${pre}.auszahlung`}
          label="Auszahlung als"
          liste={[
            ['plan', 'Auszahlplan'],
            ['rente', 'Rente'],
          ]}
        />
        <F pre={pre} felder={[v.auszahlung === 'plan' ? 'planBis' : 'rentenfaktor', 'teil']} />
      </Gruppe>
      <Gruppe titel="Rendite und Kosten">
        <F pre={pre} felder={['rendite', 'kosten']} />
        <Wahl
          pfad={`${pre}.garantie`}
          label="Garantierte Beiträge"
          info="garantie"
          liste={[
            ['0', '0 %'],
            ['80', '80 %'],
            ['100', '100 %'],
          ]}
        />
      </Gruppe>
      <Gruppe titel="Beiträge und Förderung">
        <F pre={pre} felder={['dynamik']} />
        <Pause pre={pre} v={v} />
        <Steuervorteil z={z} v={v} />
        {mitKind && (
          <Wahl
            pfad={`${pre}.kinderzulage`}
            label="Welcher Elternteil bekommt die Kinderzulage?"
            liste={[
              ['ich', 'ich'],
              ['anderer', 'der andere'],
            ]}
          />
        )}
      </Gruppe>
    </>
  ),
  inhalt: 'Auszahlplan, Rendite, Kosten, Förderung',
});

// Im Altersvorsorgedepot: Riester-Verträge, die mit umziehen. Ein neuer braucht nur das Guthaben aus der Jahresmitteilung.
function RiesterDazu({ z }: { z: Welt }) {
  const { plan, heute, aendere, setBlatt } = useApp();
  const vertraege = alleVon(plan, z).filter((v): v is Riester => v.art === 'riester' && !v.aus);
  if (!vertraege.length && z !== 'aktuell') return null;
  return (
    <Gruppe titel="Alter Riester-Vertrag">
      <p className="s">
        Sein Guthaben kann hierher umziehen, ohne dass du die Förderung zurückzahlst. <InfoKnopf k="uebertrag" />
      </p>
      {vertraege.map(v => (
        <Schalter
          key={v.id}
          pfad={`${z}.post.${v.id}.verwendung`}
          label={`${v.name}, ${eur(v.staende.at(-1)?.betrag ?? 0)}`}
          wert={v.verwendung === 'uebertragen'}
          setzen={an => (an ? 'uebertragen' : v.beitrag ? 'behalten' : 'ruhen')}
        />
      ))}
      {z === 'aktuell' && (
        <button
          type="button"
          className="tx"
          onClick={() => {
            const neu = {
              ...neuerPosten('riester', plan, heute, plan.ich.wunschAlter),
              verwendung: 'uebertragen',
            } as Riester;
            aendere(p => {
              p.vorsorgen.push(neu);
              raeumeSimulationen(p);
            });
            setBlatt({ t: 'stand', k: neu.id });
          }}
        >
          + {vertraege.length ? 'Weiteren Riester-Vertrag' : 'Riester-Vertrag'} übertragen
        </button>
      )}
    </Gruppe>
  );
}

const riester = ({ z, v, pre }: Fuer<'riester'>, avdDaneben: boolean): Teile => ({
  oben: (
    <>
      <StandZeile z={z} v={v} />
      <Wahl
        pfad={`${pre}.verwendung`}
        label="Was damit passieren soll"
        liste={[
          ['behalten', 'weiter einzahlen'],
          ['ruhen', 'ruhen lassen'],
          ['uebertragen', 'übertragen'],
        ]}
      />
      {v.verwendung === 'behalten' && <F pre={pre} felder={avdDaneben ? ['beitrag'] : ['beitrag', 'zulageImJahr']} />}
      {v.verwendung === 'behalten' && !avdDaneben && v.beitrag > 0 && !v.zulageImJahr && (
        <p className="s">
          Trage die Zulage aus deiner Jahresmitteilung ein. Ohne sie rechnen wir auch keinen Steuervorteil.
        </p>
      )}
      {v.verwendung === 'behalten' && avdDaneben && (
        <p className="s">
          Neben deinem AVD gilt auch hier die neue Förderung. Die bisherige Zulage zählt nicht mehr.{' '}
          <InfoKnopf k="riesterWarnung" />
        </p>
      )}
      {v.verwendung === 'uebertragen' && (
        <>
          <Feld
            pfad={`${pre}.wechselkosten`}
            hinweis={v.wechselkosten === WECHSELKOSTEN ? 'Höchstbetrag, oft ist es weniger' : undefined}
          />
          <Tipp>
            Für den Übertrag reicht das Guthaben aus deiner Jahresmitteilung.{' '}
            {!avdDaneben &&
              'Wir rechnen es wie ein Altersvorsorgedepot mit 6 % Rendite. Füge eines hinzu, um Beitrag, Rendite und Kosten einzustellen. '}
            <InfoKnopf k="uebertrag" />
          </Tipp>
        </>
      )}
      {/* Im Übertrag gilt der Beginn des AVD, wenn schon eines da ist */}
      {!(v.verwendung === 'uebertragen' && avdDaneben) && <F pre={pre} felder={['beginn']} />}
    </>
  ),
  weitere: (
    <>
      <Gruppe titel="Aus deiner Jahresmitteilung">
        <F pre={pre} felder={['eingezahlt', 'zulagen', 'garantierteRente']} />
        {z === 'aktuell' && <Datum pfad={`${pre}.vertragsbeginn`} label="Vertragsbeginn" />}
      </Gruppe>
      <Gruppe titel="Rendite und Auszahlung">
        <F pre={pre} felder={['rendite', 'kosten', 'rentenfaktor']} />
      </Gruppe>
      {v.verwendung === 'behalten' && (
        <Gruppe titel="Beiträge und Förderung">
          <Steuervorteil z={z} v={v} />
          <Pause pre={pre} v={v} />
        </Gruppe>
      )}
    </>
  ),
  inhalt: `Garantien, Rendite, Rentenfaktor${v.verwendung === 'behalten' ? ', Steuervorteil, Beitragspause' : ''}`,
});

const einnahme = ({ pre }: Fuer<'einnahme'>): Teile => ({
  oben: (
    <>
      <F pre={pre} felder={['betrag', 'beginn']} />
      <Schalter pfad={`${pre}.steuerpflichtig`} label="Muss versteuert werden" />
    </>
  ),
  weitere: (
    <Gruppe titel="Dauer und Anstieg">
      <F pre={pre} felder={['bis', 'waechst']} />
    </Gruppe>
  ),
  inhalt: 'Bis wann, jährlicher Anstieg',
});

// Stehen oben schon offen da und zählen bei „Weitere Angaben“ nicht mit
const OBEN = ['stand', 'rente', 'eigen', 'zuschuss', 'sparrate', 'beitrag', 'betrag', 'beginn'];

export function Felder({ z, v, tipp }: { z: Welt; v: Vorsorge; tipp?: ReactNode }) {
  const { plan } = useApp();
  const ergebnis = useErgebnisse();
  const pre = `${z}.post.${v.id}`;
  const mitKind = (lies(plan, `${z}.ich.kinder`) as number) > 0;

  const teile = (): Teile => {
    switch (v.art) {
      case 'gesetzlich':
        return gesetzlich({ z, v, pre }, mitKind);
      case 'betrieblich':
        return betrieblich({ z, v, pre, tipp });
      case 'depot':
        return depot({ z, v, pre });
      case 'avd': {
        const zulagen = ergebnis(z).jahre.map(j => j.posten.find(p => p.id === v.id)?.zulage ?? 0);
        return avd({ z, v, pre, tipp }, mitKind, (zulagen.find(x => x > 0) ?? 0) / 12);
      }
      case 'riester':
        return riester(
          { z, v, pre },
          alleVon(plan, z).some(x => x.art === 'avd' && !x.aus),
        );
      case 'einnahme':
        return einnahme({ z, v, pre });
    }
  };
  const { oben, weitere, inhalt } = teile();
  const geschaetzt = z === 'aktuell' ? v.geschaetzt.filter(f => !OBEN.includes(f)).length : 0;
  return (
    <>
      {oben}
      {plan.einstellungen.experte ? (
        weitere
      ) : (
        <Auf
          k={(z === 'aktuell' ? 'g' : 'sg') + v.id}
          art="angaben"
          icon="regler"
          titel="Weitere Angaben"
          unter={inhalt}
          marke={geschaetzt ? `${geschaetzt} geschätzt` : undefined}
        >
          {() => weitere}
        </Auf>
      )}
    </>
  );
}
