// Kopfzeile, Ergebnisleiste und Reiter
import { istLeer } from '../daten/modell';
import { platzFuerSim } from './aktionen';
import { Icon } from './bausteine/Basis';
import { Logo } from './bausteine/Logo';
import { e10, eur, pm, r10 } from './format';
import { LokalHinweis } from './seiten/Lokal';
import { SicherHinweis, SicherPunkt } from './seiten/Sicherung';
import { Papierkorb, useSeite } from './seitenliste';
import { useApp, useErgebnisse, useKk, type Seite, type Tab } from './zustand';

const TABS: [Tab, string, string][] = [
  ['ov', 'Übersicht', 'M4 20V10M10 20V4M16 20v-7M21 20H3'],
  ['sim', 'Simulation', 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5'],
  ['ent', 'Entnahme', 'M12 3v11M8 10l4 4 4-4M4 17v3h16v-3'],
  ['vor', 'Aktuell', 'M4 6h16v13H4zM4 10h16M8 15h4'],
  ['mehr', 'Mehr', 'M4 7h16M4 12h16M4 17h16'],
];

// Kopfzeile: Titel, Zurück und „+ Neu“
export function Kopf({ oben, unter, breit }: { oben: Seite; unter: boolean; breit: boolean }) {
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
export function Leiste() {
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

export function Reiter({ breit, schmal }: { breit: boolean; schmal: boolean }) {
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
