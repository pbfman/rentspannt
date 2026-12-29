import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { istLeer } from '../daten/modell';
import { Blaetter } from './Blaetter';
import { etwasOffen, Sperre } from './sperre';
import { Icon } from './bausteine/Basis';
import { Logo } from './bausteine/Logo';
import { e10, eur, pm, r10 } from './format';
import { platzFuerSim } from './aktionen';
import { sollSuchen, suche } from './gesetze';
import { WERTE_QUELLE } from './umgebung';
import { Annahmen, Detail, Geschaetzt, Ich, ListeAktuell } from './seiten/Aktuell';
import { Assistent } from './seiten/Assistent';
import { EntEinstellen, EntVergleich, Entnahme, KeinDepot } from './seiten/Entnahme';
import { Leer } from './seiten/Leer';
import { BesteSeite, GesetzeSeite, MehrSeite, Ueber } from './seiten/Mehr';
import { SimEinstellen, SimVergleich, Simulation } from './seiten/Simulation';
import { LokalHinweis } from './seiten/Lokal';
import { SicherHinweis, SicherPunkt } from './seiten/Sicherung';
import { Fangnetz } from './Fangnetz';
import { Start } from './seiten/Start';
import { Uebersicht, useUebersicht } from './seiten/Uebersicht';
import { Anbieter, useApp, useErgebnisse, useKk, type Seite, type Tab } from './zustand';

