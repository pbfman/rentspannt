// Gerüst der App: Startseite, Handy- oder Desktop-Ansicht, Scrollstellen und Zurück-Taste
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Blaetter } from './Blaetter';
import { Breit } from './Desktop';
import { Fangnetz } from './Fangnetz';
import { Kopf, Leiste, Reiter } from './Navigation';
import { Logo } from './bausteine/Logo';
import { sollSuchen, suche } from './gesetze';
import { Assistent } from './seiten/Assistent';
import { Start } from './seiten/Start';
import { useSeite } from './seitenliste';
import { etwasOffen, Sperre } from './sperre';
import { WERTE_QUELLE } from './umgebung';
import { Anbieter, useApp, type Seite } from './zustand';

function useFenster() {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const f = () => setW(window.innerWidth);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return w;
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
  const gesucht = useRef(''); // höchstens ein Versuch am Tag
  useEffect(() => {
    if (gesucht.current === heute || !WERTE_QUELLE || !sollSuchen(plan.gesetz, heute)) return;
    gesucht.current = heute;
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
