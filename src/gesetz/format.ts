// Format der Wertedatei: je Wert Quelle, wörtliches Zitat, Prüfdatum und Status.
export type WertStatus = 'geltend' | 'beschlossen' | 'entwurf' | 'annahme';

export interface Wert {
  id: string;
  jahr: number;
  wert: number | Record<string, number>;
  einheit: string;
  status: WertStatus;
  quelle: string;
  zitat: string;
  geprueftAm: string;
  erklaerung: string;
  erklaerungVon: 'ki' | 'baustein';
}
export interface Wertedatei {
  format: 1;
  paket: string;
  stand: string;
  abAppVersion: string;
  werte: Wert[];
}

export const schluessel = (w: { id: string; jahr: number }) => `${w.id}@${w.jahr}`;
