import type { Art } from '../daten/modell';
import type { Grenzen, Rentenbeginn } from './rente';

export interface PostenJahr {
  id: string; einzahlung: number; zulage: number; stand: number;          // je Jahr bzw. Stand am Jahresende
  zufluss: number; rendite: number; kosten: number; auszahlung: number; steuerJahr: number;   // je Jahr: Einmalbeträge und Erstattung, Wachstum vor Kosten, Kosten, Entnommenes, Steuern
  pflege: number;                                                         // Anteil der Pflege an krankenkasse, im Monat
  brutto: number; krankenkasse: number; steuer: number; netto: number;    // im Monat
}
export interface Jahr { jahr: number; alter: number; preisindex: number; posten: PostenJahr[]; netto: number; brutto: number }

export interface Posten {
  id: string; art: Art; name: string; beginn: number;
  brutto: number; krankenkasse: number; pflege: number; steuer: number; netto: number; sicher: number;   // im Monat, im Jahr „alles läuft“
  standJetzt: number;                                                                   // letzter eingetragener Stand, bis heute hochgerechnet
  kapital: number; kapitalIndex: number;                                                // angespart zum Beginn, mit dem Preisniveau dieses Jahres
  kapitalGarantiert: number; garantiert: number;                                        // zugesagtes Guthaben und zugesagte Monatsrente vor Abzügen
}
export interface Einmalig { id: string; name: string; alter: number; preisindex: number; brutto: number; steuer: number; krankenkasse: number; netto: number; insDepot: boolean }

export type Herkunft = 'eingabe' | 'geschaetzt' | 'gesetz' | 'annahme' | 'gerechnet';
// teil: womit gerechnet wird, wie der Betrag entsteht, was davon abgeht
export interface Schritt { teil: 'angabe' | 'rechnung' | 'abzug' | 'netto'; label: string; wert: string; formel: string; herkunft: Herkunft; feld?: string; quelle?: string; summe?: boolean }

export interface Rente extends Rentenbeginn { ab: number; wunsch: number; versicherungsjahre: number; punkte: number; grenzen: Grenzen }
export interface EntnahmeErgebnis {
  ab: number; kapital: number; preisindex: number; monatBrutto: number; monatNetto: number;
  niedrigste: number; hoechste: number;                     // Netto im Monat in heutiger Kaufkraft, bis zum gewählten Alter
  aufEinmal: { brutto: number; steuer: number; netto: number };
  leerAlter: number | null; bis: number; verlauf: { alter: number; stand: number; preisindex: number }[];
}

export interface Ergebnis {
  alterHeute: number;
  vollAlter: number;                 // ab diesem Alter läuft alles
  preisindex: number;                // Preisniveau im Jahr „alles läuft“, für heutige Kaufkraft teilen
  nettoImMonat: number; bruttoImMonat: number; steuer: number; krankenkasse: number;
  sicher: number;
  wunsch: number;                    // Wunschbetrag in Preisen dieses Jahres
  luecke: number;                    // Wunsch minus Netto, negativ heißt Reserve
  kapital: number;
  posten: Posten[];
  jahre: Jahr[];
  einmalig: Einmalig[];
  rente: Rente | null;
  entnahme: EntnahmeErgebnis | null;
  arbeitBis: number;
  rechenweg: Record<string, Schritt[]>;
  hinweise: string[];
}

export interface Spanne {
  schlecht: number; gut: number;                // Netto im Monat, zehn von hundert sind schlechter bzw. besser
  treffer: number;                              // von 100 Verläufen erreichen den Wunsch
  reicht: number;                               // von 100 Verläufen zahlen die volle Rate bis zum gewählten Alter
  jahre: { alter: number; unten: number; oben: number }[];
  kapital: { alter: number; unten: number; oben: number }[];
  depot: { alter: number; unten: number; oben: number }[];
  postenSchlecht: { id: string; netto: number }[];
  postenGut: { id: string; netto: number }[];
  kapitalBeginn: { unten: number; oben: number };   // alle Guthaben zu ihrem jeweiligen Beginn, in heutiger Kaufkraft
  bruttoSchlecht: Record<string, number>; kapitalSchlecht: Record<string, number>;
  tragbar: number;                              // höchste feste Monatsrate, die bei gleichmäßiger Rendite reicht
}
