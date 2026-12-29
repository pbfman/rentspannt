// Plan (gespeichert) und Bedienzustand (flüchtig). Ergebnisse werden nie gespeichert, sondern neu gerechnet.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { MAX_ZEIGEN, neuerPlan, type Plan, type SimId, type Welt } from '../daten/modell';
import { ablage, ladePlan } from '../daten/speicher';
import { migriere } from '../daten/migration';
import { heuteIso, rechne, type Ergebnis, type Spanne } from '../rechnung';
import { besteImHintergrund, lohntImHintergrund, verlaeufe, vorschlaegeImHintergrund } from '../rechnung/hintergrund';
import type { BesteAufteilung, Lohnt, Vorschlag } from '../rechnung';

export type Tab = 'ov' | 'sim' | 'ent' | 'vor' | 'mehr';
export interface Seite {
  p: string;
  x?: string;
}
export interface Ui {
  start: 'welcome' | 'wiz' | null;
  wizVoll: boolean;
  tab: Tab;
  stack: Seite[];
  sim: SimId;
  simT: 'e' | 'v';
  entnahme: number;
  entT: 'e' | 'v';
  basis: Welt;
  zeigS: SimId[];
  zeigP: number[];
  offen: Record<string, boolean>;
  zu: Record<string, boolean>;
}
export type Blatt = { t: string; k?: string; text?: string; [x: string]: unknown } | null;
export interface Meldung {
  text: string;
  knopf?: string;
  tun?: () => void;
}

interface App {
  heute: string;
  plan: Plan;
  ui: Ui;
  blatt: Blatt;
  meldung: Meldung | null;
  aendere(f: (entwurf: Plan) => void): void;
  ersetze(plan: Plan): void;
  zeige(u: Partial<Ui> | ((u: Ui) => Partial<Ui>)): void;
  setBlatt(b: Blatt): void;
  melde(text: string, knopf?: string, tun?: () => void): void;
  speicherFehler: string;
}

const START: Ui = {
  start: 'welcome',
  wizVoll: false,
  tab: 'ov',
  stack: [],
  sim: 'A',
  simT: 'e',
  entnahme: 1,
  entT: 'e',
  basis: 'aktuell',
  zeigS: [],
  zeigP: [1],
  offen: {},
  zu: {},
};
const Kontext = createContext<App | null>(null);
export const useApp = () => useContext(Kontext)!;

