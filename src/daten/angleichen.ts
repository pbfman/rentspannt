// Macht aus fremden Daten (Import, alter Speicher) einen gültigen Plan: Jedes Objekt entsteht aus den Startwerten,
// übernommen werden nur bekannte Felder mit passendem Typ.
import { pruefeDatei, type Wertedatei } from '../gesetz';
import { raeumeEreignisse } from './ereignisse';
import {
  leereSimulation,
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  MAX_PLAENE,
  SIM_IDS,
  type Ereignis,
  type Ich,
  type Plan,
  type Simulation,
  type Vorsorge,
} from './modell';

type Objekt = Record<string, unknown>;
const istObjekt = (x: unknown): x is Objekt => !!x && typeof x === 'object' && !Array.isArray(x);
const liste = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

// Felder, deren Startwert null ist: erlaubter Typ
const NULLBAR: Record<string, 'number' | 'string'> = {
  arbeitBis: 'number',
  rentenPlus: 'number',
  zusatzbeitrag: 'number',
  avdFoerderungBis: 'number',
  kapSteuerAb: 'number',
  sparBis: 'number',
  seit: 'string',
  vertragsbeginn: 'string',
  bis: 'number',
  ab: 'number',
  rendite: 'number',
  gesamtrendite: 'number',
  zuletztGesucht: 'string',
};

// Auswahlfelder: nur diese Werte sind erlaubt
const AUSWAHL: Record<string, readonly unknown[]> = {
  status: ['angestellt', 'selbst', 'alg', 'ohne'],
  kvAlter: ['gesetzlich', 'privat'],
  auszahlung: ['rente', 'kapital', 'plan'],
  erstattung: ['depot', 'ausgeben'],
  kinderzulage: ['ich', 'anderer'],
  briefHalbjahr: [1, 2],
  verwendung: ['behalten', 'ruhen', 'uebertragen'],
  boerse: ['normal', 'crash', 'schwach'],
  suche: ['aus', 'manuell', 'automatisch'],
};
const ART_ENTNAHME = ['aufbrauchen', 'erhalten', 'fest', 'prozent', 'leitplanken'];
const ART_EREIGNIS = ['arbeitszeit', 'gehalt', 'sparrate', 'einmalzahlung', 'ruhen'];

// Zahlen bleiben in einem Bereich, mit dem sich rechnen lässt (enger begrenzt die Oberfläche)
const ALTER: [number, number] = [0, 110];
const PROZENT: [number, number] = [0, 100];
const BEREICH: Record<string, [number, number]> = {
  beginn: ALTER,
  ab: ALTER,
  bis: ALTER,
  arbeitBis: ALTER,
  sparBis: ALTER,
  wunschAlter: ALTER,
  planBis: [66, 110],
  crashAlter: ALTER,
  jahre: [0, 60],
  versicherungsjahre: [0, 60],
  erziehungsjahre: [0, 3],
  kinder: [0, 20],
  alterJuengstes: [0, 17],
  gehaelter: [1, 20],
  arbeitszeit: [1, 100],
  steuerklasse: [1, 6],
  briefJahr: [2023, 2100],
  kapSteuerAb: [2000, 2200],
  avdFoerderungBis: [2000, 2200],
  zusatzbeitrag: [0, 10],
  kapSteuerSatz: PROZENT,
  inflation: [0, 20],
  gehaltPlus: [-10, 20],
  lohnPlus: [-10, 20],
  rentenPlus: [-10, 20],
  dynamik: [-10, 20],
  waechst: [-20, 20],
  rendite: [-20, 30],
  gesamtrendite: [-20, 30],
  renditeFonds: [-20, 30],
  renditeRest: [-20, 30],
  schwachRendite: [-20, 30],
  kosten: [0, 20],
  ter: [0, 20],
  schwankung: PROZENT,
  fondsanteil: PROZENT,
  garantie: PROZENT,
  teil: PROZENT,
  pauseAnteil: PROZENT,
  prozent: [0, 100],
  crash: PROZENT,
  schwachJahre: [0, 60],
  barreserve: [0, 20],
  rentenfaktor: [0, 200],
  rentenfaktorGarantiert: [0, 200],
  wert: [-1e9, 1e9],
};
const GELD: [number, number] = [0, 1e9];
const klemme = (name: string, x: unknown) =>
  typeof x === 'number' ? Math.min((BEREICH[name] ?? GELD)[1], Math.max((BEREICH[name] ?? GELD)[0], x)) : x;

