import { neueBetriebliche, neueEinnahme, neueEntnahme, neuesAvd, neuesDepot, neuesIch, neuesRiester } from '../daten/modell';

// Felder: Text, Einheit, Schritt, kleinster und größter Wert, Erklärung. Grenzen aus docs/eingaben.md.
export type Meta = [label: string, einheit: string, schritt: number, min: number, max: number, info?: string];

export const FELDER: Record<string, Meta> = {
  'gesetzlich.rente': ['Rente laut Rentenbrief', '€', 10, 0, 6000, 'rente'], 'gesetzlich.versicherungsjahre': ['Versicherungsjahre bis heute', 'J.', 1, 0, 50, 'vj'],
  'gesetzlich.rentenPlus': ['Rente steigt im Jahr um', '%', 0.1, 0, 6, 'anp'], 'gesetzlich.pauseAnteil': ['In dieser Zeit zählt noch', '%', 10, 0, 100, 'pauseAnteil'],
  'gesetzlich.beginn': ['Rente ab', 'J.', 1, 60, 75, 'rentenbeginn'], 'gesetzlich.briefJahr': ['Jahr des Rentenbriefs', '', 1, 2023, 2100, 'briefdatum'],
  'gesetzlich.erziehungsjahre': ['Kindererziehungszeit bei dir, von 3 Jahren', 'J.', 0.5, 0, 3, 'kez'],
  'gesetzlich.pause.jahre': ['Zeit ohne volle Beiträge', 'J.', 1, 0, 40, 'pause'], 'gesetzlich.pause.ab': ['Beginnt mit', 'J.', 1, 16, 75],
  'betrieblich.eigen': ['Dein Anteil aus dem Gehalt', '€', 10, 0, 1500, 'eigen'], 'betrieblich.zuschuss': ['Zuschuss vom Arbeitgeber', '€', 5, 0, 1500, 'ag'],
  'betrieblich.beginn': ['Auszahlung ab', 'J.', 1, 62, 75, 'abBav'], 'betrieblich.fondsanteil': ['Fondsanteil', '%', 10, 0, 100, 'fonds'],
  'betrieblich.renditeFonds': ['Rendite der Fonds', '%', 0.5, 0, 12, 'rendite'], 'betrieblich.renditeRest': ['Rendite vom Rest', '%', 0.5, 0, 8, 'rR'],
  'betrieblich.kosten': ['Kosten im Jahr', '%', 0.05, 0, 4, 'kosten'], 'betrieblich.rentenfaktor': ['Rentenfaktor', '€', 1, 15, 45, 'faktor'],
  'betrieblich.rentenfaktorGarantiert': ['Garantierter Rentenfaktor', '€', 1, 10, 45, 'faktorG'], 'betrieblich.garantie': ['Garantierte Beiträge', '%', 10, 0, 100, 'garantie'],
  'betrieblich.gesamtrendite': ['Rendite im ganzen Vertrag', '%', 0.5, 0, 12, 'gesamtrendite'], 'betrieblich.mindestrente': ['Garantierte Mindestrente im Monat', '€', 10, 0, 1e4, 'mindestrente'], 'betrieblich.garantiekapital': ['Garantiekapital zum Beginn', '€', 1000, 0, 5e6, 'mindestrente'],
  'betrieblich.dynamik': ['Beitrag steigt im Jahr um', '%', 0.5, 0, 10, 'dyn'], 'betrieblich.pause.jahre': ['Beitragspause', 'J.', 1, 0, 40, 'pause'],
  'betrieblich.pause.ab': ['Pause ab Alter', 'J.', 1, 16, 75], 'betrieblich.pause.beitrag': ['Beitrag in der Pause, gesamt', '€', 10, 0, 5000],
  'avd.beitrag': ['Eigener Beitrag im Monat', '€', 10, 0, 570, 'beitragA'], 'avd.beginn': ['Auszahlung ab', 'J.', 1, 65, 70, 'abAvd'],
  'avd.planBis': ['Auszahlplan bis Alter', 'J.', 1, 85, 105, 'avdbis'], 'avd.rentenfaktor': ['Rentenfaktor', '€', 1, 15, 45, 'faktor'], 'avd.teil': ['Zu Beginn auf einmal', '%', 5, 0, 30, 'teil'],
  'avd.rendite': ['Rendite im Jahr', '%', 0.5, 0, 12, 'rendite'], 'avd.kosten': ['Kosten im Jahr', '%', 0.05, 0, 4, 'kosten'], 'avd.dynamik': ['Beitrag steigt im Jahr um', '%', 0.5, 0, 10, 'dyn'],
  'avd.pause.jahre': ['Beitragspause', 'J.', 1, 0, 40, 'pause'], 'avd.pause.ab': ['Pause ab Alter', 'J.', 1, 16, 75], 'avd.pause.beitrag': ['Beitrag in der Pause', '€', 10, 0, 5000],
  'depot.sparrate': ['Sparrate im Monat', '€', 10, 0, 5000], 'depot.beginn': ['Entnahme ab', 'J.', 1, 17, 90, 'abDep'], 'depot.dynamik': ['Sparrate steigt im Jahr um', '%', 0.5, 0, 10, 'dyn'],
  'depot.rendite': ['Rendite im Jahr', '%', 0.5, 0, 12, 'rendite'], 'depot.schwankung': ['Schwankung', '%', 1, 0, 40, 'schwankung'], 'depot.kosten': ['Kosten im Jahr (TER)', '%', 0.05, 0, 4, 'ter'],
  'depot.einstand': ['Davon selbst eingezahlt', '€', 500, 0, 5e6, 'einstand'], 'depot.sparBis': ['Einzahlen bis Alter', 'J.', 1, 17, 90, 'sparbis'], 'depot.einmalig': ['Einmalig dazu', '€', 1000, 0, 5e6, 'extra'],
  'depot.freistellung': ['Freistellungsauftrag', '€', 100, 0, 2000, 'fsa'], 'depot.pause.jahre': ['Sparpause', 'J.', 1, 0, 40, 'pause'], 'depot.pause.ab': ['Pause ab Alter', 'J.', 1, 16, 75], 'depot.pause.beitrag': ['Sparrate in der Pause', '€', 10, 0, 5000],
  'riester.beginn': ['Auszahlung ab', 'J.', 1, 60, 75, 'ab'], 'riester.beitrag': ['Eigener Beitrag im Monat', '€', 10, 0, 1000], 'riester.zulageImJahr': ['Zulagen im Jahr', '€', 25, 0, 3000, 'riesterZulage'],
  'riester.eingezahlt': ['Beiträge und Zulagen bisher', '€', 500, 0, 1e6, 'riesterGarantie'], 'riester.rendite': ['Rendite im Jahr', '%', 0.1, 0, 12, 'rendite'], 'riester.kosten': ['Kosten im Jahr', '%', 0.05, 0, 4, 'kosten'],
  'riester.rentenfaktor': ['Rentenfaktor', '€', 1, 10, 45, 'faktor'], 'riester.wechselkosten': ['Kosten beim Übertrag', '€', 10, 0, 1000, 'wechselkosten'],
  'riester.pause.jahre': ['Beitragspause', 'J.', 1, 0, 40, 'pause'], 'riester.pause.ab': ['Pause ab Alter', 'J.', 1, 16, 75],
  'einnahme.betrag': ['Betrag im Monat, heute', '€', 50, 0, 2e4, 'einnahme'], 'einnahme.beginn': ['Ab Alter', 'J.', 1, 17, 100], 'einnahme.bis': ['Bis Alter', 'J.', 1, 18, 105], 'einnahme.waechst': ['Steigt im Jahr um', '%', 0.5, 0, 10],
  'ich.brutto': ['Bruttogehalt im Monat', '€', 100, 0, 30000], 'ich.gehaelter': ['Gehälter pro Jahr', '', 1, 12, 15], 'ich.arbeitszeit': ['Arbeitszeit', '%', 5, 1, 100],
  'ich.kinder': ['Kinder mit Kindergeld', '', 1, 0, 8], 'ich.alterJuengstes': ['Alter des jüngsten Kindes', 'J.', 1, 0, 17], 'ich.pkvBeitrag': ['Dein Beitrag im Alter', '€', 50, 0, 3000, 'pkv'],
  'ich.arbeitBis': ['Ich arbeite bis', 'J.', 1, 17, 75, 'ende'], 'ich.steuerklasse': ['Steuerklasse', '', 1, 1, 6, 'steuerklasse'],
  'ich.inflation': ['Inflation im Jahr', '%', 0.5, 0, 8, 'inf'], 'ich.gehaltPlus': ['Dein Gehalt steigt im Jahr um', '%', 0.5, 0, 8], 'ich.lohnPlus': ['Löhne steigen im Jahr um', '%', 0.5, 0, 8, 'lohnPlus'],
  'ich.rentenPlus': ['Renten steigen im Jahr um', '%', 0.1, 0, 6, 'anp'], 'ich.wunsch': ['Wunsch netto im Monat', '€', 50, 0, 20000, 'wunsch'], 'ich.wunschAlter': ['Ab welchem Alter', 'J.', 1, 60, 75],
  'ich.zusatzbeitrag': ['Zusatzbeitrag deiner Krankenkasse', '%', 0.1, 0, 6, 'zusatz'], 'ich.avdFoerderungBis': ['Förderung im AVD bis Jahr', '', 1, 2027, 2100, 'foerderBis'],
  'ich.kapSteuerSatz': ['Steuer auf Depotgewinne', '%', 1, 0, 60], 'ich.kapSteuerAb': ['Andere Steuer auf Depotgewinne ab', '', 1, 2027, 2100],
  'P.ab': ['Entnahme ab', 'J.', 1, 17, 90, 'abDep'], 'P.bis': ['Soll reichen bis Alter', 'J.', 1, 76, 105], 'P.einmal': ['Zu Beginn auf einmal', '€', 5000, 0, 5e6, 'einmal'],
  'P.betrag': ['Betrag im Monat', '€', 50, 0, 50000], 'P.prozent': ['Anteil pro Jahr', '%', 0.5, 0.5, 15, 'prozent'], 'P.rendite': ['Rendite im Alter', '%', 0.5, 0, 12, 'rendite'],
  'P.crash': ['Kurse fallen um', '%', 5, 5, 80, 'crash'], 'P.crashAlter': ['Im Alter von', 'J.', 1, 50, 104], 'P.schwachJahre': ['Wie lange?', 'J.', 1, 1, 30], 'P.schwachRendite': ['Rendite in dieser Zeit', '%', 0.5, -5, 6],
  'P.untergrenze': ['Nie weniger als', '€', 50, 0, 50000, 'leitplanken'], 'P.obergrenze': ['Nie mehr als', '€', 50, 0, 50000, 'leitplanken'], 'P.barreserve': ['Barreserve', 'J.', 1, 0, 5, 'barreserve'],
};

