# Umsetzung

Dieser Bauplan macht aus Konzept und Klick-Prototyp die erste echte Version von Rentspannt. Er richtet sich an den Agenten, der sie baut.

## Was wo gilt

| Frage | Maßgeblich |
| --- | --- |
| Aussehen, Texte und Bedienung | Klick-Prototyp im Ordner `prototyp/` |
| Rechenregeln, Technik und Reihenfolge der Arbeit | diese Seite |
| Umfang, Gründe und Entscheidungen | [Konzept](konzept.md) |
| Felder, Startwerte und Grenzen | [Eingaben](eingaben.md) |
| Gesetzeswerte und Prüfungen | [Werte und Tests](werte-und-tests.md) |

**Achtung:** Die Beträge im Prototyp sind keine Sollwerte. Er rechnet vereinfacht und mit Werten von 2026.

## Technik

| Bereich | Festlegung |
| --- | --- |
| Sprache | TypeScript mit strengen Prüfungen, Fachbegriffe im Code auf Deutsch |
| Oberfläche | React mit Vite, normales CSS mit Variablen, keine fertige UI-Bibliothek |
| Diagramme | eigene SVG-Bausteine nach dem Vorbild des Prototyps |
| Tests | Vitest für die Rechnung, Playwright für die Bedienung |
| Lange Rechnungen | Web Worker, damit die Seite bedienbar bleibt |
| Speicher im Browser | IndexedDB, dazu Export und Import als Datei |
| Speicher auf Android | verschlüsselte Datenbank über Capacitor |
| Docker | kleiner Webserver, der nur fertige Dateien ausliefert |
| Schriften | Inter und Outfit liegen der App bei |

Die App lädt im Betrieb nichts von fremden Servern. Einzige Ausnahme ist die Wertedatei, wenn der Nutzer nach neuen Werten sucht. Der Prototyp holt seine Schriften noch bei Google, das wird nicht übernommen.

## Aufbau des Repositorys

```text
rentspannt/
  kern/vorsorgeplan/     Original 1.6.0, wird nie geändert
  kern/pruefsummen.txt   SHA-256 je Datei des Originals
  src/rechnung/          Jahresschleife, Entnahme, Simulation, Börsenverläufe
  src/gesetz/            Wertedatei prüfen und auf den Kern übertragen
  src/daten/             Datenmodell, Speicher, Export und Import
  src/oberflaeche/       Seiten, Bausteine, Diagramme, Texte
  werte/                 Gesetzeswerte mit Quelle, eine Datei je Paket
  tests/                 Referenzfälle, Rechnung, Bedienung
  prototyp/              Klick-Prototyp zum Nachschlagen
  beispiele/             Machbarkeitsprobe zum Rechenkern
  docs/                  dieses Konzept als Markdown
  .github/workflows/     Tests, Wertesuche, Kernsuche, Veröffentlichung
```

## Rechenkern

Die eigene Jahresschleife ruft einzelne Funktionen des Originals auf. Die Probe in `beispiele/jahresschleife.mjs` zeigt, wie das geht.

| Aufgabe | Funktion im Original |
| --- | --- |
| Gesetzeswerte eines Jahres | `lawYear` |
| Einkommensteuer, Soli, Kirchensteuer | `incomeTax` |
| Steuer auf Depotgewinne | `kapTax` |
| Gesetzliche Rente und ihr steuerpflichtiger Teil | `grvYear`, `taxablePension` |
| Depot mit Kaufjahren und Vorabpauschale | `makeDepot`, `depotYear`, `depotSell` |
| Altersvorsorgedepot | `makeAVD`, `avdSaveYear`, `avdGrowPaid`, `avdWithdraw`, `zulageGrund` |