// Nur echte Kalendertage ab 1900, die Rechnung geht nicht weiter zurück
export const istDatum = (x: unknown): x is string => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x) || x < '1900') return false;
  const d = new Date(`${x}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x && x < '2100';
};
const DATUM = ['geburtsdatum', 'seit', 'vertragsbeginn', 'zuletztGesucht'];

function passt(vorlage: unknown, wert: unknown, name: string): boolean {
  if (name in AUSWAHL) return AUSWAHL[name]!.includes(wert);
  if (DATUM.includes(name)) return istDatum(wert) || (wert === null && vorlage === null);
  if (vorlage === null)
    return wert === null || (typeof wert === NULLBAR[name] && (typeof wert !== 'number' || Number.isFinite(wert)));
  if (typeof vorlage === 'number')
    return (typeof wert === 'number' && Number.isFinite(wert)) || (wert === null && name in NULLBAR);
  if (Array.isArray(vorlage)) return Array.isArray(wert);
  return typeof wert === typeof vorlage;
}

export function uebernehme<T extends object>(vorlage: T, wert: unknown): T {
  const r = { ...vorlage } as Objekt;
  if (istObjekt(wert))
    for (const [k, v] of Object.entries(vorlage)) if (k in wert && passt(v, wert[k], k)) r[k] = klemme(k, wert[k]);
  return r as T;
}

const FABRIK = {
  gesetzlich: neueGesetzliche,
  betrieblich: neueBetriebliche,
  avd: neuesAvd,
  depot: neuesDepot,
  riester: neuesRiester,
  einnahme: neueEinnahme,
} as const;

// Bis Dezember 2026 gab es bei Kindererziehungszeiten nur „ich“ oder „anderer“
const mitErziehungsjahren = (x: Objekt): Objekt =>
  'erziehungszeiten' in x && !('erziehungsjahre' in x)
    ? { ...x, erziehungsjahre: x.erziehungszeiten === 'ich' ? 3 : 0 }
    : x;

export function vorsorgeAus(roh: unknown): Vorsorge | null {
  const x = istObjekt(roh) ? mitErziehungsjahren(roh) : roh;
  if (!istObjekt(x) || typeof x.art !== 'string' || !Object.hasOwn(FABRIK, x.art)) return null;
  const v = uebernehme<Vorsorge>(FABRIK[x.art as keyof typeof FABRIK]() as Vorsorge, x);
  if (!v.name.trim()) v.name = FABRIK[v.art]().name;
  v.name = v.name.slice(0, 60);
  if (
    (v.art === 'avd' && !['plan', 'rente'].includes(v.auszahlung)) ||
    (v.art === 'betrieblich' && !['rente', 'kapital'].includes(v.auszahlung))
  )
    v.auszahlung = FABRIK[v.art]().auszahlung as never;
  v.staende = liste(x.staende)
    .filter((s): s is { betrag: number; am: string } => istObjekt(s) && Number.isFinite(s.betrag) && istDatum(s.am))
    .map(s => ({ betrag: klemme('betrag', s.betrag) as number, am: s.am }))
    .sort((a, b) => (a.am < b.am ? -1 : 1));
  v.geschaetzt = liste(x.geschaetzt).filter((s): s is string => typeof s === 'string');
  if (istObjekt(x.pause)) v.pause = pauseAus(x.pause);
  if (x.aus === true) v.aus = true;
  if (v.art === 'depot')
    v.sparplaene = v.sparplaene
      .filter(istObjekt)
      .map(s => uebernehme({ name: '', rate: 0, ter: 0 }, s)) as typeof v.sparplaene;
  return v;
}

const ereignisseAus = (x: unknown): Ereignis[] =>
  liste(x)
    .filter(istObjekt)
    .filter(e => ART_EREIGNIS.includes(e.art as string))
    .slice(0, 100)
    .map((e, i) => ({
      ...uebernehme<Ereignis>({ id: `e${i}`, art: 'gehalt', ab: 40, wert: 0, an: true }, e),
      art: e.art as Ereignis['art'],
      ...(typeof e.vorsorge === 'string' ? { vorsorge: e.vorsorge } : {}),
    }));

const ichAus = (x: unknown): Ich => {
  const i = uebernehme(neuesIch(), x);
  i.ereignisse = ereignisseAus(i.ereignisse);
  return i;
};

// Abweichungen einer Simulation: nur Felder, die es gibt, mit passendem Typ
function abweichung(vorlage: object, roh: unknown): Objekt {
  const r: Objekt = {};
  const x = istObjekt(roh) ? mitErziehungsjahren(roh) : roh;
  if (istObjekt(x))
    for (const [k, v] of Object.entries(x)) {
      if (k === 'id' || k === 'art' || k === 'staende' || k === 'geschaetzt') continue;
      if (k === 'aus') {
        if (typeof v === 'boolean') r[k] = v;
      } else if (k === 'pause') {
        if (istObjekt(v)) r[k] = pauseAus(v);
      } else if (Object.hasOwn(vorlage, k) && passt((vorlage as Objekt)[k], v, k)) r[k] = klemme(k, v);
    }
  return r;
}
const pauseAus = (x: unknown) => uebernehme({ ab: 40, jahre: 0, beitrag: 0 }, x);

// Kennungen werden eindeutig und ohne Sonderzeichen; „neu“ merkt sich, wie ein Verweis jetzt heißt
function kennungen(vorsorgen: Vorsorge[], belegt: Set<string>, neu: Map<string, string>) {
  for (const v of vorsorgen) {
    const alt = v.id;
    let id = alt.replace(/[^\w-]/g, '_').slice(0, 60) || v.art;
    if (id === '__proto__' || id === 'constructor' || id === 'prototype') id = v.art;
    for (let n = 2, b = id; belegt.has(id); n++) id = `${b}-${n}`;
    belegt.add(id);
    v.id = id;
    if (!neu.has(alt)) neu.set(alt, id);
  }
}
// Gesetzliche Rente und AVD gibt es je Person nur einmal
const nurEinmal = (vorsorgen: Vorsorge[], vorher: Vorsorge[] = []) => {
  const da = new Set(vorher.map(v => v.art));
  return vorsorgen.filter(v => {
    if (v.art !== 'gesetzlich' && v.art !== 'avd') return true;
    if (da.has(v.art)) return false;
    da.add(v.art);
    return true;
  });
};

export function planAus(x: unknown): Plan {
  if (!istObjekt(x) || !istObjekt(x.ich) || !Array.isArray(x.vorsorgen))
    throw new Error('Das ist keine Sicherung von Rentspannt.');
  const p = neuerPlan();
  p.ich = ichAus(x.ich);
  p.vorsorgen = nurEinmal(x.vorsorgen.map(vorsorgeAus).filter((v): v is Vorsorge => !!v)).slice(0, 100);
  const belegt = new Set<string>();
  const neu = new Map<string, string>();
  kennungen(p.vorsorgen, belegt, neu);
  const verweise = (e: Ereignis[]) =>
    e.map(q => (q.vorsorge === undefined ? q : { ...q, vorsorge: neu.get(q.vorsorge) ?? q.vorsorge }));
  p.ich.ereignisse = verweise(p.ich.ereignisse);
  const sims: Simulation[] = liste(x.simulationen)
    .filter(istObjekt)
    .filter((s, i, alle) => SIM_IDS.includes(s.id as never) && alle.findIndex(q => q.id === s.id) === i)
    .slice(0, MAX_PLAENE)
    .map(s => {
      const dazu = nurEinmal(
        liste(s.dazu)
          .map(vorsorgeAus)
          .filter((v): v is Vorsorge => !!v),
        p.vorsorgen,
      );
      const hier = new Map(neu);
      kennungen(dazu, new Set(belegt), hier);
      const alle = [...p.vorsorgen, ...dazu];
      const vorsorgen = istObjekt(s.vorsorgen)
        ? Object.fromEntries(
            Object.entries(s.vorsorgen).flatMap(([id, a]) => {
              const v = alle.find(q => q.id === (hier.get(id) ?? id));
              return v ? [[v.id, abweichung(v, a)]] : [];
            }),
          )
        : {};
      const { ereignisse: kopie, ...ich } = abweichung(p.ich, s.ich) as Partial<Ich>;
      const sim: Simulation = { ...leereSimulation(s.id as Simulation['id']), ich, vorsorgen, dazu };
      // Bis Dezember 2026 hielt eine Simulation eine Kopie aller Ereignisse. Übrig bleibt, was sie ein- oder ausgeschaltet hat.
      if (kopie) sim.ereignisAn = Object.fromEntries(ereignisseAus(kopie).map(e => [e.id, e.an]));
      if (istObjekt(s.ereignisAn))
        sim.ereignisAn = Object.fromEntries(
          Object.entries(s.ereignisAn).filter((x): x is [string, boolean] => typeof x[1] === 'boolean'),
        );
      if (Array.isArray(s.ereignisseDazu))
        sim.ereignisseDazu = ereignisseAus(s.ereignisseDazu).map((e, i) => ({
          ...e,
          id: p.ich.ereignisse.some(x => x.id === e.id) ? `${e.id}-${i}` : e.id,
          ...(e.vorsorge === undefined ? {} : { vorsorge: hier.get(e.vorsorge) ?? e.vorsorge }),
        }));
      if (typeof s.name === 'string') sim.name = s.name.slice(0, 40);
      if (typeof s.entnahme === 'number') sim.entnahme = s.entnahme;
      return sim;
    });
  if (sims.length) p.simulationen = sims;
  const ent = liste(x.entnahmen)
    .filter(istObjekt)
    .slice(0, MAX_PLAENE)
    .map((e, i) => {
      const n = uebernehme(neueEntnahme(i + 1), e);
      n.art = (ART_ENTNAHME.includes(e.art as string) ? e.art : 'aufbrauchen') as typeof n.art;
      if (typeof e.name === 'string') n.name = e.name.slice(0, 40);
      return n;
    });
  // Nummern 1 bis 10, jede nur einmal; gültige bleiben, wie sie sind
  const nummern = new Set<number>();
  for (const e of ent) {
    if (!Number.isInteger(e.id) || e.id < 1 || e.id > MAX_PLAENE || nummern.has(e.id))
      e.id = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find(i => !nummern.has(i) && !ent.some(x => x !== e && x.id === i)) ?? 0;
    nummern.add(e.id);
  }
  if (ent.length) p.entnahmen = ent.filter(e => e.id > 0);
  for (const s of p.simulationen) if (!p.entnahmen.some(e => e.id === s.entnahme)) delete s.entnahme;
  if (istObjekt(x.gesetz)) {
    p.gesetz = uebernehme(p.gesetz, x.gesetz);
    p.gesetz.nachgeladen = p.gesetz.nachgeladen.filter((d): d is Wertedatei => !pruefeDatei(d).length);
    p.gesetz.abgelehnt = p.gesetz.abgelehnt.filter(s => typeof s === 'string');
    p.gesetz.entwuerfe = p.gesetz.entwuerfe.filter(s => typeof s === 'string');
    p.gesetz.protokoll = liste(x.gesetz.protokoll)
      .filter(istObjekt)
      .map(u => ({ ...uebernehme({ am: '', paket: '', ids: [] as string[] }, u) }));
  }
  p.einstellungen = uebernehme(p.einstellungen, x.einstellungen);
  if (!p.entnahmen.some(e => e.id === p.einstellungen.szenario)) p.einstellungen.szenario = p.entnahmen[0]!.id;
  raeumeEreignisse(p);
  return p;
}