// Startwerte, auf die sich ein Feld einzeln zurücksetzen lässt (Annahmen, keine persönlichen Angaben)
const START: Record<string, [object, string[]]> = {
  betrieblich: [neueBetriebliche(), ['rentenfaktor', 'rentenfaktorGarantiert', 'garantie', 'fondsanteil', 'renditeFonds', 'renditeRest', 'kosten', 'dynamik']],
  avd: [neuesAvd(), ['planBis', 'rentenfaktor', 'teil', 'rendite', 'kosten', 'dynamik']], depot: [neuesDepot(), ['dynamik', 'rendite', 'schwankung', 'kosten', 'freistellung']],
  riester: [neuesRiester(), ['rendite', 'kosten', 'rentenfaktor']], einnahme: [neueEinnahme(), ['waechst']],
  ich: [neuesIch(), ['gehaelter', 'arbeitszeit', 'pkvBeitrag', 'inflation', 'gehaltPlus', 'lohnPlus', 'kapSteuerSatz']], P: [neueEntnahme(1), ['bis', 'prozent', 'crash', 'schwachJahre', 'schwachRendite', 'einmal', 'barreserve']],
};
export const startwert = (art: string, feld: string): number | undefined => (START[art]?.[1].includes(feld) ? (START[art]![0] as Record<string, number>)[feld] : undefined);
export const NULLBAR = ['arbeitBis', 'sparBis', 'rentenPlus', 'kapSteuerAb', 'zusatzbeitrag', 'avdFoerderungBis'];
export const JAHRESZAHL = ['briefJahr', 'kapSteuerAb', 'avdFoerderungBis'];

