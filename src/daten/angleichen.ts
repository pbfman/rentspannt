// Macht aus fremden Daten (Import, alter Speicher) einen gültigen Plan: Jedes Objekt entsteht aus den Startwerten,
// übernommen werden nur bekannte Felder mit passendem Typ.
import { pruefeDatei, type Wertedatei } from '../gesetz';
import {
  leereSimulation, neueBetriebliche, neueEinnahme, neueEntnahme, neueGesetzliche, neuerPlan, neuesAvd, neuesDepot, neuesIch, neuesRiester,
  MAX_PLAENE, SIM_IDS, type Ereignis, type Ich, type Plan, type Simulation, type Vorsorge,
} from './modell';

type Objekt = Record<string, unknown>;
const istObjekt = (x: unknown): x is Objekt => !!x && typeof x === 'object' && !Array.isArray(x);
const liste = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

// Felder, deren Startwert null ist: erlaubter Typ
const NULLBAR: Record<string, 'number' | 'string'> = { arbeitBis: 'number', rentenPlus: 'number', kapSteuerAb: 'number', sparBis: 'number', seit: 'string', vertragsbeginn: 'string', bis: 'number', ab: 'number', rendite: 'number', zuletztGesucht: 'string' };

function passt(vorlage: unknown, wert: unknown, name: string): boolean {
  if (vorlage === null) return wert === null || (typeof wert === NULLBAR[name] && (typeof wert !== 'number' || Number.isFinite(wert)));
  if (typeof vorlage === 'number') return (typeof wert === 'number' && Number.isFinite(wert)) || (wert === null && name in NULLBAR);
  if (Array.isArray(vorlage)) return Array.isArray(wert);
  return typeof wert === typeof vorlage;
}

export function uebernehme<T extends object>(vorlage: T, wert: unknown): T {
  const r = { ...vorlage } as Objekt;
  if (istObjekt(wert)) for (const [k, v] of Object.entries(vorlage)) if (k in wert && passt(v, wert[k], k)) r[k] = wert[k];
  return r as T;
}

const FABRIK = { gesetzlich: neueGesetzliche, betrieblich: neueBetriebliche, avd: neuesAvd, depot: neuesDepot, riester: neuesRiester, einnahme: neueEinnahme } as const;

export function vorsorgeAus(x: unknown): Vorsorge | null {
  if (!istObjekt(x) || typeof x.art !== 'string' || !Object.hasOwn(FABRIK, x.art)) return null;
  const v = uebernehme<Vorsorge>(FABRIK[x.art as keyof typeof FABRIK]() as Vorsorge, x);
  v.staende = liste(x.staende).filter((s): s is { betrag: number; am: string } => istObjekt(s) && Number.isFinite(s.betrag) && typeof s.am === 'string');
  v.geschaetzt = liste(x.geschaetzt).filter((s): s is string => typeof s === 'string');
  if (istObjekt(x.pause)) v.pause = uebernehme({ ab: 40, jahre: 0, beitrag: 0 }, x.pause);
  if (x.aus === true) v.aus = true;
  if (v.art === 'depot') v.sparplaene = v.sparplaene.map(s => uebernehme({ name: '', rate: 0, ter: 0 }, s));
  return v;
}

const ereignisseAus = (x: unknown): Ereignis[] => liste(x).map(e => uebernehme<Ereignis>({ id: '', art: 'gehalt', ab: 40, wert: 0, an: true }, e)).map((e, i) => {
  const v = liste(x)[i] as Objekt;
  return typeof v?.vorsorge === 'string' ? { ...e, vorsorge: v.vorsorge } : e;
});

const ichAus = (x: unknown): Ich => { const i = uebernehme(neuesIch(), x); i.ereignisse = ereignisseAus(i.ereignisse); if (!/^\d{4}-\d{2}-\d{2}$/.test(i.geburtsdatum)) i.geburtsdatum = neuesIch().geburtsdatum; return i; };

// Abweichungen einer Simulation: nur Felder, die es gibt, mit passendem Typ
function abweichung(vorlage: object, x: unknown): Objekt {
  const r: Objekt = {};
  if (istObjekt(x)) for (const [k, v] of Object.entries(x)) {
    if ((k === 'aus' && typeof v === 'boolean') || (k === 'pause' && istObjekt(v))) r[k] = v;
    else if (Object.hasOwn(vorlage, k) && passt((vorlage as Objekt)[k], v, k) && k !== 'id' && k !== 'art') r[k] = v;
  }
  return r;
}

export function planAus(x: unknown): Plan {
  if (!istObjekt(x) || !istObjekt(x.ich) || !Array.isArray(x.vorsorgen)) throw new Error('Das ist keine Sicherung von Rentspannt.');
  const p = neuerPlan();
  p.ich = ichAus(x.ich);
  p.vorsorgen = x.vorsorgen.map(vorsorgeAus).filter((v): v is Vorsorge => !!v);
  const sims: Simulation[] = liste(x.simulationen).filter(istObjekt).filter(s => SIM_IDS.includes(s.id as never)).slice(0, MAX_PLAENE).map(s => {
    const dazu = liste(s.dazu).map(vorsorgeAus).filter((v): v is Vorsorge => !!v), alle = [...p.vorsorgen, ...dazu];
    const vorsorgen = istObjekt(s.vorsorgen) ? Object.fromEntries(Object.entries(s.vorsorgen).flatMap(([id, a]) => { const v = alle.find(q => q.id === id); return v ? [[id, abweichung(v, a)]] : []; })) : {};
    const ich = abweichung(p.ich, s.ich) as Partial<Ich>;
    if (ich.ereignisse) ich.ereignisse = ereignisseAus(ich.ereignisse);
    const sim: Simulation = { ...leereSimulation(s.id as Simulation['id']), ich, vorsorgen, dazu };
    if (typeof s.name === 'string') sim.name = s.name.slice(0, 40);
    return sim;
  });
  if (sims.length) p.simulationen = sims;
  const ent = liste(x.entnahmen).filter(istObjekt).slice(0, MAX_PLAENE).map((e, i) => { const n = uebernehme(neueEntnahme(i + 1), e); if (typeof e.name === 'string') n.name = e.name.slice(0, 40); return n; });
  if (ent.length) p.entnahmen = ent;
  if (istObjekt(x.gesetz)) {
    p.gesetz = uebernehme(p.gesetz, x.gesetz);
    p.gesetz.nachgeladen = p.gesetz.nachgeladen.filter((d): d is Wertedatei => !pruefeDatei(d).length);
    p.gesetz.abgelehnt = p.gesetz.abgelehnt.filter(s => typeof s === 'string');
    p.gesetz.entwuerfe = p.gesetz.entwuerfe.filter(s => typeof s === 'string');
    p.gesetz.protokoll = liste(x.gesetz.protokoll).filter(istObjekt).map(u => ({ ...uebernehme({ am: '', paket: '', ids: [] as string[] }, u) }));
  }
  p.einstellungen = uebernehme(p.einstellungen, x.einstellungen);
  return p;
}
