# Rentspannt: Konzept

Stand: 27. Dezember 2026

## Ziel

Rentspannt zeigt einer Person, wie viel Geld sie im Alter netto im Monat hat, in heutiger Kaufkraft, und wie weit das vom eigenen Wunschbetrag entfernt ist. Die App ist Open Source, läuft im Browser und braucht kein Konto.

Sie beantwortet diese Fragen:

- Was kommt heraus, wenn ich genau so weiterspare wie jetzt?
- Wie groß ist meine Lücke zum Wunschbetrag?
- Muss ich mehr sparen, oder reicht weniger? Wie viel genau?
- Bringen mir die Zulagen im Altersvorsorgedepot (AVD) etwas, und mit welchem Beitrag?
- Welcher Euro ist wo besser aufgehoben: Betriebsrente, Depot oder AVD?
- Was bekomme ich auf einmal, was monatlich, und was bleibt jeweils nach Steuern?
- Wie stark schwanken meine Entnahmen, wenn die Börse schlecht startet?

Nicht dazu gehören Kontosync, Ausgaben und ein Überblick über das gesamte Vermögen. Dafür gibt es andere Apps, und für die Rente braucht es das nicht.

## Aufbau und Bedienung

Rentspannt hat fünf Bereiche: Übersicht, Simulation, Entnahme, Aktuell und Mehr. „Aktuell“ enthält die echten Daten, „Simulation“ und „Entnahme“ sind zum Ausprobieren da.

Die Übersicht ist ein Bericht zum Durchscrollen: Ergebnis, Herkunft des Geldes, Börse schlecht und gut, Lücke schließen, Einkommen im Alter, Kapital bis zur Rente, Entnahme danach. Lange Erklärungen stecken hinter einem Info-Zeichen.

Zum Ausprobieren gibt es den Klick-Prototyp für Handy und Desktop im Ordner `prototyp/` mit erfundenen Beispieldaten.

Handy und Desktop zeigen dieselben Inhalte, nur anders angeordnet. Am Desktop liegt das Menü links und die Übersicht hat zwei Spalten. Bei Simulation und Entnahme stehen links die Einstellungen und rechts sofort das Ergebnis, bei „Aktuell“ links die Liste und rechts die Details.

*Diagram: Eingabe, Zukunft und Rechenweg sind getrennt (Aufbau der App · Eingabe links, Auswertung rechts)*

Assistent beim ersten Start · Ein Thema pro Schritt, Schätzwerte erlaubt. Kenner können ihn überspringen.\
Aktuell: deine echten Daten · Über mich · Geburtsdatum, Kinder, Gehalt · Gesetzliche Rente · aus dem Rentenbrief oder geschätzt · Betriebliche Altersvorsorge und AVD · eine Detailseite je Vertrag · Depot · Stand und Sparrate je Depot · Wunsch und Annahmen · Wunschbetrag, Inflation, Löhne\
Ergebnis und Ausprobieren · Übersicht · Netto im Monat, Lücke, Vorschläge · Simulation · Posten ausblenden, ändern, dazustellen · Beste Aufteilung (Plus) · Depot, AVD und bAV automatisch verteilt · Entnahme · Depot aufbrauchen, erhalten oder fester Betrag · Wenn die Börse schwankt · schlecht, erwartet und gut im Vergleich\
Rechenweg als Tabelle · Jeder Posten mit Wert, Formel und Herkunft, dazu jedes Jahr als Zeile. · Eigene Eingaben lassen sich direkt in der Tabelle ändern.

### Assistent

- Er ist nur für den ersten Start da und lässt sich später freiwillig wiederholen, mit den bisherigen Werten vorausgefüllt.
- Er fragt nur, was für ein erstes Ergebnis nötig ist. Jedes Feld darf leer bleiben, dann schätzt die App. Ein Hinweis sagt, wo der Wert steht.
- Jede Vorsorge beginnt mit „Nein“. Wer etwas nicht hat, klickt einfach weiter.
- **Für Kenner:** Jeder Schritt hat einen aufklappbaren Teil „Weitere Angaben“. Wer mag, überspringt den Assistenten ganz und füllt gleich die Detailseiten aus.
- Am Ende steht, welche Werte geschätzt sind und wo man sie später genauer eingibt.
- Danach führt „Ändern“ immer auf die passende Detailseite, nie zurück in den Assistenten. Von dort geht es mit einem Tipp zur Übersicht.

### Detailseiten

Jedes Thema hat eine eigene Seite: Über mich, gesetzliche Rente, betriebliche Altersvorsorge, Depot, AVD und Riester, Wunsch und Annahmen.

- Oben stehen die Werte aus dem Assistenten, darunter alles, was er vereinfacht oder geschätzt hat.
- Jeder Wert zeigt seine Herkunft: von dir, geschätzt, Gesetz oder Annahme.
- Alles lässt sich überschreiben und einzeln auf den Standard zurücksetzen.
- Die Seite zeigt sofort, wie sich die Änderung auf das Netto im Alter auswirkt.

### Wann welche Auszahlung beginnen kann

Der Nutzer stellt den Beginn je Vorsorge ein. Bei der gesetzlichen Rente zeigt die App alle Möglichkeiten mit Betrag, auch die gesperrten.

| Vorsorge | Beginn (Jahrgang 1964 und jünger) | Folge |
| --- | --- | --- |
| Gesetzliche Rente, regulär | 67 | volle Rente, danach 0,5 % mehr je Monat |
| Gesetzliche Rente nach 45 Jahren | 65 | ohne Abschlag |
| Gesetzliche Rente nach 35 Jahren | ab 63 | 0,3 % weniger je Monat, höchstens 14,4 % |
| Gesetzliche Rente mit Schwerbehinderung | ab 62 | ab 65 ohne Abschlag, davor höchstens 10,8 % |
| Betriebliche Altersvorsorge | laut Vertrag, meist 62 bis 67 | Rentenfaktor ändert sich mit dem Alter |
| Altersvorsorgedepot | 65 bis 70 | Auszahlplan bis mindestens 85 oder Rente, bis 30 % sofort |
| Depot | frei wählbar | keine Vorgaben |

