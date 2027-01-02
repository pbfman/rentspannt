// Was alle Teile der Jahresschleife gemeinsam brauchen: Auftrag, Ergebnis, Zeitrechnung und Ereignisse
import type { Entnahme, Ereignis, Ich, Vorsorge } from '../daten/modell';
import type { Grundlage } from './annahmen';
import type { Einmalig, Jahr, PostenJahr, Rente } from './ergebnis';
import { P } from './finanz';
import type { Kern, Tarifjahr } from './kern';
import { alterAm, beginnMonat, monateZwischen, monatVon, teile } from './zeit';

export interface Auftrag {
  ich: Ich;
  vorsorgen: Vorsorge[];
  entnahme: Entnahme;
  heute: string;
  welt: Grundlage;
  referenz: { brutto: number; gehaelter: number; eigen: number }; // „Aktuell“, für die Rentenpunkte laut Rentenbrief
  zufall?: Float64Array | null;
  ziel?: number; // nur für die Gegenprobe: Netto im Monat in heutiger Kaufkraft, das Depot füllt auf
}

// Zwischenwerte je Vorsorge, für den Rechenweg
export interface PostenDetail {
  briefWert: number; // Rentenwert, mit dem der Rentenbrief gerechnet ist
  stand0: number;
  standJetzt: number;
  uebertragen: number; // aus Riester-Verträgen ins AVD, nach Kosten
  beginnPreis: number;
  garantiertKapital: number;
  einzahlungen: number;
  zulagen: number;
  kapitalBeginn: number;
  rentenfaktor: number;
  garantiert: number;
  vollBrutto: number;
  vollMonate: number;
  steuerpflichtig: number;
  punkteBrief: number;
  punkteDelta: number;
  rentenwert: number;
}

export interface EntnahmeLauf {
  aufEinmal: { brutto: number; steuer: number; netto: number };
  ab: number;
  kapital: number;
  preisindex: number;
  leerAlter: number | null;
  bis: number;
  verlauf: { alter: number; stand: number; preisindex: number }[];
}

export interface Lauf {
  jahre: Jahr[];
  einmalig: Einmalig[];
  rente: Rente | null;
  detail: Map<string, PostenDetail>;
  avdAb: number | null;
  vollIndex: number;
  arbeitBis: number;
  alterHeute: number;
  hinweise: string[];
  entnahme: EntnahmeLauf | null;
  steuerVoll: { zvE: number; steuer: number; kassenbeitragRente: number };
}

const leereZeile = (id: string): PostenJahr => ({
  id,
  einzahlung: 0,
  zulage: 0,
  steuervorteil: 0,
  stand: 0,
  zufluss: 0,
  rendite: 0,
  kosten: 0,
  auszahlung: 0,
  steuerJahr: 0,
  pflege: 0,
  brutto: 0,
  krankenkasse: 0,
  steuer: 0,
  netto: 0,
});
const leeresDetail = (): PostenDetail => ({
  briefWert: 0,
  stand0: 0,
  standJetzt: 0,
  uebertragen: 0,
  beginnPreis: 0,
  garantiertKapital: 0,
  einzahlungen: 0,
  zulagen: 0,
  kapitalBeginn: 0,
  rentenfaktor: 0,
  garantiert: 0,
  vollBrutto: 0,
  vollMonate: 0,
  steuerpflichtig: 0,
  punkteBrief: 0,
  punkteDelta: 0,
  rentenwert: 0,
});

// Der Rahmen eines Laufs: Zeitrechnung in Monaten, Ereignisse, Einzelheiten je Vorsorge
export class Rahmen {
  readonly ich: Ich;
  readonly K: Kern;
  readonly A: Grundlage['A'];
  readonly werte: Grundlage['werte'];
  readonly amtlich: Grundlage['amtlich'];
  readonly heute: { jahr: number; monat: number; tag: number };
  readonly start: number; // ab dem Monat nach heute wird gerechnet
  readonly startJahr: number;
  readonly basisJahr: number; // das Jahr von heute, ab dem Gehalt und Beiträge jährlich steigen
  readonly geburtsjahr: number;
  readonly alterHeute: number;
  readonly hinweise: string[] = [];
  readonly detail: Map<string, PostenDetail>;
  private readonly ereignisse: Ereignis[];