- **Nur zum Vergleich:** `simulate` und `maxNet` dienen als Gegenprobe in Tests, nie als Grundlage der App.
- **Selbst bauen:** Altersgrenzen und Abschläge, betriebliche Altersvorsorge, Krankenkasse im Alter, Pausen, Entnahmearten, Börsenverläufe, Riester und der Entwurf der Rentenreform. `zugangsfaktor` im Original kennt weder die Rente nach 45 Jahren noch Schwerbehinderung oder Höchstabschläge.
- **Gesetzeswerte:** Vor der ersten Rechnung ersetzt die Wertedatei die Tabellen `LAW` und `SV`. Entwürfe bleiben aus (`useDraft: false`).
- **Eine Tür:** Die Oberfläche ruft nur `src/rechnung` auf, nie den Kern direkt.

## Rechenregeln

### Zeit und Kaufkraft

- **Schritte:** Jahre, aber Beginn und Ende gelten auf den Monat genau. Eine Zahlung beginnt im Monat nach dem Geburtstag. Wer am Ersten geboren ist, beginnt im Geburtsmonat.
- **Kaufkraft:** Gerechnet wird in späteren Beträgen, gezeigt wird in heutiger Kaufkraft. Der Umschalter ändert nur die Anzeige.
- **Rundung:** Monatsbeträge erscheinen auf 10 €, Kapital auf 1.000 €. Der Rechenweg zeigt Cent.

### Einzahlen

- **Arbeiten bis:** Ohne Angabe ist es der Beginn der gesetzlichen Rente. Danach fließen keine Beiträge mehr. Das Depot kann ein eigenes Ende haben.
- **Pause:** Jede Vorsorge hat Dauer, Beginn und Beitrag in der Pause. Bei der gesetzlichen Rente steht stattdessen, wie viel Prozent der Punkte weiterlaufen.
- **Hochrechnen:** Liegt der eingetragene Stand Monate zurück, rechnet die App ihn mit Beiträgen und Rendite bis heute hoch.

### Die vier Bausteine

- **Gesetzliche Rente:** Ausgangspunkt ist der Betrag aus dem Rentenbrief. Pausen, früheres Aufhören, Gehaltsänderungen und Entgeltumwandlung ändern die Rentenpunkte, danach kommt der Abschlag oder Zuschlag. Ist der gewünschte Beginn nicht möglich, rechnet die App ab dem regulären Rentenalter und sagt das.
- **Betriebliche Altersvorsorge:** Eigener Anteil und Zuschuss sind getrennt. Nur der eigene Anteil senkt das Brutto und damit die Rentenpunkte. Der Rentenfaktor gilt für 67 und ändert sich um 3 % je Jahr früher oder später. An der Börse schwankt nur der Fondsanteil.
- **Altersvorsorgedepot:** Die Zulage beträgt 50 % auf die ersten 360 € im Jahr und 25 % auf den Rest bis 1.800 €, ab 120 € Eigenbeitrag. Dazu kommen bis zu 300 € je Kind mit Kindergeld. Bei mehreren Kindern und weniger als 300 € Beitrag je Kind rechnen Original und Prototyp verschieden, das klärt Paket 3 am Gesetzestext. Der Steuervorteil über der Zulage fließt ins Depot oder wird ausgegeben, je nach Einstellung.
- **Depot:** Verkauft werden die ältesten Anteile zuerst. Bei Aktienfonds sind 30 % des Gewinns steuerfrei, dazu gelten Freistellungsauftrag und Vorabpauschale. Mehrere Depots sind möglich.

### Auszahlen

- **Beginn:** Jede Vorsorge hat ihren eigenen. Ein Entnahme-Szenario kann für das Depot einen anderen festlegen.
- **Gehalt daneben:** Beginnt eine Auszahlung vor dem Arbeitsende, zählt das Gehalt bei der Steuer mit.
- **Einmalbeträge:** Mit Depot rechnet die App den Betrag nach Abzügen dort weiter. Ohne Depot zeigt sie ihn einzeln an.
- **Steuer verteilen:** Die Einkommensteuer wird nach steuerpflichtigem Betrag auf die Posten verteilt. Die Steuer auf Depotgewinne trägt nur das Depot. Die Summe der Posten ergibt immer genau das Gesamtnetto.
- **Crash und schwache Jahre:** Der Crash ist ein einmaliger Verlust im gewählten Alter, danach gilt wieder die normale Rendite ohne Aufholeffekt.
- **Leitplanken (Vorschlag):** Steigt die Entnahmequote über 120 % des Startwerts, sinkt die Rate um 10 %. Fällt sie unter 80 %, steigt die Rate um 10 %. Unter- und Obergrenze stellt der Nutzer ein.