Quellen: [Rente nach 35 und 45 Jahren](https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2023/230904-rente-63-altersrenten.html), [Direktversicherung](https://www.lv1871.de/betriebliche-altersvorsorge/fragen/direktversicherung-auszahlung/), [Altersvorsorgedepot](https://www.ing.de/wissen/altersvorsorge/steuern-auszahlung/).

Geplant, aber noch kein Gesetz: Ab Jahrgang 1968 sollen das Rentenalter mit der Lebenserwartung steigen und die Rente nach 35 Jahren frühestens mit 64 beginnen. Der Abschlag soll auf 0,4 % je Monat steigen. Der [Entwurf](https://www.vorwaerts.de/inland/rentenreform-2026-kompromiss-spd-union) war im Dezember 2026 noch nicht im Kabinett beschlossen.

### Aktuell oder Simulation

Die Übersicht zeigt nur die echten Daten, die Simulation hat einen eigenen Bereich. **Aktuell** rechnet mit dem, was wirklich da ist. Eine **Simulation** speichert nur die Abweichungen davon. Ändert sich später etwas unter „Aktuell“, rechnet sie mit den neuen Werten weiter. Möglich ist:

- **Ausblenden:** einen vorhandenen Posten abschalten, etwa die betriebliche Altersvorsorge
- **Ändern:** Sparrate, Pause, Rendite, Beginn oder Auszahlung eines Postens anders einstellen
- **Dazustellen:** einen Posten anlegen, den es noch nicht gibt, etwa ein AVD mit 150 € im Monat
- **Vergleichen:** Das Ergebnis zeigt immer den Unterschied zu „Aktuell“, zum Beispiel „+180 € im Monat“.

Simulierte Posten sind deutlich markiert. An den echten Daten ändert eine Simulation nie etwas.

Die Simulation hat zwei Teile: „Einstellen“ und „Vergleichen“. Die Seite hat denselben Hintergrund wie alle anderen. Schalter und Änderungen sind dort orange, jede Simulation hat im Vergleich ihre eigene Farbe und Strichart. Ein Vorschlag aus der Übersicht legt immer eine neue Simulation an und überschreibt nie eine vorhandene. Die Entnahme ist genauso aufgebaut. Wer später wirklich ein AVD hat, trägt es unter „Aktuell“ ein.

### Rechenweg als Tabelle

Wer es genau wissen will, schaltet von der Übersicht in die Tabelle um. Werte, die man selbst eingibt, lassen sich dort direkt ändern. So sähe die Betriebsrente aus (Beispielwerte):

| Posten | Wert | So gerechnet | Herkunft |
| --- | --- | --- | --- |
| Guthaben mit 67 | 100.000 € | Stand heute + Beiträge + Rendite − Kosten | gerechnet |
| Rentenfaktor | 27 € | Monatsrente je 10.000 € Guthaben | geschätzt |
| Bruttorente | 270,00 € | 100.000 ÷ 10.000 × 27 | gerechnet |
| Krankenkasse | −11,11 € | (270 − 206,50 Freibetrag) × 17,5 % | Gesetz 2027 |
| Pflegeversicherung | −9,72 € | 270 × 3,6 % | Gesetz 2027 |
| Einkommensteuer | −49,83 € | 249,17 × 20 % persönlicher Steuersatz | gerechnet |
| **Nettorente** | **199,34 €** |  |  |

Eine zweite Ansicht zeigt jedes Jahr als Zeile: Beiträge, Zulagen, Rendite, Kosten, Steuern und Stand je Topf. Beide Tabellen lassen sich als CSV exportieren.

### Einfach oder Experte

Jede Erklärung gibt es in zwei Fassungen. Ein Schalter in den Einstellungen legt den Standard fest, und an jeder Erklärung lässt sich einzeln umschalten. Auch Kenner wissen nicht zu jedem Posten alles.

- **Einfach:** ein bis zwei kurze Sätze ohne Fachbegriff
- **Experte:** zwei bis drei Sätze mit Fachbegriff, Regel und Quelle, damit man selbst weitersuchen kann
- **Wenig Text auf der Seite:** Erklärungen öffnen sich erst beim Antippen.
- **Kein Schmuck:** Jedes Diagramm beantwortet eine Frage, die als Überschrift darüber steht.

| Posten | Einfach | Experte |
| --- | --- | --- |
| Freibetrag Betriebsrente | Auf diesen Teil zahlst du im Alter keinen Krankenkassenbeitrag. | Freibetrag nach § 226 Abs. 2 SGB V, 2027 sind es 206,50 € im Monat. Er gilt für die Krankenversicherung, nicht für die Pflegeversicherung. |
| Rentenfaktor | So viel Monatsrente bekommst du je 10.000 € Guthaben. | Er steht im Versicherungsschein. Viele Verträge nennen einen garantierten und einen aktuellen Rentenfaktor. |

Der Schalter ändert Texte und wie viele Felder sofort zu sehen sind, nie das Ergebnis.

### Heutige Kaufkraft oder späterer Betrag

Standard ist die heutige Kaufkraft, also heutige Preise, inflationsbereinigt. Der Umschalter sagt in Alltagssprache, was gemeint ist, und unter jedem Betrag steht die gewählte Sicht:

- **In heutiger Kaufkraft:** „2.000 € im Monat. So viel kannst du dir nach heutigen Preisen leisten.“
- **Betrag im Jahr 2058:** „3.769 € im Monat. Das steht dann auf dem Konto, kauft aber nur so viel wie heute 2.000 €.“

Das Beispiel rechnet mit 2 % Inflation über 32 Jahre.

## Welche Vorsorgearten hineingehören

Version 1 bildet vier Bausteine vollständig ab, dazu Riester bis zum Übertrag ins AVD. Version 2 ergänzt, was andere Nutzer brauchen.

### Version 1

| Baustein | Was dazugehört |
| --- | --- |
| Gesetzliche Rente | Renteninformation oder Schätzung, Abschläge und Zuschläge, Kindererziehungszeiten |
| Betriebsrente (Direktversicherung) | Beitrag aus dem Brutto, Arbeitgeberzuschuss, Garantie, Rente oder Kapital |
| Altersvorsorgedepot (AVD) | Grund- und Kinderzulage, Steuervorteil, Einmalbetrag, Auszahlungsplan |
| Privates Depot | mehrere Depots, je eigene Rendite, Kosten und Steuer auf Gewinne |
| Riester | behalten, ruhen lassen oder ins AVD übertragen |
| Weitere Einnahmen | ein einfaches Feld, damit niemand etwas weglassen muss |

### Version 2

| Baustein | Für wen |
| --- | --- |
| Basisrente (Rürup) | vor allem Selbstständige; im Rechenkern schon vorhanden |
| Private Renten- und Lebensversicherung | wer einen alten oder neuen Vertrag hat |
| Andere Betriebsrenten | Pensionskasse, Pensionsfonds, Direktzusage, öffentlicher Dienst |
| Beamtenpension, Versorgungswerk | Beamte, Ärzte, Anwälte und andere |
| Immobilie | mietfrei wohnen, Mieteinnahmen, Restkredit |
| Krypto, Gold, Festgeld | andere Steuerregeln oder feste Zinsen |
| Planung zu zweit | gemeinsame Steuer, zwei Rentenbeginne |
| Privat Krankenversicherte | eigener Beitrag im Alter |

### Riester ins AVD übertragen

Der Übertrag ist ab dem 1. Januar 2027 möglich, ohne Zulagen zurückzuzahlen. Er kostet höchstens 300 €. Der alte Anbieter darf nur in den ersten fünf Vertragsjahren bis zu 150 € verlangen, der neue einmalig bis zu 150 € ([Finanzfluss](https://www.finanzfluss.de/rechner/riester-oder-altersvorsorgedepot/)).

**Achtung:** Der Wechsel in die neue Förderung ist endgültig. Er betrifft auch den alten Vertrag, wenn jemand nur zusätzlich ein AVD eröffnet ([etf.capital](https://etf.capital/riester-ruerup-altersvorsorgedepot-uebertragen/)). Die App warnt davor, sobald beides eingetragen ist.

## Ansparphase

Für die Vergangenheit reicht eine Momentaufnahme, für die Zukunft braucht es einstellbare Entwicklungen. Alle Felder mit Startwerten: [Eingaben](eingaben.md)

### Was von früher zählt

Eine Gehalts- oder Steuerhistorie ist nicht nötig. Die Vergangenheit steckt in vier Angaben, die in den Unterlagen stehen:

- Rentenpunkte oder erwartete Rente aus der Renteninformation
- Guthaben und bisherige Beiträge der Betriebsrente aus der Standmitteilung
- Depotwert und gezahlter Kaufpreis, denn nur der Gewinn wird besteuert
- Riester-Guthaben mit bisherigen Beiträgen und Zulagen

### Stand aktualisieren statt Kontosync

Ab und zu trägt man den neuen Stand ein, zum Beispiel einmal im Jahr nach der Standmitteilung. Jeder Stand bekommt ein Datum. Daraus rechnet die App die **bisherige Rendite pro Jahr**.

Beispiel: 300 € im Monat über 7 Jahre sind 25.200 € Einzahlung. Bei einem Stand von 33.000 € waren das knapp 8 % im Jahr.

- **Genauigkeit:** Für ein genaues Ergebnis braucht es die Einzahlungen mit Datum. Fehlen sie, nimmt die App gleichmäßige Beiträge an und kennzeichnet das Ergebnis als geschätzt.
- **Kosten:** Bei Versicherungen sind die Kosten in dieser Rendite schon enthalten.
- **Keine Prognose:** Nach guten Börsenjahren wäre der Wert zu hoch. Die App zeigt ihn neben der Annahme für die Zukunft, übernimmt ihn aber nie von allein.

### Was heute zählt

| Angabe | Wirkt auf |
| --- | --- |
| Bruttogehalt und Arbeitszeit | Rentenpunkte, heutiges Netto, Steuervorteil im AVD |
| Steuerklasse | heutiges Netto und was die Betriebsrente netto wirklich kostet |
| Bundesland | Kirchensteuer 8 oder 9 %; in Sachsen zahlen Angestellte mehr Pflegebeitrag |
| Kirche | Einkommensteuer und Steuer auf Depotgewinne |
| Kinder | Pflegebeitrag, Kinderzulage, Kindererziehungszeiten |
| Krankenkasse | Zusatzbeitrag heute und im Alter |

Bei der Betriebsrente gibt es einen Gegeneffekt, den die App zeigt: Beiträge aus dem Brutto sparen heute Abgaben, senken aber die gesetzliche Rente etwas.

### Was sich künftig ändern kann

- **Jährliche Entwicklung:** eigenes Gehalt, allgemeine Löhne, Inflation, Rentenerhöhung, Sozialbeiträge, Steuergrenzen und Rendite je Topf. Jeder Wert hat einen begründeten Standard.
- **Ereignisse mit Datum:** Arbeitszeit ändern, Gehaltssprung, Sparrate erhöhen, Sparpause, Einmalzahlung, Vertrag ruhen lassen. Sie liegen auf einer Zeitachse und lassen sich einzeln abschalten.
- **Andere Gesetze:** zum Beispiel eine höhere Steuer auf Depotgewinne ab einem bestimmten Jahr, als Test für den eigenen Plan.

### Was „verheiratet“ ändert

Der Planer rechnet nur für eine Person. Rentenanspruch, Verträge und Krankenkassenbeitrag hängen ohnehin an ihr allein. An drei Stellen spielt die Ehe trotzdem hinein:

| Thema | Was die Ehe ändert | Lösung in der App |
| --- | --- | --- |
| Einkommensteuer im Alter | gemeinsame Steuer, zusammen nie höher als getrennt | rechnet wie für Alleinstehende, also eher vorsichtig; genauer mit der Rente des Partners |
| Kinderzulage im AVD | gibt es pro Kind nur einmal | Frage: „Bekommst du sie oder dein Partner?“ |
| Freibetrag für Kapitalerträge | 1.000 € pro Person, 2.000 € gemeinsam | Standard 1.000 €, änderbar |

Dafür genügen zwei Angaben: die Kinder im Assistenten und „verheiratet“ auf der Seite „Über mich“. Eine gemeinsame Planung für zwei Personen ist nicht Teil von Version 1.

## Auszahlungsphase

Die Auszahlung bekommt einen eigenen Bereich. Die Übersicht zeigt daraus nur zwei Zahlen: „so viel im Monat bis Alter X“ und „so viel auf einmal, nach Steuern“.

### Was je Topf möglich ist

| Topf | Auf einmal | Monatlich | Steuer | Krankenkasse (Pflichtversicherte) |
| --- | --- | --- | --- | --- |
| Gesetzliche Rente | nein | lebenslang | Anteil steigt je Jahrgang, ab Rentenbeginn 2058 alles | halber Beitrag |
| Betriebsrente | ganz oder teilweise, wenn der Vertrag es vorsieht | lebenslang | voll; bei Einmalzahlung alles im selben Jahr | voller Beitrag über dem Freibetrag; Einmalzahlung zählt 10 Jahre lang mit je 1/120 im Monat |
| AVD | bis 30 % zu Beginn | Auszahlungsplan bis mindestens 85 oder lebenslang, Start zwischen 65 und 70 | geförderter Teil voll | keine |
| Depot | jederzeit | frei wählbar | nur der Gewinn, davon 30 % steuerfrei bei Aktienfonds | keine |

Quellen: [Betriebsrente](https://www.transparent-beraten.de/betriebliche-altersvorsorge/auszahlung/), [AVD](https://www.finanzen.net/ratgeber/altersvorsorgedepot/altersvorsorgedepot-auszahlung/).

**Einmal oder monatlich?** Die App rechnet beides aus und stellt es nebeneinander: Betrag nach Steuer und Krankenkasse, und welche Monatsrente der Rest noch hergibt. Bei der Betriebsrente ist der Unterschied groß, weil eine Einmalzahlung den Steuersatz in diesem Jahr hochtreibt.

### Garantie und Börse im selben Vertrag

Nicht nur das Depot schwankt. Auch eine Betriebsrente mit Fondsanteil und das AVD hängen an der Börse. Für jeden Topf zeigt die App deshalb das Kapital am ersten Rententag und die Monatsrente daraus, jeweils garantiert, erwartet und bei schlechter Börse.

- **Betriebsrente:** Die garantierte Rente aus der Standmitteilung ist die Untergrenze. Der Fondsanteil ist einstellbar, etwa 50 %, der Rest wächst mit niedrigerer Rendite.
- **AVD:** Die Rendite richtet sich nach dem gewählten Depot. Ein Standarddepot [senkt den Aktienanteil](https://www.finanzfluss.de/vergleich/altersvorsorgedepot/) automatisch, je näher die Rente kommt.

### Arten der Entnahme

| Art | Was man einstellt | Was passiert |
| --- | --- | --- |
| Aufbrauchen | Dauer, zum Beispiel 30 Jahre | höchster gleichbleibender Betrag, am Ende ist das Geld weg |
| Kapital erhalten | nichts | man lebt nur vom Wachstum nach Inflation |
| Fester Betrag | Betrag im Monat | die App zeigt, wie lange es reicht |
| Fester Prozentsatz | zum Beispiel 4 % pro Jahr | geht nie ganz aus, schwankt aber mit der Börse |
| Leitplanken | Startbetrag, Unter- und Obergrenze | in schlechten Jahren etwas weniger, in guten etwas mehr |

Zu jeder Art lässt sich ein Einmalbetrag am Anfang und eine Barreserve für schlechte Jahre dazustellen. Das Ergebnis zeigt immer auch den niedrigsten und höchsten Monatsbetrag.

### Börsenverläufe durchspielen

Beim Entnehmen zählt die Reihenfolge der Jahre, nicht nur die Durchschnittsrendite. Beispiel: 400.000 €, 1.500 € im Monat, dreimal −20 % und 27-mal +7 % nach Inflation.

- Kommen die drei schlechten Jahre **zuerst**, ist das Geld nach 18 Jahren weg.
- Kommen sie **zuletzt**, sind nach 30 Jahren noch rund 500.000 € da.

Deshalb gibt es fertige Verläufe zum Anklicken:

- **Gleichmäßig:** jedes Jahr dieselbe Rendite
- **Schlechter Start:** Crash in den ersten Jahren, dann Erholung
- **Guter Start:** starke erste Jahre, später ein Crash
- **Lange Flaute:** zehn Jahre ohne Wachstum
- **Hohe Inflation:** das Geld verliert schneller an Wert
- **Zufall:** 500 Verläufe, siehe nächster Abschnitt
- **Selbst gebaut:** eigene Rendite für einzelne Jahre

Echte historische Kurse wären eine gute Ergänzung. Dafür ist erst zu klären, welche Daten frei verwendbar sind.

## Simulation verständlich zeigen

Monte Carlo heißt: Die App spielt viele mögliche Börsenverläufe durch, statt mit einer glatten Rendite zu rechnen. Das Ergebnis erscheint zuerst als Satz, das Diagramm folgt darunter.

- **Der Satz (Beispiel):** „In 83 von 100 Börsenverläufen reicht dein Geld bis 95.“
- **Drei Zahlen statt Fächer:** Netto im Monat, wenn es schlecht, mittel oder gut läuft.
- **Das Diagramm:** eine Linie für „erwartet“ und ein Band von „schlecht“ bis „gut“, direkt beschriftet, mit dem Alter unten.

Daneben gibt es die einfache Variante mit fester Rendite. Jeder Topf hat eine eigene Rendite, wählbar als vorsichtig, mittel, optimistisch oder als eigene Zahl.

### Entscheidungshilfen

- **Mehr oder weniger sparen:** Die App rechnet aus, welche Sparrate den Wunschbetrag genau erreicht.
- **AVD ja oder nein:** Derselbe Nettobetrag fließt einmal ins AVD und einmal ins Depot. Verglichen wird das Netto im Alter, mit Zulagen, Steuervorteil und späterer Steuer.
- **Welcher Beitrag:** Das AVD wird mit mehreren Beitragshöhen gerechnet. So sieht man, ab wann ein weiterer Euro im Depot besser wäre.
- **Betriebsrente hoch- oder runterfahren:** derselbe Vergleich, einschließlich Arbeitgeberzuschuss und Abgaben im Alter.

## Woher die Daten kommen

Eine amtliche Schnittstelle für alle Werte habe ich nicht gefunden. Es gibt aber für jeden Wert eine amtliche Quelle, und neue Werte kommen nur an wenigen Terminen im Jahr.

| Quelle | Liefert | So nutzen wir sie |
| --- | --- | --- |
| [Gesetze im Internet](https://www.gesetze-im-internet.de/svbezgrv_2026/) | Gesetzestexte als XML, etwa Rechengrößen, Rentenwert und Steuertarif | Hauptquelle für die automatische Suche |
| [Rechtsinformationen des Bundes](https://testphase.rechtsinformationen.bund.de/ueber) | Gesetzestexte über eine offene Schnittstelle | später als Ersatz, noch Testphase und nicht vollständig |
| [Finanzministerium, Rechenplan als XML](https://www.bmf-steuerrechner.de/interface/programmablauf.xhtml) | komplette Lohnsteuer mit allen Grenzen | automatisch in Programmcode übersetzen; Nutzungsbedingungen vorher klären |
| [Finanzministerium, Schnittstelle](https://www.bmf-steuerrechner.de/interface/einganginterface.xhtml) | fertige Steuerberechnung | nur für Tests, anderes ist untersagt |
| [Arbeitsministerium, Rechengrößen](https://www.bmas.de/DE/Service/Gesetze-und-Gesetzesvorhaben/sozialversicherungs-rechengroessenverordnung-2027.html) | Beitragsgrenzen, Durchschnittsgehalt | Gegenprobe zu den Gesetzestexten |
| [Statistisches Bundesamt](https://www.destatis.de/DE/Service/OpenData/genesis-api-webservice-oberflaeche.html) | Inflation, auch historisch | automatisch, kostenlos mit Quellenangabe |
| [Rentenversicherungsbericht](https://bvn.de/Mitgliederservice/Aktuell/2026/20261125_Rentenversicherungsbeitrag.php) | Ausblick bis 2040 | Startwerte für Annahmen |
| [Agent Data Hub](https://api.agentdatahub.de/data/de-social-security) | Sozialwerte seit 2000 als JSON, schon mit 2027 | nur als Gegenprobe, Betreiber und Lizenz sind unklar |
| [GETTSIM](https://github.com/ttsim-dev/gettsim) | Steuer- und Sozialregeln als Programm | nur Ergebnisse vergleichen; die AGPL-Lizenz würde sonst auch für unseren Code gelten |

### Termine im Jahr

- **Januar:** neue Sozialwerte gelten, Basiszins für die Fondssteuer
- **Juli:** neuer Rentenwert
- **Oktober und November:** Beitragsgrenzen und Zusatzbeitrag für das nächste Jahr, Rentenversicherungsbericht
- **Dezember:** Steuergesetze für das nächste Jahr, manchmal erst danach

### Vom Amt ins Repo, ohne Handarbeit

Eine GitHub Action sucht jede Woche nach neuen Werten und veröffentlicht sie selbst. Ein Mensch wird nur gefragt, wenn etwas nicht zusammenpasst.

1. **Nachsehen:** Die Action ruft die amtlichen Quellen ab und vergleicht sie mit dem letzten Stand. Ohne Änderung ist sie hier fertig.
2. **Zahl lesen:** Ein fester Programmteil liest die Zahl aus dem Gesetzestext. Die KI liest dieselbe Stelle unabhängig davon und muss den Satz wörtlich zitieren.
3. **Erklären:** Die KI schreibt ein bis zwei einfache Sätze dazu. Fällt sie aus, springt ein fester Satzbaustein ein.
4. **Prüfen:** Beide Zahlen sind gleich, das Zitat steht so in der Quelle, der Sprung ist plausibel, eine zweite Quelle bestätigt den Wert, und alle Tests laufen durch.
5. **Veröffentlichen:** Die Action signiert die Wertedatei und lädt sie hoch.

Die Zahl kommt damit immer aus der Quelle. Die KI liefert den Text und eine Gegenprobe. Was danach passiert, hängt vom Ergebnis ab:

| Ergebnis der Prüfung | Was passiert |
| --- | --- |
| alles bestanden, Regel ist verkündet | geht automatisch online |
| alles bestanden, aber nur ein Entwurf | geht als Entwurf online, in der App zunächst ausgeschaltet |
| Zahlen widersprechen sich oder eine Quelle fehlt | alter Wert bleibt, du bekommst eine Nachricht |
| neues Gesetz braucht eine neue Formel | Aufgabe im Repo, nötig ist ein App-Update |

**Kosten:** GitHub Actions ist für öffentliche Repos [kostenlos](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration). Die KI braucht einen eigenen API-Schlüssel, denn GitHubs eigenes Angebot wurde [am 30. Juli 2026 eingestellt](https://github.blog/changelog/2026-07-30-github-models-is-now-retired/). Bei wöchentlichen Läufen mit je 20.000 gelesenen und 1.000 geschriebenen Tokens kostet ein kleines Modell wie [Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing) rund 0,13 US-Dollar im Jahr.

GitHub hat [zwei Eigenheiten](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), die wir abfangen:

- **Abschaltung nach 60 Tagen Ruhe:** Die Action schreibt jede Woche „zuletzt geprüft am“ ins Repo. So bleibt es aktiv, und die App kann das Datum anzeigen.
- **Verspätete oder ausgefallene Läufe:** Ein kleiner Cronjob auf dem Webspace schickt eine E-Mail, wenn das Datum älter als 14 Tage ist.

Jeder Wert trägt Quelle, Zitat, Prüfdatum und Status: geltend, beschlossen oder Entwurf. Die App kennzeichnet Erklärungen, die von der KI stammen. Ein Eintrag sieht so aus:

```json
{
  "id": "kv.beitragsgrenze",
  "jahr": 2027,
  "alt": 69750,
  "neu": 76500,
  "einheit": "EUR/Jahr",
  "art": "gesetz",
  "status": "beschlossen",
  "paket": "sozialwerte-2027",
  "erklaerung": "Bis zu diesem Gehalt zahlst du Beiträge zur Krankenkasse. Die Grenze steigt 2027.",
  "erklaerungVon": "ki",
  "quelle": "https://www.bmas.de/...",
  "zitat": "(Satz aus der Quelle, wörtlich)",
  "geprueftAm": "2026-12-25",
  "abAppVersion": "1.0"
}
```

### Vom Repo in die App

Der Nutzer wählt, wie die App nach neuen Werten sucht:

- **Aus:** Neue Werte kommen nur mit einem App-Update.
- **Manuell (Standard):** Ein Knopf „Nach neuen Werten suchen“.
- **Automatisch:** Die App schaut beim Öffnen nach, höchstens einmal pro Woche.

Übernommen wird nie etwas von allein. Die App zeigt jede Änderung mit altem und neuem Wert, Erklärung, Quelle und der Wirkung auf das eigene Ergebnis:

| Wert | Bisher | Neu | Erklärung |
| --- | --- | --- | --- |
| Beitragsgrenze Krankenkasse | 69.750 € | 76.500 € | Bis zu diesem Gehalt zahlst du Beiträge. |
| Freibetrag Betriebsrente | 197,75 € | 206,50 € | Auf diesen Teil zahlst du im Alter keinen Krankenkassenbeitrag. |

Dafür gelten vier Regeln:

- **Einzeln oder alles:** Jeder Wert hat einen Haken, dazu gibt es „Alle übernehmen“.
- **Gesetz und Annahme sind getrennt:** Eine Annahme wie die Inflation ist Geschmackssache. Wer einen Gesetzeswert ablehnt, sieht im Ergebnis den Hinweis „rechnet mit altem Recht“.
- **Eigene Werte bleiben:** Was der Nutzer selbst überschrieben hat, wird nie ersetzt.
- **Rückgängig:** Jede Übernahme steht in einer Liste und lässt sich zurücknehmen.

Brauchen neue Gesetze neue Formeln, reicht die Wertedatei nicht. Die App sagt dann, dass ein App-Update nötig ist.

### Technik dahinter

- **Eigene Adresse:** Die App ruft eine Subdomain auf dem Webhosting bei netcup auf. Dort liegen auch Projektseite und Webversion. Vorgesehen ist werte.rentspannt.de, sobald die Domain registriert ist. Zieht die Datei später um, bleibt die Adresse gleich.
- **Hochladen:** Die GitHub Action kopiert fertige Dateien verschlüsselt auf den Webspace, per SSH oder FTPS, je nach Tarif. Der Zugang gilt nur für diesen einen Ordner. Die [Anleitung von netcup](https://raw.githubusercontent.com/netcup-community/community-tutorials/main/community-tutorials/automating-deployment-with-github-actions/02-de.md) nutzt einfaches FTP ohne Verschlüsselung, das übernehmen wir nicht.
- **Datenmenge:** Bei 50 KB pro Datei und wöchentlicher Suche brauchen 10.000 Nutzer rund 2 GB im Monat.
- **Reserve:** Fällt der Webspace aus, rechnet die App mit den letzten Werten weiter. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) bleibt als Ersatz möglich.
- **Signatur:** Die App prüft die Datei mit einem eingebauten Schlüssel und verwirft gefälschte oder unplausible Werte. Das schützt auch, falls jemand den Webspace knackt.
- **Datenschutz:** Beim Abruf sieht netcup die IP-Adresse, sonst nichts. Das gehört in die Datenschutzerklärung.
- **Docker:** Die Docker-Version ist für Leute mit eigenem Server. Auf dem Webhosting läuft die Webversion, die nur aus fertigen Dateien besteht.

Der Status ist gerade jetzt wichtig: Der höhere Grundfreibetrag für 2027 ist [noch nicht beschlossen](https://www.finanz.de/news/neue-steuerregeln-2027-aenderungen-11003/). Vorsorgeplan rechnet im Standard schon mit dem Entwurf. Unsere App nimmt geltendes Recht und bietet Entwürfe als Schalter an.

Aktuelle Werte und Testplan: [Werte und Tests](werte-und-tests.md)

## Technik

Ein gemeinsamer Rechenkern bedient Webseite, Docker-Version und App. Die App funktioniert ganz ohne Internet, alle Zahlen bleiben auf dem Gerät.

*Diagram: Ein Rechenkern für Web und App (Technischer Aufbau · von den Quellen bis zur App)*

Amtliche Quellen · Steuer, Sozialwerte, · Inflation\
GitHub Action, wöchentlich · KI erklärt, Tests prüfen, · Rückfrage nur im Zweifel\
Wertedatei bei netcup · Wert, Quelle, Status, signiert; · liegt auch der App bei\
Rechenkern, läuft ohne Internet\
Vorsorgeplan, unverändert · Bausteine: Steuer, Rentenwert, AVD, Depot\
Eigene Jahresschleife (TypeScript) · Beginn, Pausen, bAV, Riester, Entnahme\
Oberfläche (React) · Assistent, Übersicht, Simulation, Entnahme, Aktuell, Mehr. Speichert nur auf dem Gerät.\
Webseite\
Docker zum Selbsthosten\
Android-App

### Rechenkern: Vorsorgeplan bleibt unverändert

[Vorsorgeplan](https://github.com/inazr/vorsorgeplan) steht unter MIT-Lizenz. Sie erlaubt ausdrücklich, die Software zu ändern und zu verkaufen. Bedingung: Der Hinweis „Copyright (c) 2026 Stephan Ohm“ und der Lizenztext liegen dem Projekt und der App bei, zum Beispiel unter „Über die App“. Eine Garantie auf richtige Ergebnisse gibt der Autor nicht.

- **Dafür:** Der Kern hat rund 1.700 Zeilen, läuft ohne Oberfläche und besteht 263 eigene Prüfungen. Steuer, Krankenkasse und AVD sind schon sehr genau abgebildet.
- **Dagegen:** Es gibt nur einen Entwickler, die letzte Version ist vom 29. Oktober 2026. Betriebliche Altersvorsorge, Riester, Renditen je Topf, eigener Beginn je Vorsorge, Pausen, Ereignisse und Leitplanken fehlen.

Deshalb liegt das Original unverändert im Projekt, und unsere Teile kommen daneben. So lassen sich neue Versionen übernehmen:

1. **Original:** eine feste Version, zurzeit 1.6.0. Ein Test stellt sicher, dass keine Datei verändert wurde.
2. **Eigene Jahresschleife:** Unser TypeScript-Teil rechnet selbst Jahr für Jahr. Für Steuer, Rentenwert, AVD und Depot ruft er einzelne Bausteine des Originals auf.
3. **Gesetzeswerte:** kommen aus unserer Wertedatei und ersetzen beim Start die Tabellen des Originals.
4. **Eine Tür:** Die App spricht nur mit unserer eigenen Schnittstelle. Der Kern lässt sich später austauschen, ohne die App umzubauen.

Die fertige Gesamtrechnung des Originals nutzen wir nur zum Vergleich. Sie kennt einen gemeinsamen Beginn für alle Entnahmen, eine einzige Rendite und keine Beitragspausen. Ein Versuch mit Version 1.6.0 zeigt, dass die Bausteine einzeln funktionieren: Bei gleichen Eingaben kam unsere Schleife auf 3.708 € netto im Monat, das Original auf 3.706 €. Eigener Beginn je Vorsorge, Pausen und betriebliche Altersvorsorge liefen mit. Noch nicht erprobt sind Riester, Leitplanken und Ereignisse.

Mit der Vorversion 1.5.1 läuft derselbe Versuch nicht, weil dort eine Funktion fehlt. Das fällt sofort beim Laden auf. Schwerer zu bemerken ist eine Funktion, die gleich heißt, aber anders rechnet. Dafür braucht unser Teil eigene Tests.

Neue Versionen des Originals findet ebenfalls eine GitHub Action. Sie baut sie testweise ein, lässt alle Tests laufen und zeigt, wie sich Beispielpläne ändern. Übernommen wird erst nach einer Freigabe von Hand, denn es ist fremder Code und kann jedes Ergebnis verändern.

Kommt vom Original nichts mehr oder müssen wir zu oft eingreifen, wird daraus eine eigene Kopie. Die Lizenz erlaubt das jederzeit.

### App: React mit Capacitor

[Capacitor](https://capacitorjs.com) verpackt die Weboberfläche als Android-App. Expo wäre auch möglich, passt hier aber schlechter:

| Kriterium | Capacitor | Expo / React Native |
| --- | --- | --- |
| Webseite und Docker | dieselbe Oberfläche | Web-Datenbank ist [noch Alpha](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/) |
| Diagramme und Tabellen | normale Webtechnik | eigene Bibliotheken nötig |
| Rechentempo | Browser-Engine mit JIT-Compiler | Hermes [ohne JIT](https://engineering.fb.com/2019/07/12/android/hermes/); derselbe Kern lief im Test ohne JIT rund dreimal so lang |
| Verschlüsselte Datenbank | [SQLCipher-Plugin](https://github.com/capacitor-community/sqlite) | in expo-sqlite eingebaut |
| App-Sperre | Plugin für Fingerabdruck und Gesicht | eingebaut |
| Natives Gefühl | gut, wenn man darauf achtet | besser |

### Schutz der Daten auf dem Handy

- **Verschlüsselung:** Die Datenbank ist mit AES-256 verschlüsselt. Der Schlüssel entsteht auf dem Gerät und liegt im Android Keystore.
- **App-Sperre:** Fingerabdruck oder Gesicht, sonst die Geräte-PIN. Sie greift beim Öffnen und nach einer einstellbaren Zeit im Hintergrund.
- **Vorschau ausblenden:** Zahlen erscheinen nicht in der App-Übersicht und nicht auf Screenshots, abschaltbar.
- **Sicherung:** Export als Datei mit eigenem Passwort, sonst sind die Daten bei Handyverlust weg.
- **Webseite und Docker:** Dort gibt es diese Datenbank-Verschlüsselung nicht. Die Daten liegen im Browser, geschützt durch die Anmeldung am Gerät.

iOS ist vorerst nicht geplant, bleibt mit Capacitor aber möglich.

## Abgrenzung zu Seasn und Finanzfluss Copilot

Beide Apps beginnen beim heutigen Vermögen. Unser Planer beginnt bei der Frage, was im Alter netto ankommt. Stand der Angaben ist Dezember 2026.

| Thema | Seasn | Finanzfluss Copilot |
| --- | --- | --- |
| Stärke | Rente, Ereignisse und Simulationen in einer App | Vermögen und Depot im Detail |
| Fehlt für unser Ziel | Entnahmestrategien, sichtbarer Rechenweg, klare Erklärungen | Rentenprognose in der App, bisher gibt es dafür einzelne Rechner auf der Webseite |
| Was geplant ist | keine öffentliche Roadmap gefunden; angekündigt ist [eine KI, die Szenarien durchspielt](https://frankfurt-main-finance.com/die-seasn-app-macht-finanzplanung-verstaendlich/) | im sichtbaren Teil der [Roadmap](https://finanzfluss.frill.co/roadmap) nichts zur Rente; in Arbeit ist „Finanzielle Ziele visualisieren“ |
| Zeichen für mehr Rente | Das [Förderprojekt](https://seasn.de/efre) läuft bis 31. Januar 2028. | [Riester-Verträge](https://finanzfluss.frill.co/announcements) lassen sich seit Dezember 2026 erfassen, seit November gibt es einen Rechner „Riester oder AVD“. |

Das größere Risiko ist Finanzfluss: Reichweite, Rechner und erste Verträge sind schon da. Gründer Thomas Kehl nannte bereits [im Januar 2024](https://financefwd.com/de/finanzfluss-copilot-podcast/) eine Rentenprognose aus dem aktuellen Vermögen als Ziel.

Daraus folgt für uns: klein bleiben und zuerst liefern, was beiden fehlt. Das sind Auszahlungsplanung, sichtbarer Rechenweg und Erklärungen für zwei Wissensstufen, alles ohne Konto.

## Finanzierung

Alle Berechnungen sind kostenlos, ohne Werbung und ohne Begrenzung bei Depots. Geld kostet nur „Plus“: einmal 6,99 €, für immer. Die Regel lautet: Eins nach dem anderen ist frei, mehrere gleichzeitig ist Plus.

| Funktion | Kostenlos | Plus |
| --- | --- | --- |
| Vorsorgearten und Depots | alle, beliebig viele | alle, beliebig viele |
| Simulationen gleichzeitig | 1 | bis zu 10 anlegen, 5 nebeneinander vergleichen |
| Entnahmepläne gleichzeitig | 1, alle Arten | bis zu 10 anlegen, 5 nebeneinander vergleichen |
| Gute und schlechte Börse, Monte Carlo | ja | ja |
| Beste Aufteilung finden | nein | ja |
| Rechenweg, Export, neue Werte, App-Sperre | ja | ja |

- **Play Store:** Plus läuft über die Abrechnung von Google. [Links zu anderen Bezahlwegen](https://support.google.com/googleplay/android-developer/answer/9858738) sind dort nicht erlaubt.
- **Webseite und Docker:** Plus ist dort frei. Mit der offenen Lizenz (AGPL) darf ohnehin jeder die App selbst bauen, bezahlt wird die bequeme Version aus dem Store.
- **Hinweise in der App:** keine Beratung, keine Produktempfehlung, Ergebnisse ohne Gewähr.

## Etappen

1. **Entwurf:** fertig, als Klick-Prototyp für Handy und Desktop
2. **Rechenkern:** Vorsorgeplan unverändert einbinden, dazu die eigene Jahresschleife für die vier Bausteine, mit Tests
3. **Version 1 als Webseite und Docker:** alle Bereiche aus dem Prototyp mit echter Rechnung, danach Riester, weitere Einnahmen, Leitplanken und Ereignisse
4. **Vergleich mit anderen Rechnern:** Abweichungen erklären oder beheben
5. **Veröffentlichung als Open Source:** Projektseite, Webversion und Wertedatei bei netcup, automatische Suche nach neuen Werten
6. **Android-App im Play Store:** Verschlüsselung, App-Sperre, Plus
7. **Version 2:** weitere Vorsorgearten

Bauplan für den Agenten mit Technik, Rechenregeln und Arbeitspaketen: [Umsetzung](umsetzung.md)

## Name

Das Projekt heißt **Rentspannt**, aus „Rente“ und „entspannt“. Als Untertitel steht „dein Rentenplaner“ dabei, damit jeder das Thema sofort erkennt.

Bei der DENIC fand sich am 27. Dezember 2026 kein Eintrag für rentspannt.de und auf npm kein Paket mit diesem Namen. Play Store und Markenregister (DPMA) sind noch zu prüfen. Autokorrektur und Sprachsuche machen leicht „entspannt“ daraus.

## Entscheidungen

- Name: Rentspannt, Untertitel „dein Rentenplaner“
- **Projekt:** eigenes Projekt, nicht zusammen mit dem Autor von Vorsorgeplan
- **Nicht dabei:** Kontosync, Ausgaben und Gesamtvermögen
- **Erklärungen:** immer in zwei Fassungen, Einfach und Experte
- **Rechenkern:** Vorsorgeplan bleibt unverändert, unsere eigene Jahresschleife nutzt nur seine Bausteine
- **Neue Werte:** automatische Suche und Veröffentlichung, Rückfrage nur bei Widersprüchen
- **Hosting:** Webhosting und Domain bei netcup
- **Lizenz:** AGPL 3.0 oder neuer, Name und Logo ausgenommen (bis 29. Dezember 2026 MIT)
- **Finanzierung:** Rechnen kostenlos, „Plus“ einmalig 6,99 € für mehrere Pläne gleichzeitig und „Beste Aufteilung finden“
- **Plattform:** Webseite, Docker und Android, iOS später
- Darstellung: „Aktuell“ ist durchgezogen, alles Abweichende gestrichelt
- Börse in der Rente: Crash und schwache Jahre stellt man je Entnahme-Szenario ein
- Beginn: Jede Vorsorge hat ein eigenes Startalter und kann pausieren, auch in der Simulation
- Alter: Die App fragt das Geburtsdatum ab und rechnet Alter und Rentengrenzen selbst aus
- Rentenreform: Gerechnet wird mit geltendem Recht, der Entwurf lässt sich zuschalten

Noch offen:

- [ ] Play Store und Markenregister auf „Rentspannt“ prüfen, dann rentspannt.de registrieren