export function Anbieter({ children }: { children: ReactNode }) {
  const [plan, setPlan] = useState<Plan>(() => neuerPlan());
  const [ui, setUi] = useState<Ui>(START);
  const [blatt, setBlatt] = useState<Blatt>(null);
  const [meldung, setMeldung] = useState<Meldung | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [speicherFehler, setSpeicherFehler] = useState('');
  const [heute, setHeute] = useState(heuteIso);
  const gespeichert = useRef<Plan | null>(null);
  const anfang = useRef(plan);
  const kanal = useRef<BroadcastChannel | null>(null);
  const schlange = useRef<Promise<unknown>>(Promise.resolve());
  const uhr = useRef(0);

  useEffect(() => {
    ladePlan()
      .then(p => {
        if (p) {
          gespeichert.current = p;
          setPlan(p);
          if (p.vorsorgen.length)
            setUi(u => ({
              ...u,
              start: null,
              sim: p.simulationen[0]!.id,
              entnahme: p.einstellungen.szenario,
              zeigS: p.simulationen.map(s => s.id).slice(0, MAX_ZEIGEN),
              zeigP: p.entnahmen.map(e => e.id).slice(0, MAX_ZEIGEN),
            }));
        }
      })
      .catch(() =>
        setSpeicherFehler(
          'Gespeicherte Daten konnten nicht gelesen werden. Sie bleiben unangetastet, bis du etwas änderst.',
        ),
      )
      .finally(() => setGeladen(true));
  }, []);

  useEffect(() => {
    if (!geladen || gespeichert.current === plan) return;
    if (plan === anfang.current) return; // der leere Startzustand überschreibt nichts
    gespeichert.current = plan;
    // Nacheinander schreiben, damit der letzte Stand gewinnt; andere Fenster übernehmen ihn
    schlange.current = schlange.current
      .then(() => ablage.schreib(plan))
      .then(() => {
        kanal.current?.postMessage(plan);
        setSpeicherFehler('');
      })
      .catch(() =>
        setSpeicherFehler('Deine Eingaben lassen sich gerade nicht speichern. Sichere sie unter „Mehr“ als Datei.'),
      );
  }, [plan, geladen]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const k = new BroadcastChannel('rentspannt');
    k.onmessage = ev => {
      try {
        const p = migriere(ev.data);
        gespeichert.current = p;
        setPlan(p);
        setUi(u => ({ ...u, entnahme: p.einstellungen.szenario }));
      } catch {
        /* Fenster mit anderer Version: nicht übernehmen */
      }
    };
    kanal.current = k;
    return () => {
      kanal.current = null;
      k.close();
    };
  }, []);

  // Die App bleibt oft tagelang offen. Kommt sie wieder nach vorn, gilt der neue Tag.
  useEffect(() => {
    const f = () => setHeute(heuteIso());
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const aendere = useCallback(
    (f: (p: Plan) => void) =>
      setPlan(p => {
        const n = structuredClone(p);
        f(n);
        return n;
      }),
    [],
  );
  const zeige = useCallback(
    (t: Partial<Ui> | ((u: Ui) => Partial<Ui>)) => setUi(u => ({ ...u, ...(typeof t === 'function' ? t(u) : t) })),
    [],
  );
  const melde = useCallback((text: string, knopf?: string, tun?: () => void) => {
    window.clearTimeout(uhr.current);
    setMeldung({ text, knopf, tun });
    uhr.current = window.setTimeout(() => setMeldung(null), 6000);
  }, []);

  // Verweise auf gelöschte Simulationen oder Szenarien auffangen
  const sicher: Ui = {
    ...ui,
    sim: plan.simulationen.some(s => s.id === ui.sim) ? ui.sim : plan.simulationen[0]!.id,
    entnahme: plan.entnahmen.some(e => e.id === ui.entnahme) ? ui.entnahme : plan.entnahmen[0]!.id,
    basis: ui.basis === 'aktuell' || plan.simulationen.some(s => s.id === ui.basis) ? ui.basis : 'aktuell',
    zeigP: ui.zeigP.length && !plan.entnahmen.some(e => ui.zeigP.includes(e.id)) ? [plan.entnahmen[0]!.id] : ui.zeigP,
  };
  // Das Szenario für „Aktuell“ gehört zum Plan, damit nach dem Neuladen dieselbe Zahl dasteht
  useEffect(() => {
    if (geladen && plan.vorsorgen.length && plan.einstellungen.szenario !== sicher.entnahme)
      aendere(p => {
        p.einstellungen.szenario = sicher.entnahme;
      });
  }, [geladen, plan, sicher.entnahme, aendere]);
  const wert: App = {
    heute,
    plan,
    ui: sicher,
    blatt,
    meldung,
    aendere,
    ersetze: setPlan,
    zeige,
    setBlatt,
    melde,
    speicherFehler,
  };
  return <Kontext.Provider value={wert}>{geladen ? children : null}</Kontext.Provider>;
}

// ── Ergebnisse ──
const cache = new WeakMap<Plan, Map<string, Ergebnis>>();
export function ergebnisVon(plan: Plan, welt: Welt, entnahme: number, heute: string): Ergebnis {
  let m = cache.get(plan);
  if (!m) cache.set(plan, (m = new Map()));
  const k = `${welt}.${entnahme}.${heute}`;
  let e = m.get(k);
  if (!e) m.set(k, (e = rechne(plan, welt, entnahme, heute)));
  return e;
}
// Eine Simulation kann ein eigenes Entnahme-Szenario haben, sonst gilt das von „Aktuell“
export const szenarioVon = (plan: Plan, z: Welt, aktuell: number): number => {
  const s = z === 'aktuell' ? undefined : plan.simulationen.find(x => x.id === z);
  return s?.entnahme !== undefined && plan.entnahmen.some(e => e.id === s.entnahme) ? s.entnahme : aktuell;
};

export function useErgebnisse() {
  const { plan, heute, ui } = useApp();
  return useCallback(
    (z: Welt, entnahme: number = szenarioVon(plan, z, ui.entnahme)) => ergebnisVon(plan, z, entnahme, heute),
    [plan, heute, ui.entnahme],
  );
}

// Lange Rechnungen: der letzte Stand bleibt sichtbar, bis der neue da ist
function useLangsam<T>(f: (weg: AbortSignal) => Promise<T>, abhaengig: unknown[]): T | null {
  const [wert, setWert] = useState<T | null>(null);
  useEffect(() => {
    const weg = new AbortController(); // Überholtes streicht der Hintergrund aus der Warteschlange
    const t = window.setTimeout(() => {
      f(weg.signal)
        .then(w => {
          if (!weg.signal.aborted) setWert(() => w);
        })
        .catch(e => console.error(e));
    }, 60);
    return () => {
      weg.abort();
      window.clearTimeout(t);
    };
  }, abhaengig); // eslint-disable-line react-hooks/exhaustive-deps
  return wert;
}
// Ohne Angabe rechnet jede Welt mit ihrem eigenen Entnahme-Szenario. Beim Ändern bleibt der letzte Stand kurz stehen, aber nur,
// solange er zu demselben Szenario und denselben Jahren gehört. Sonst träfen alte Verläufe auf Jahre, die es nicht mehr gibt.
export function useSpannen(welten: Welt[], entnahme?: number): Partial<Record<Welt, Spanne>> {
  const { plan, heute, ui } = useApp();
  const sz = (z: Welt) => entnahme ?? szenarioVon(plan, z, ui.entnahme);
  const kennung = welten.map(z => `${z}.${sz(z)}`).join();
  const wert = useLangsam(
    async weg =>
      Object.fromEntries(
        await Promise.all(
          welten.map(async z => [`${z}.${sz(z)}`, await verlaeufe(plan, z, sz(z), heute, weg)] as const),
        ),
      ),
    [plan, heute, kennung],
  );
  return Object.fromEntries(
    welten.flatMap(z => {
      const v = wert?.[`${z}.${sz(z)}`];
      const jahre = v && ergebnisVon(plan, z, sz(z), heute).jahre;
      return v && v.jahre.length === jahre!.length && v.jahre[0]?.alter === jahre![0]?.alter ? [[z, v]] : [];
    }),
  );
}
export const useVorschlaege = (): Vorschlag[] | null => {
  const { plan, heute, ui } = useApp();
  return useLangsam(weg => vorschlaegeImHintergrund(plan, ui.entnahme, heute, weg), [plan, heute, ui.entnahme]);
};
export const useLohnt = (id: string): Lohnt | null => {
  const { plan, heute, ui } = useApp();
  return useLangsam(weg => lohntImHintergrund(plan, id, ui.entnahme, heute, weg), [plan, heute, id, ui.entnahme]);
};
export const useBeste = (): BesteAufteilung | null => {
  const { plan, heute, ui } = useApp();
  return useLangsam(weg => besteImHintergrund(plan, ui.entnahme, heute, weg), [plan, heute, ui.entnahme]);
};

// Betrag in der gewählten Sicht: heutige Kaufkraft oder wie später auf dem Konto
export function useKk() {
  const { plan } = useApp();
  return useCallback(
    (betrag: number, preisindex: number) => (plan.einstellungen.kaufkraft ? betrag / preisindex : betrag),
    [plan.einstellungen.kaufkraft],
  );
}