const TABS: [Tab, string, string][] = [
  ['ov', 'Übersicht', 'M4 20V10M10 20V4M16 20v-7M21 20H3'],
  ['sim', 'Simulation', 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5'],
  ['ent', 'Entnahme', 'M12 3v11M8 10l4 4 4-4M4 17v3h16v-3'],
  ['vor', 'Aktuell', 'M4 6h16v13H4zM4 10h16M8 15h4'],
  ['mehr', 'Mehr', 'M4 7h16M4 12h16M4 17h16'],
];

function useFenster() {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const f = () => setW(window.innerWidth);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return w;
}

function useSeite() {
  const { plan } = useApp();
  return (s: Seite): { titel: string; inhalt: React.ReactNode } => {
    switch (s.p) {
      case 'ov':
        return { titel: 'Übersicht', inhalt: <Uebersicht /> };
      case 'sim':
        return { titel: 'Simulation', inhalt: <Simulation /> };
      case 'ent':
        return { titel: 'Entnahme', inhalt: <Entnahme /> };
      case 'vor':
        return { titel: 'Aktuell', inhalt: <ListeAktuell /> };
      case 'mehr':
        return { titel: 'Mehr', inhalt: <MehrSeite /> };
      case 'detail':
        return { titel: plan.vorsorgen.find(v => v.id === s.x)?.name ?? '', inhalt: <Detail id={s.x!} key={s.x} /> };
      case 'ich':
        return { titel: 'Über mich', inhalt: <Ich /> };
      case 'annahmen':
        return { titel: 'Wunsch und Annahmen', inhalt: <Annahmen /> };
      case 'est':
        return { titel: 'Geschätzte Werte', inhalt: <Geschaetzt /> };
      case 'neu':
        return { titel: 'Gesetze und neue Werte', inhalt: <GesetzeSeite /> };
      case 'best':
        return { titel: 'Beste Aufteilung', inhalt: <BesteSeite /> };
      case 'ueber':
        return { titel: 'Über die App', inhalt: <Ueber /> };
      default:
        return { titel: '', inhalt: null };
    }
  };
}

const Papierkorb = ({ s }: { s: Seite }) => {
  const { plan, setBlatt } = useApp();
  return s.p === 'detail' && plan.vorsorgen.some(v => v.id === s.x) ? (
    <button type="button" className="lo" aria-label="Löschen" onClick={() => setBlatt({ t: 'loeschen', k: s.x })}>
      <Icon name="weg" />
    </button>
  ) : null;
};

// Kopfzeile: Titel, Zurück und „+ Neu“
function Kopf({ oben, unter, breit }: { oben: Seite; unter: boolean; breit: boolean }) {
  const { plan, zeige, setBlatt, melde } = useApp();
  const seite = useSeite();
  const hatDepot = plan.vorsorgen.some(v => v.art === 'depot');
  const simNeu = () =>
    platzFuerSim(plan) ? setBlatt({ t: 'simneu' }) : melde('Mehr als 10 Simulationen gehen nicht. Lösche zuerst eine.');
  return (
    <header id="kopf">
      {unter && (
        <button
          type="button"
          className="bk"
          aria-label="Zurück"
          onClick={() => zeige(u => ({ stack: u.stack.slice(0, -1) }))}
        >
          <Icon name="back" />
        </button>
      )}
      {!unter && !breit && <Logo />}
      <h1>{seite(oben).titel}</h1>
      <Papierkorb s={oben} />
      {!unter && oben.p === 'sim' && plan.vorsorgen.length > 0 && (
        <button type="button" className="nb" onClick={simNeu}>
          + Neu
        </button>
      )}
      {!unter && oben.p === 'ent' && hatDepot && (
        <button type="button" className="nb" onClick={() => setBlatt({ t: 'planneu' })}>
          + Neu
        </button>
      )}
    </header>
  );
}

// Am Handy zeigt eine Leiste über den Reitern das Ergebnis beim Einstellen
function Leiste() {
  const { plan, ui, zeige } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const s = plan.simulationen.find(x => x.id === ui.sim)!;
  if (ui.tab === 'sim' && ui.simT === 'e' && (plan.vorsorgen.length || !istLeer(s))) {
    const e = ergebnis(ui.sim);
    const h = ergebnis('aktuell');
    const d = r10(e.nettoImMonat / e.preisindex) - r10(h.nettoImMonat / h.preisindex);
    return (
      <div id="leiste">
        <span>
          <b>{e10(kk(e.nettoImMonat, e.preisindex))}</b> netto ab {e.vollAlter}
          <br />
          <span className="s">{d ? `${pm(d)} gegenüber aktuell` : 'genau wie aktuell'}</span>
        </span>
        <button type="button" className="bt o" onClick={() => zeige({ simT: 'v' })}>
          Vergleichen
        </button>
      </div>
    );
  }
  const ent = ui.tab === 'ent' && ui.entT === 'e' ? ergebnis(ui.basis, ui.entnahme).entnahme : null;
  if (ent) {
    const E = plan.entnahmen.find(x => x.id === ui.entnahme)!;
    return (
      <div id="leiste" className="ent">
        <span>
          <b>{e10(kk(ent.monatNetto, ent.preisindex))}</b> netto ab {Math.floor(ent.ab)}
          <br />
          <span className="s">{E.art === 'prozent' ? 'wird nie leer' : `reicht bis ${ent.leerAlter ?? E.bis}`}</span>
        </span>
        <button type="button" className="bt h" onClick={() => zeige({ entT: 'v' })}>
          Vergleichen
        </button>
      </div>
    );
  }
  return <div id="leiste" />;
}

function Reiter({ breit, schmal }: { breit: boolean; schmal: boolean }) {
  const { plan, ui, zeige, setBlatt } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const e = breit && !schmal && plan.vorsorgen.length ? ergebnis('aktuell') : null;
  const d = e ? r10(kk(e.wunsch, e.preisindex)) - r10(kk(e.nettoImMonat, e.preisindex)) : 0;
  return (
    <nav id="tabs" aria-label="Bereiche">
      {breit && (
        <p className="marke">
          <Logo />
          <span>
            Rentspannt<span className="s">dein Rentenplaner</span>
          </span>
        </p>
      )}
      {TABS.map(([k, t, d0]) => (
        <button
          type="button"
          key={k}
          aria-current={k === ui.tab ? 'page' : undefined}
          onClick={() => {
            setBlatt(null);
            zeige({ tab: k, stack: [] });
          }}
        >
          <Icon d={d0} />
          <span>{t}</span>
          {k === 'mehr' && !breit && <SicherPunkt />}
        </button>
      ))}
      {e && (
        <div className="ks">
          <span className="s">Aktuell, netto ab {e.vollAlter}</span>
          <b>{e10(kk(e.nettoImMonat, e.preisindex))}</b>
          <span className="s">{d > 0 ? `Es fehlen ${eur(d)}` : d < 0 ? 'Wunsch erreicht' : 'Genau erreicht'}</span>
        </div>
      )}
      {breit && <SicherHinweis />}
      {breit && <LokalHinweis />}
    </nav>
  );
}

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
function Breit({ fenster }: { fenster: number }) {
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

function Geruest() {
  const { ui, meldung, plan, heute, aendere, melde, zeige, blatt, setBlatt } = useApp();
  const seite = useSeite();
  const fenster = useFenster();
  const breit = fenster >= 820 && !ui.start;
  const schmal = fenster < 1180;
  const oben: Seite = (!breit && ui.stack.at(-1)) || { p: ui.tab };
  const unter = !breit && ui.stack.length > 0;
  const schluessel = ui.start
    ? `start-${ui.start}`
    : `${oben.p}${oben.x ?? ''}${oben.p === 'sim' ? ui.simT : oben.p === 'ent' ? ui.entT : ''}`;
  const main = useRef<HTMLElement>(null);
  const stellen = useRef(new Map<string, number>());

  // Jede Seite merkt sich, wie weit sie gescrollt war
  useLayoutEffect(() => {
    const el = main.current;
    if (!el) return;
    el.scrollTop = stellen.current.get(schluessel) ?? 0;
    const merke = () => stellen.current.set(schluessel, el.scrollTop);
    el.addEventListener('scroll', merke, { passive: true });
    return () => el.removeEventListener('scroll', merke);
  }, [schluessel]);

  // Zurück-Taste (Browser und Android): Beim ersten Öffnen kommt ein Eintrag in den Verlauf und bleibt dort.
  // Zurück schließt dann das Oberste; ist nichts offen, geht es sofort weiter hinaus. So gibt es keinen Wettlauf.
  const stand = useRef({ blatt, setBlatt, zeige, tiefe: 0 });
  const eintrag = useRef(false);
  stand.current = { blatt, setBlatt, zeige, tiefe: ui.stack.length };
  const offen = !!blatt || ui.stack.length > 0;
  etwasOffen.jetzt = offen;
  useEffect(() => {
    if (offen && !eintrag.current) {
      eintrag.current = true;
      history.pushState({ rentspannt: true }, '');
    }
  }, [offen]);
  useEffect(() => {
    const f = () => {
      if (!eintrag.current) return;
      const s = stand.current;
      if (!s.blatt && !s.tiefe) {
        eintrag.current = false;
        history.back();
        return;
      }
      if ((s.blatt ? 1 : 0) + s.tiefe > 1) history.pushState({ rentspannt: true }, '');
      else eintrag.current = false;
      if (s.blatt) s.setBlatt(null);
      else s.zeige(u => ({ stack: u.stack.slice(0, -1) }));
    };
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, []);

  // Wer ohne Netz weiterarbeitet, soll wissen, dass das so gedacht ist
  useEffect(() => {
    const f = () => melde('Du bist offline. Rentspannt rechnet einfach weiter.');
    window.addEventListener('offline', f);
    return () => window.removeEventListener('offline', f);
  }, [melde]);

  // Automatische Suche nach neuen Werten, nur wenn eingestellt. Klappt sie nicht, bleibt alles, wie es ist.
  const gesucht = useRef(false);
  useEffect(() => {
    if (gesucht.current || !WERTE_QUELLE || !sollSuchen(plan.gesetz, heute)) return;
    gesucht.current = true;
    void suche(plan, heute)
      .then(({ neu, trage }) => {
        aendere(trage);
        if (neu)
          melde('Es gibt neue Gesetzeswerte.', 'Ansehen', () =>
            zeige({ start: null, tab: 'mehr', stack: [{ p: 'neu' }] }),
          );
      })
      .catch(() => undefined);
  });

  useEffect(() => {
    document.title = ui.start ? 'Rentspannt – dein Rentenplaner' : `${seite(oben).titel} · Rentspannt`;
  });

  return (
    <>
      <div id="app" className={breit ? (schmal ? 'breit schmal' : 'breit') : ''}>
        {ui.start === 'welcome' ? (
          <>
            <header id="kopf" style={{ display: 'none' }} />
            <main id="seite" ref={main}>
              <Start />
            </main>
          </>
        ) : ui.start === 'wiz' ? (
          <>
            <header id="kopf">
              <p className="mk">
                <Logo />
                Rentspannt
              </p>
              <h1 className="neben">Assistent</h1>
            </header>
            <main id="seite" ref={main}>
              <Assistent key={String(plan.vorsorgen.length)} />
            </main>
          </>
        ) : (
          <>
            <Kopf oben={oben} unter={unter} breit={breit} />
            {breit ? (
              <Breit fenster={fenster} />
            ) : (
              <main id="seite" ref={main} key={schluessel} className={!unter && oben.p === 'sim' ? 'sim' : ''}>
                {seite(oben).inhalt}
              </main>
            )}
          </>
        )}
        <div id="tw">
          <div id="toast" role="status">
            {meldung && (
              <>
                <span>{meldung.text}</span>
                {meldung.knopf && (
                  <button type="button" onClick={meldung.tun}>
                    {meldung.knopf}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {!ui.start && !breit && !unter ? <Leiste /> : <div id="leiste" />}
        {ui.start ? <nav id="tabs" /> : <Reiter breit={breit} schmal={schmal} />}
      </div>
      <div id="blatt">
        <Blaetter />
      </div>
    </>
  );
}

export const App = () => (
  <Sperre>
    <Anbieter>
      <Fangnetz>
        <Geruest />
      </Fangnetz>
    </Anbieter>
  </Sperre>
);