### Schlecht, erwartet, gut

- **Erwartet:** die Rechnung mit gleichmäßiger Rendite, nicht der Mittelwert der Verläufe.
- **Schlecht und gut:** 500 zufällige Verläufe mit 16 % Schwankung. Zehn von hundert sind schlechter als „schlecht“, zehn besser als „gut“. Der Startwert des Zufalls ist fest, gleiche Eingaben ergeben also gleiche Ergebnisse.
- **Reicht in x von 100:** Anteil der Verläufe, in denen das Netto den Wunschbetrag erreicht. Bei der Entnahme zählt, ob die volle Rate bis zum gewählten Alter gezahlt wird.
- **Sicher:** gesetzliche Rente und garantierter Teil der betrieblichen Altersvorsorge, nach Abzügen.
- **Tempo:** Das Hauptergebnis erscheint sofort, die Verläufe nach höchstens 5 Sekunden auf einem normalen Handy.

## Datenmodell

Gespeichert werden nur Eingaben, nie Ergebnisse. Jede Datei trägt eine Versionsnummer, damit spätere Versionen sie umbauen können.

```typescript
interface Plan {
  version: 1;
  ich: Ich;
  vorsorgen: Vorsorge[];            // die echten Daten, „Aktuell“
  simulationen: Simulation[];       // höchstens 10, ohne Plus 1
  entnahmen: Entnahme[];            // höchstens 10, ohne Plus 1
  gesetz: GesetzStand;              // übernommene Werte und zugeschaltete Entwürfe
  einstellungen: { experte: boolean; kaufkraft: boolean; plus: boolean };
}

interface Simulation {              // speichert nur Abweichungen von „Aktuell“
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
  name?: string;                    // ohne Namen erzeugt die App einen aus den Änderungen
  ich: Partial<Ich>;
  vorsorgen: Record<string, Partial<Vorsorge> & { aus?: boolean }>;
  dazu: Vorsorge[];                 // nur simulierte Posten
}

interface VorsorgeBasis {
  id: string;
  art: 'gesetzlich' | 'betrieblich' | 'avd' | 'depot';   // später mehr
  name: string;
  beginn: number;                   // Alter in Jahren
  pause?: { ab: number; jahre: number; beitrag: number };
  staende: { betrag: number; am: string }[];   // jeder eingetragene Stand mit Datum
  geschaetzt: string[];             // Felder, die die App angenommen hat
}

interface Jahr {                    // eine Zeile je Lebensjahr
  alter: number;
  posten: { id: string; einzahlung: number; zulage: number; stand: number;
            brutto: number; krankenkasse: number; steuer: number; netto: number }[];
  netto: number;
  preisindex: number;               // für die Umrechnung in heutige Kaufkraft
}

interface Ergebnis {
  jahre: Jahr[];
  nettoImMonat: number;             // ab dem Alter, in dem alles läuft
  sicher: number;
  luecke: number;
  rechenweg: Record<string, Schritt[]>;   // je Posten: Wert, Formel, Herkunft
  hinweise: string[];               // zum Beispiel „Beginn mit 63 nicht möglich“
}

// Die Tür zwischen Oberfläche und Rechnung
function rechne(plan: Plan, welt: 'aktuell' | Simulation['id'], entnahme: number): Ergebnis;
function verlaeufe(plan: Plan, welt: 'aktuell' | Simulation['id'], entnahme: number): Promise<Spanne>;
function vorschlaege(plan: Plan): Promise<Vorschlag[]>;   // „So schließt du die Lücke“
function besteAufteilung(plan: Plan): Promise<Aufteilung>;
```