  constructor(readonly a: Auftrag) {
    this.ich = a.ich;
    this.K = a.welt.K;
    this.A = a.welt.A;
    this.werte = a.welt.werte;
    this.amtlich = a.welt.amtlich;
    this.heute = teile(a.heute);
    this.basisJahr = this.heute.jahr;
    this.start = monatVon(a.heute) + 1;
    this.startJahr = Math.floor(this.start / 12);
    this.geburtsjahr = teile(a.ich.geburtsdatum).jahr;
    this.alterHeute = alterAm(a.ich.geburtsdatum, a.heute);
    this.detail = new Map(a.vorsorgen.map(v => [v.id, leeresDetail()]));
    // Nach Alter sortiert zählt immer das jeweils letzte. Was in einem früheren Alter lag, steckt schon in den heutigen Angaben.
    this.ereignisse = a.ich.ereignisse.filter(e => e.an && e.ab >= this.alterHeute).sort((x, y) => x.ab - y.ab);
  }

  // Monat, in dem eine Zahlung ab diesem Alter beginnt
  ab = (alter: number) => beginnMonat(this.ich.geburtsdatum, alter);
  // Monate eines Jahres zwischen „von“ und „bis“, nie in der Vergangenheit
  monate = (jahr: number, von: number, bis: number) => this.K.monthsIn(jahr, Math.max(von, this.start), bis);
  // Jahre vom Beginn der Rechnung bis zur Mitte der Monate, die in diesem Jahr noch kommen. Auf den Monat genau, damit an Neujahr
  // nicht ein ganzes Jahr Inflation auf einmal wegfällt.
  abstand = (jahr: number) => ((Math.max(jahr * 12, this.start) + (jahr + 1) * 12) / 2 - this.start) / 12;
  // Preisniveau gegenüber heute. Geteilt durch diese Zahl steht ein späterer Betrag in heutiger Kaufkraft.
  preis = (jahr: number) => Math.pow(1 + this.A.inflation, this.abstand(jahr));
  D = (id: string) => this.detail.get(id)!;

  // Der letzte eingetragene Stand und wie viele Monate er alt ist
  stand = (v: Vorsorge) => v.staende.at(-1)?.betrag ?? 0;
  standAlter = (v: Vorsorge) => (v.staende.at(-1) ? monateZwischen(v.staende.at(-1)!.am, this.a.heute) : 0);
  // Was seitdem daraus geworden ist: Der alte Stand wächst, dazu kommen die Beiträge bis zum Monat „bis“. rate gilt im Monat und wächst
  // ab der Mitte ihres Monats. Eine Pause oder ein ruhender Vertrag zählt, eine Dynamik nicht.
  standHeute(
    v: Vorsorge,
    rate: number,
    imJahr: number,
    bis: number,
    { zulage = () => 0, von = 0 }: { zulage?: (monat: number) => number; von?: number } = {},
  ): { stand: number; eingezahlt: number } {
    const alter = this.standAlter(v);
    const [pauseAb, pauseBis] = this.pauseFenster(v);
    let eingezahlt = 0;
    let gewartet = 0; // Beiträge mal Monate bis heute
    for (let m = Math.max(von, this.start - alter); m < Math.min(bis, this.start); m++) {
      const imJahrAlt = Math.floor(m / 12) - this.geburtsjahr;
      if (this.ruht(imJahrAlt, v.id)) continue;
      const beitrag =
        m >= pauseAb && m < pauseBis ? v.pause!.beitrag : this.ereignis(imJahrAlt, v.id, 'sparrate', rate) + zulage(m);
      eingezahlt += beitrag;
      gewartet += beitrag * (this.start - m - 0.5);
    }
    const wachstum = eingezahlt ? Math.pow(1 + imJahr, gewartet / eingezahlt / 12) : 1;
    return { stand: this.stand(v) * Math.pow(1 + imJahr, alter / 12) + eingezahlt * wachstum, eingezahlt };
  }

  pauseFenster = (v: Vorsorge): [number, number] =>
    v.pause && v.pause.jahre > 0 ? [this.ab(v.pause.ab), this.ab(v.pause.ab + v.pause.jahre)] : [0, 0];
  pauseMonate = (v: Vorsorge, jahr: number, von: number, bis: number) => {
    const [x, y] = this.pauseFenster(v);
    return this.monate(jahr, Math.max(x, von), Math.min(y, bis));
  };

