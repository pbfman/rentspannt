// Datenmodell: gespeichert werden nur Eingaben, nie Ergebnisse. Felder und Startwerte aus docs/eingaben.md.
import type { Wertedatei } from '../gesetz/format';

export type Status = 'angestellt' | 'selbst' | 'alg' | 'ohne';
export type Art = 'gesetzlich' | 'betrieblich' | 'avd' | 'depot' | 'riester' | 'einnahme';

export interface Ereignis {
  id: string;
  art: 'arbeitszeit' | 'gehalt' | 'sparrate' | 'einmalzahlung' | 'ruhen';
  ab: number;
  wert: number;
  vorsorge?: string;
  an: boolean;
}

export interface Ich {
  geburtsdatum: string;
  kinder: number; // Kinder, für die es Kindergeld gibt
  alterJuengstes: number;
  erwachseneKinder: boolean;
  status: Status;
  brutto: number;
  gehaelter: number;
  arbeitszeit: number;
  arbeitBis: number | null;
  verheiratet: boolean;
  kvAlter: 'gesetzlich' | 'privat';
  pkvBeitrag: number;
  kirche: boolean;
  bundesland: string;
  steuerklasse: number;
  wunsch: number;
  wunschAlter: number;
  // Annahmen für die Zukunft, alle in Prozent je Jahr
  inflation: number;
  gehaltPlus: number;
  lohnPlus: number;
  rentenPlus: number | null; // null: 2,8 % bis 2040, danach 2,6 %
  steuergrenzenWachsen: boolean;
  zusatzbeitrag: number | null; // Krankenkasse in Prozent, null: Durchschnitt laut Wertedatei
  avdFoerderungBis: number | null; // Test: letztes Jahr mit Zulagen und Steuervorteil im AVD, null: bleibt wie im Gesetz
  kapSteuerSatz: number;
  kapSteuerAb: number | null; // Test: andere Steuer auf Depotgewinne ab einem Jahr
  ereignisse: Ereignis[];
}

export interface Pause {
  ab: number;
  jahre: number;
  beitrag: number;
}
export interface Stand {
  betrag: number;
  am: string;
}

interface Basis {
  id: string;
  name: string;
  beginn: number;
  pause?: Pause;
  staende: Stand[];
  geschaetzt: string[];
  aus?: boolean;
}
export interface Gesetzlich extends Basis {
  art: 'gesetzlich';
  rente: number;
  versicherungsjahre: number;
  rentenPlus: number | null;
  schwerbehindert: boolean;
  pauseAnteil: number;
  briefJahr: number;
  briefHalbjahr: 1 | 2;
  erziehungsjahre: number;
} // erziehungsjahre: eigener Anteil an den drei Jahren je Kind
export interface Betrieblich extends Basis {
  art: 'betrieblich';
  eigen: number;
  zuschuss: number;
  rentenfaktor: number;
  rentenfaktorGarantiert: number;
  garantie: number;
  fondsanteil: number;
  gesamtrendite: number | null; // eine Rendite für den ganzen Vertrag, wenn sich der Fondsanteil laufend ändert; null: Fonds und Rest getrennt
  mindestrente: number;
  garantiekapital: number; // laut Vertrag, 0: nicht bekannt
  renditeFonds: number;
  renditeRest: number;
  kosten: number;
  dynamik: number;
  auszahlung: 'rente' | 'kapital';
  seit: string | null;
}
export interface Avd extends Basis {
  art: 'avd';
  beitrag: number;
  kinderzulage: 'ich' | 'anderer';
  auszahlung: 'plan' | 'rente';
  planBis: number;
  rentenfaktor: number;
  teil: number;
  rendite: number;
  kosten: number;
  garantie: number;
  dynamik: number;
  erstattung: 'depot' | 'ausgeben';
}
export interface Sparplan {
  name: string;
  rate: number;
  ter: number;
}
export interface Depot extends Basis {
  art: 'depot';
  sparrate: number;
  einstand: number;
  kosten: number;
  rendite: number;
  schwankung: number;
  dynamik: number;
  sparBis: number | null;
  einmalig: number;
  freistellung: number;
  aktienfonds: boolean;
  ausschuettend: boolean;
  seit: string | null;
  sparplaene: Sparplan[];
}
export interface Riester extends Basis {
  art: 'riester';
  verwendung: 'behalten' | 'ruhen' | 'uebertragen';
  vertragsbeginn: string | null;
  eingezahlt: number; // Summe der Beiträge laut Jahresmitteilung, bei manchen Anbietern samt Zulagen
  zulagen: number; // Summe der Zulagen, wenn die Mitteilung sie extra nennt
  garantierteRente: number; // im Monat, ohne weitere Beiträge. 0: nicht bekannt
  beitrag: number;
  zulageImJahr: number;
  erstattung: 'depot' | 'ausgeben'; // Steuervorteil auf die laufenden Beiträge
  rendite: number;
  kosten: number;
  rentenfaktor: number;
  wechselkosten: number;
}
export interface Einnahme extends Basis {
  art: 'einnahme';
  betrag: number;
  steuerpflichtig: boolean;
  waechst: number;
  bis: number | null;
}