Die Felder von `Ich`, den einzelnen Vorsorgen und `Entnahme` stehen mit Startwert und Grenzen hier: [Eingaben](eingaben.md)

## Seiten

| Seite | Inhalt von oben nach unten | Besonderheit |
| --- | --- | --- |
| Start | Beispieldaten ansehen, Assistent, gleich zu den Details | kein Konto, Hinweis auf Daten nur auf dem Gerät |
| Assistent | Über dich, Arbeit und Einkommen, gesetzliche Rente, betriebliche Altersvorsorge, Depot, AVD, Wunsch | jede Vorsorge beginnt mit „Nein“; leere Felder werden geschätzt |
| Übersicht | Ergebnis, Herkunft, Börse, Lücke schließen, Einkommen, Kapital, Entnahme, geschätzte Werte | zeigt nur „Aktuell“ |
| Simulation | Einstellen und Vergleichen | beginnt mit Vorschlägen; ein Vorschlag legt immer eine neue Simulation an |
| Entnahme | Einstellen und Vergleichen | nur für das Depot; Börse je Szenario einstellbar |
| Aktuell | Liste der Vorsorgen, Über mich, Wunsch und Annahmen | je Vorsorge: Angaben, „Weitere Angaben“, Rechenweg, Jahr für Jahr |
| Mehr | Einfach oder Experte, Kaufkraft, neue Werte, Plus, Sicherung, Über die App | Assistent lässt sich erneut starten |

Ohne Plus gibt es eine Simulation und ein Szenario. Wer eine zweite anlegt, wählt zwischen „Mit Plus zusätzlich anlegen“ und „Simulation A ersetzen“. Ersetzen lässt sich rückgängig machen.

## Regeln für die Oberfläche

- **Breite:** Ab 820 Pixeln erscheint das Menü links mit mehreren Spalten, unter 1.180 Pixeln zeigt es Symbole mit kleiner Beschriftung. Darunter gilt die Handy-Ansicht mit fünf Reitern unten.
- **Linien:** „Aktuell“ ist immer durchgezogen, alles andere gestrichelt. Jede Simulation behält ihre Farbe und Strichart in allen Diagrammen.
- **Farben:** Alle Seiten haben denselben Hintergrund. Orange steht in der Simulation für Schalter und Änderungen, sonst nur für den Wunschbetrag und die Lücke dazu.
- **Erklärungen:** Jeder Fachbegriff hat ein Info-Zeichen mit zwei Fassungen, Einfach und Experte. Alle Texte stehen im Prototyp unter `INFO`.
- **Wortwahl:** „betriebliche Altersvorsorge“ statt „Betriebsrente“, „Aktuell“ statt „Heute“ oder „Ist“, „in heutiger Kaufkraft“ statt „real“. In Tabellen sind bAV und AVD erlaubt.
- **Bedienung:** Flächen zum Tippen sind mindestens 44 Pixel hoch. Alles geht mit Tastatur und Screenreader, Diagramme haben eine Textfassung.
- **Hell und dunkel:** Beide Ansichten folgen dem Gerät und sind gut lesbar.
- **Kleinste Breite:** Bei 320 Pixeln ragt nichts über den Rand.

## Arbeitspakete

Die Pakete bauen aufeinander auf. Jedes endet mit etwas, das sich prüfen lässt.