  // Wert des letzten Ereignisses dieser Art, sonst „sonst“
  ereignis(alter: number, vorsorge: string | undefined, art: Ereignis['art'], sonst: number): number {
    let wert = sonst;
    for (const e of this.ereignisse) if (e.art === art && e.vorsorge === vorsorge && alter >= e.ab) wert = e.wert;
    return wert;
  }
  ruht = (alter: number, id: string) =>
    this.ereignisse.some(e => e.art === 'ruhen' && e.vorsorge === id && alter >= e.ab);
  einmalzahlungen(jahr: number, id: string): number {
    const alter = jahr - this.geburtsjahr;
    const faellig = (e: Ereignis) => e.ab === alter || (jahr === this.startJahr && e.ab === this.alterHeute);
    return this.ereignisse.reduce(
      (summe, e) => summe + (e.art === 'einmalzahlung' && e.vorsorge === id && faellig(e) ? e.wert : 0),
      0,
    );
  }
  // Wie sich das eigene Gehalt gegenüber heute entwickelt hat
  gehaltFaktor(jahr: number): number {
    const alter = jahr - this.geburtsjahr;
    const voll = this.ich.arbeitszeit || 100;
    let f =
      Math.pow(1 + P(this.ich.gehaltPlus), jahr - this.basisJahr) *
      (this.ereignis(alter, undefined, 'arbeitszeit', this.ich.arbeitszeit) / voll);
    for (const e of this.ereignisse) if (e.art === 'gehalt' && alter >= e.ab) f *= 1 + P(e.wert);
    return f;
  }
}

// Ein Jahr der Rechnung mit seinen Gesetzeswerten und den Zeilen je Vorsorge
export class Jahreslage {
  readonly alter: number;
  readonly n: number; // Jahre seit heute
  readonly preis: number;
  readonly restMonate: number; // im ersten Jahr zählen nur die restlichen Monate
  readonly teilJahr: number;
  readonly zeilen: Map<string, PostenJahr>;
  readonly monate = new Map<string, number>(); // Monate mit Auszahlung je Vorsorge
  private readonly zufall: number | null;

  constructor(
    readonly r: Rahmen,
    readonly j: number,
    readonly L: Tarifjahr,
    ids: string[],
  ) {
    this.alter = j - r.geburtsjahr;
    this.n = j - r.basisJahr;
    this.preis = r.preis(j);
    this.restMonate = r.monate(j, 0, Infinity);
    this.teilJahr = this.restMonate / 12;
    this.zeilen = new Map(ids.map(id => [id, leereZeile(id)]));
    const reihe = r.a.zufall;
    this.zufall = reihe ? reihe[Math.min(this.n, reihe.length - 1)]! : null;
  }

  zeile = (id: string) => this.zeilen.get(id)!;
  // Rendite dieses Jahres: im Börsenverlauf schwankt sie, sonst ist sie gleichmäßig
  boerse = (rendite: number, schwankung: number) =>
    this.zufall === null ? rendite : (1 + rendite) * Math.exp(schwankung * this.zufall) - 1;
  // Rendite und Kosten im ersten Jahr nur anteilig
  imRest = (rendite: number, kosten: number) =>
    this.teilJahr === 1 ? rendite : Math.pow(Math.max(0.01, 1 + rendite - kosten), this.teilJahr) - 1 + kosten;

  // Laufende Beiträge des Jahres: Rate in den Sparmonaten, eigener Beitrag in der Pause
  beitraege(v: Vorsorge, rateHeute: number, dynamik: number, sparMonate: number, pauseMonate: number): number {
    const { r, alter, n } = this;
    const ruht = r.ruht(alter, v.id);
    const rate = ruht ? 0 : r.ereignis(alter, v.id, 'sparrate', rateHeute * Math.pow(1 + P(dynamik), n));
    return rate * sparMonate + (v.pause && !ruht ? v.pause.beitrag : 0) * pauseMonate;
  }
  einmalzahlungen = (v: Vorsorge) => this.r.einmalzahlungen(this.j, v.id);
}