export type Vorsorge = Gesetzlich | Betrieblich | Avd | Depot | Riester | Einnahme;

export type SimId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
export const SIM_IDS: SimId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
export type Welt = 'aktuell' | SimId;

export interface Simulation {
  id: SimId;
  name?: string;
  ich: Partial<Omit<Ich, 'ereignisse'>>;
  vorsorgen: Record<string, Record<string, unknown>>; // Abweichungen je Posten, „aus“ blendet aus
  dazu: Vorsorge[];
  ereignisAn?: Record<string, boolean>; // Ereignisse aus „Aktuell“, die hier anders ein- oder ausgeschaltet sind
  ereignisseDazu?: Ereignis[]; // Ereignisse nur in dieser Simulation
  entnahme?: number; // eigenes Entnahme-Szenario; ohne Angabe gilt das von „Aktuell“
}

export type EntnahmeArt = 'aufbrauchen' | 'erhalten' | 'fest' | 'prozent' | 'leitplanken';
export interface Entnahme {
  id: number;
  name?: string;
  art: EntnahmeArt;
  ab: number | null;
  bis: number;
  einmal: number;
  betrag: number;
  prozent: number;
  rendite: number | null;
  boerse: 'normal' | 'crash' | 'schwach';
  crash: number;
  crashAlter: number;
  schwachJahre: number;
  schwachRendite: number;
  untergrenze: number;
  obergrenze: number;
  barreserve: number;
}

export interface Uebernahme {
  am: string;
  paket: string;
  ids: string[];
}
export interface GesetzStand {
  abgelehnt: string[]; // Schlüssel „id@jahr“, deren neuer Wert nicht übernommen wurde
  entwuerfe: string[]; // zugeschaltete Entwürfe (Schlüssel „id@jahr“)
  nachgeladen: Wertedatei[];
  protokoll: Uebernahme[];
  suche: 'aus' | 'manuell' | 'automatisch';
  zuletztGesucht: string | null;
}
export interface Einstellungen {
  experte: boolean;
  kaufkraft: boolean;
  szenario: number;
} // szenario: Entnahme, mit der „Aktuell“ rechnet

export interface Plan {
  version: 1;
  ich: Ich;
  vorsorgen: Vorsorge[];
  simulationen: Simulation[];
  entnahmen: Entnahme[];
  gesetz: GesetzStand;
  einstellungen: Einstellungen;
}

export const MAX_PLAENE = 10;
export const MAX_ZEIGEN = 5;

export const neueId = (art: string) => `${art}-${Math.random().toString(36).slice(2, 9)}`;

export const neuesIch = (teil: Partial<Ich> = {}): Ich => ({
  geburtsdatum: '1991-01-01',
  kinder: 0,
  alterJuengstes: 5,
  erwachseneKinder: false,
  status: 'angestellt',
  brutto: 4000,
  gehaelter: 12,
  arbeitszeit: 100,
  arbeitBis: null,
  verheiratet: false,
  kvAlter: 'gesetzlich',
  pkvBeitrag: 600,
  kirche: false,
  bundesland: '',
  steuerklasse: 1,
  wunsch: 2200,
  wunschAlter: 67,
  inflation: 2,
  gehaltPlus: 2.5,
  lohnPlus: 3,
  rentenPlus: null,
  steuergrenzenWachsen: true,
  zusatzbeitrag: null,
  avdFoerderungBis: null,
  kapSteuerSatz: 25,
  kapSteuerAb: null,
  ereignisse: [],
  ...teil,
});

// Eine Rendite für den ganzen Vertrag, gemischt aus Fonds und Rest
export const gemischteRendite = (v: Pick<Betrieblich, 'fondsanteil' | 'renditeFonds' | 'renditeRest'>) =>
  Math.round((v.fondsanteil * v.renditeFonds + (100 - v.fondsanteil) * v.renditeRest) / 10) / 10;

const basis = (art: Art, name: string) => ({
  id: neueId(art),
  name,
  beginn: 67,
  staende: [] as Stand[],
  geschaetzt: [] as string[],
});