| Nr. | Paket | Fertig, wenn |
| --- | --- | --- |
| 1 | **Grundgerüst:** Projekt, Tests, automatische Prüfung bei GitHub, Original eingebunden | Prüfsummen stimmen und alle 263 Prüfungen des Originals laufen automatisch |
| 2 | **Gesetzeswerte:** Format, Prüfung, Übertragung auf den Kern | jeder Wert aus „Werte und Tests“ kommt mit Quelle aus der Datei, Entwürfe sind aus |
| 3 | **Rechnung:** vier Bausteine, eigener Beginn, Pausen, Steuer, Krankenkasse | alle Referenzfälle bestehen, die Gegenprobe zum Original liegt unter 1 % |
| 4 | **Entnahme und Börse:** vier Arten aus dem Prototyp, Crash, schwache Jahre, 500 Verläufe | Referenzfälle bestehen, die Seite bleibt beim Rechnen bedienbar |
| 5 | **Daten:** Modell, Speicher, Export und Import | Export und Import ergeben denselben Plan, eine ältere Version wird umgebaut |
| 6 | **Aktuell und Assistent** | jeder Weg aus dem Prototyp geht auf Handy und Desktop |
| 7 | **Übersicht und Rechenweg** | jeder Betrag lässt sich bis zu seiner Formel zurückverfolgen |
| 8 | **Simulation** | Aktuell bleibt unverändert, Vorschläge überschreiben nichts, 5 von 10 liegen nebeneinander |
| 9 | **Entnahme-Seite** | Szenarien lassen sich einstellen und vergleichen wie im Prototyp |
| 10 | **Mehr:** Texte, Einstellungen, neue Werte übernehmen, beste Aufteilung | jede Übernahme zeigt die Wirkung und lässt sich zurücknehmen |
| 11 | **Vorschau als Webseite und Docker** | läuft ohne Internet und lädt nichts von fremden Servern |
| 12 | **Rest von Version 1:** Riester, weitere Einnahmen, Leitplanken, Ereignisse | vorher ein kurzer Entwurf zur Freigabe, denn im Prototyp fehlen diese Teile |
| 13 | **Vergleich mit anderen Rechnern** | jede Abweichung über der Grenze ist erklärt oder behoben |
| 14 | **Automatische Suche** nach neuen Werten und neuen Versionen des Originals | ein Probelauf findet eine geänderte Zahl und hält bei Widerspruch an |
| 15 | **Android und Plus** | Verschlüsselung, App-Sperre und Kauf laufen auf einem echten Gerät |

## So arbeitet der Agent

- **Reihenfolge:** ein Paket nach dem anderen, jedes in einem eigenen Branch mit Pull Request.
- **Erst der Test:** Jede Rechenregel bekommt zuerst einen Test mit bekanntem Ergebnis.
- **Mit dem Prototyp vergleichen:** jede Seite bei 390 × 844 und 1440 × 900 Pixeln, hell und dunkel.
- **Entscheidungen festhalten:** Was hier nicht geregelt ist, entscheidet der Agent sinnvoll und notiert es in `docs/entscheidungen.md`.

**Vorher fragen** muss er, wenn eine Rechenregel falsch erscheint, etwas Geld kostet, Daten das Gerät verlassen würden oder etwas öffentlich wird.

**Nie erlaubt** ist Folgendes:

- das Original in `kern/vorsorgeplan` ändern
- einen Gesetzeswert ohne amtliche Quelle eintragen oder aus dem Gedächtnis ergänzen
- Zugangsdaten oder Schlüssel ins Repository schreiben
- Empfehlungen für einzelne Produkte oder Anbieter geben
- einen fehlschlagenden Test lockern, nur damit er besteht

## Was nur Patrick machen kann

- [ ] Repository bei GitHub anlegen, vor Paket 1
- [ ] „Rentspannt“ im Play Store und beim DPMA prüfen, dann rentspannt.de registrieren, vor Paket 11
- [ ] Subdomains bei netcup einrichten und den Zugang als GitHub-Geheimnis hinterlegen, vor Paket 11
- [ ] Impressum und Datenschutzerklärung freigeben, vor Paket 11
- [ ] API-Schlüssel für die Wertesuche und das Schlüsselpaar für die Signatur hinterlegen, vor Paket 14
- [ ] Entwicklerkonto im Play Store anlegen, vor Paket 15
