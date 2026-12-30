// Breite Fenster: Liste oder Einstellungen links, Ergebnis rechts
import { istLeer } from '../daten/modell';
import { Icon } from './bausteine/Basis';
import { ListeAktuell } from './seiten/Aktuell';
import { EntEinstellen } from './seiten/EntEinstellen';
import { EntVergleich } from './seiten/EntVergleich';
import { KeinDepot } from './seiten/Entnahme';
import { Leer } from './seiten/Leer';
import { MehrSeite } from './seiten/Mehr';
import { SimEinstellen } from './seiten/SimEinstellen';
import { SimVergleich } from './seiten/SimVergleich';
import { useUebersicht } from './seiten/Uebersicht';
import { Papierkorb, useSeite } from './seitenliste';
import { useApp, useErgebnisse, type Seite } from './zustand';

// Desktop: Übersicht in zwei Spalten
function UebersichtBreit({ eine }: { eine: boolean }) {
  const t = useUebersicht();
  if (!t)
    return (
      <div className="solo">
        <div className="karte">
          <Leer />
        </div>
      </div>
    );
  const kopf = <section className="ab">{t.kopf}</section>;
  return eine ? (
    <div className="solo">
      <div className="sp-k">
        {kopf}
        {t.herkunft}
        {t.boerse}
        {t.luecke}
        {t.eink}
        {t.kapital}
        {t.entnahme}
        {t.est}
      </div>
    </div>
  ) : (
    <div className="raster">
      <div className="sp-k">
        {kopf}
        {t.herkunft}
        {t.kapital}
        {t.est}
      </div>
      <div className="sp-k">
        {t.boerse}
        {t.luecke}
        {t.eink}
        {t.entnahme}
      </div>
    </div>
  );
}

// Desktop: Liste oder Einstellungen links, Ergebnis rechts
export function Breit({ fenster }: { fenster: number }) {
  const { plan, ui, zeige } = useApp();
  const seite = useSeite();
  const ergebnis = useErgebnisse();
  const schmal = fenster < 1180;
  const W0 = fenster - (schmal ? 76 : 216) - 16;
  const t = ui.tab;
  const oben = ui.stack.at(-1);
  const karte = (s: Seite, zurueck: boolean) => (
    <div className="karte">
      <div className="ph">
        {zurueck && (
          <button
            type="button"
            className="bk"
            aria-label="Zurück"
            onClick={() => zeige(u => ({ stack: u.stack.slice(0, -1) }))}
          >
            <Icon name="back" />
          </button>
        )}
        <h2>{seite(s).titel}</h2>
        <Papierkorb s={s} />
      </div>
      {seite(s).inhalt}
    </div>
  );
  if (t === 'ov')
    return (
      <main id="seite" className="ras">
        {oben ? (
          <div className="solo">{karte(oben, true)}</div>
        ) : (
          <UebersichtBreit eine={(Math.min(W0, 1300) - 76) / 2 - 42 < 325} />
        )}
      </main>
    );
  if (!oben && t === 'sim' && !plan.vorsorgen.length && plan.simulationen.every(istLeer))
    return (
      <main id="seite" className="ras">
        <div className="solo">
          <div className="karte">
            <Leer />
          </div>
        </div>
      </main>
    );
  if (!oben && t === 'ent' && !ergebnis(ui.basis).entnahme && !plan.vorsorgen.some(v => v.art === 'depot'))
    return (
      <main id="seite" className="ras">
        <div className="solo">
          <div className="karte">
            <KeinDepot />
          </div>
        </div>
      </main>
    );
  const lw = (t === 'sim' || t === 'ent' ? 412 : 372) - (fenster < 1000 ? 60 : schmal ? 28 : 0);
  const innen = Math.min(W0 - lw - 48, 1340);
  const zwei = innen >= 900;
  const karten = (kinder: React.ReactNode) => <div className={`karten${zwei ? ' zwei' : ''}`}>{kinder}</div>;
  const erste: Seite | null = plan.vorsorgen[0] ? { p: 'detail', x: plan.vorsorgen[0].id } : null;
  const links =
    t === 'sim' ? (
      <SimEinstellen breit />
    ) : t === 'ent' ? (
      <EntEinstellen teil="l" />
    ) : t === 'vor' ? (
      <ListeAktuell aktiv={(oben ?? erste)?.x} />
    ) : (
      <MehrSeite />
    );
  const rechts = oben ? (
    karte(oben, ui.stack.length > 1 || t === 'sim' || t === 'ent')
  ) : t === 'sim' ? (
    karten(<SimVergleich breit />)
  ) : t === 'ent' ? (
    karten(
      <>
        <EntEinstellen teil="r" />
        <EntVergleich breit />
      </>,
    )
  ) : t === 'vor' ? (
    erste ? (
      karte(erste, false)
    ) : (
      <div className="karte">
        <Leer />
      </div>
    )
  ) : (
    karte({ p: 'neu' }, false)
  );
  return (
    <main id="seite" className={`geteilt${t === 'sim' ? ' sim' : ''}`} style={{ ['--lw' as string]: `${lw}px` }}>
      <div className="sp-l" key={`${t}l`}>
        {links}
      </div>
      <div className="sp-r" key={`${t}r${oben?.p ?? ''}${oben?.x ?? ''}`}>
        {rechts}
      </div>
    </main>
  );
}