export const neueGesetzliche = (t: Partial<Gesetzlich> = {}): Gesetzlich => ({
  ...basis('gesetzlich', 'Gesetzliche Rente'),
  art: 'gesetzlich',
  rente: 1500,
  versicherungsjahre: 15,
  rentenPlus: null,
  schwerbehindert: false,
  pauseAnteil: 0,
  briefJahr: 2026,
  briefHalbjahr: 2,
  erziehungsjahre: 0,
  ...t,
});
export const neueBetriebliche = (t: Partial<Betrieblich> = {}): Betrieblich => ({
  ...basis('betrieblich', 'Betriebliche Altersvorsorge'),
  art: 'betrieblich',
  eigen: 100,
  zuschuss: 15,
  rentenfaktor: 27,
  rentenfaktorGarantiert: 24,
  garantie: 100,
  fondsanteil: 50,
  gesamtrendite: null,
  mindestrente: 0,
  garantiekapital: 0,
  renditeFonds: 6,
  renditeRest: 3,
  kosten: 1,
  dynamik: 0,
  auszahlung: 'rente',
  seit: null,
  ...t,
});
export const neuesAvd = (t: Partial<Avd> = {}): Avd => ({
  ...basis('avd', 'Altersvorsorgedepot'),
  art: 'avd',
  beitrag: 150,
  kinderzulage: 'ich',
  auszahlung: 'plan',
  planBis: 95,
  rentenfaktor: 28,
  teil: 0,
  rendite: 6,
  kosten: 0.5,
  garantie: 0,
  dynamik: 0,
  erstattung: 'depot',
  ...t,
});
// Ein neuer Auszahlplan reicht so weit wie das Entnahme-Szenario. Sonst bricht das Einkommen ab, obwohl das Depot noch zahlt.
export const planBisZu = (bis: number) => Math.min(105, Math.max(95, bis));
export const neuesDepot = (t: Partial<Depot> = {}): Depot => ({
  ...basis('depot', 'Depot'),
  art: 'depot',
  sparrate: 100,
  einstand: 0,
  kosten: 0.2,
  rendite: 6,
  schwankung: 16,
  dynamik: 1,
  sparBis: null,
  einmalig: 0,
  freistellung: 1000,
  aktienfonds: true,
  ausschuettend: false,
  seit: null,
  sparplaene: [],
  ...t,
});
// Höchstens 150 € für den alten und 150 € für den neuen Anbieter (§ 1 Abs. 1 Satz 3 und 4 AltZertG). Oft ist es weniger.
export const WECHSELKOSTEN = 300;
export const neuesRiester = (t: Partial<Riester> = {}): Riester => ({
  ...basis('riester', 'Riester-Vertrag'),
  art: 'riester',
  verwendung: 'ruhen',
  vertragsbeginn: null,
  eingezahlt: 0,
  zulagen: 0,
  garantierteRente: 0,
  beitrag: 0,
  zulageImJahr: 0,
  erstattung: 'depot',
  rendite: 1.7,
  kosten: 0,
  rentenfaktor: 27,
  wechselkosten: WECHSELKOSTEN,
  ...t,
});
export const neueEinnahme = (t: Partial<Einnahme> = {}): Einnahme => ({
  ...basis('einnahme', 'Weitere Einnahme'),
  art: 'einnahme',
  betrag: 300,
  steuerpflichtig: true,
  waechst: 2,
  bis: null,
  ...t,
});

export const neueEntnahme = (id: number, t: Partial<Entnahme> = {}): Entnahme => ({
  id,
  art: 'aufbrauchen',
  ab: null,
  bis: 95,
  einmal: 0,
  betrag: 1000,
  prozent: 4,
  rendite: null,
  boerse: 'normal',
  crash: 40,
  crashAlter: 68,
  schwachJahre: 10,
  schwachRendite: 1,
  untergrenze: 500,
  obergrenze: 3000,
  barreserve: 0,
  ...t,
});

export const leereSimulation = (id: SimId): Simulation => ({ id, ich: {}, vorsorgen: {}, dazu: [] });
export const istLeer = (s: Simulation) =>
  !Object.keys(s.ich).length &&
  !Object.keys(s.vorsorgen).length &&
  !s.dazu.length &&
  s.entnahme === undefined &&
  !Object.keys(s.ereignisAn ?? {}).length &&
  !s.ereignisseDazu?.length;

export const neuerPlan = (t: Partial<Plan> = {}): Plan => ({
  version: 1,
  ich: neuesIch(),
  vorsorgen: [],
  simulationen: [leereSimulation('A')],
  entnahmen: [neueEntnahme(1)],
  gesetz: { abgelehnt: [], entwuerfe: [], nachgeladen: [], protokoll: [], suche: 'manuell', zuletztGesucht: null },
  einstellungen: { experte: false, kaufkraft: true, szenario: 1 },
  ...t,
});

export const BUNDESLAENDER = [
  'Baden-Württemberg',
  'Bayern',
  'Berlin',
  'Brandenburg',
  'Bremen',
  'Hamburg',
  'Hessen',
  'Mecklenburg-Vorpommern',
  'Niedersachsen',
  'Nordrhein-Westfalen',
  'Rheinland-Pfalz',
  'Saarland',
  'Sachsen',
  'Sachsen-Anhalt',
  'Schleswig-Holstein',
  'Thüringen',
];