export const FARBE: Record<string, string> = { gesetzlich: '--c1', betrieblich: '--c2', avd: '--c3', depot: '--c4', riester: '--s4', einnahme: '--s5' };
export const KURZ: Record<string, string> = { gesetzlich: 'Gesetzlich', betrieblich: 'bAV', avd: 'AVD', depot: 'Depot', riester: 'Riester', einnahme: 'Einnahme' };
export const LANG: Record<string, string> = { gesetzlich: 'Gesetzliche Rente', betrieblich: 'bAV', avd: 'AVD', depot: 'Depot', riester: 'Riester', einnahme: 'Weitere Einnahme' };
export const STAND: Record<string, [string, string, string]> = {
  betrieblich: ['Vertragsguthaben', 'Steht in der jährlichen Standmitteilung.', 'standB'], avd: ['Guthaben', 'Steht in der App oder im Jahresbrief deines Anbieters.', 'standA'],
  depot: ['Depotwert', 'Der Gesamtwert, den deine Bank anzeigt.', 'standD'], riester: ['Riester-Guthaben', 'Steht in der jährlichen Mitteilung deines Anbieters.', 'standA'],
};
export const STATUS = [['angestellt', 'Angestellt'], ['selbst', 'Selbstständig'], ['alg', 'Arbeitslos mit Arbeitslosengeld'], ['ohne', 'Gerade kein Einkommen']] as const;
