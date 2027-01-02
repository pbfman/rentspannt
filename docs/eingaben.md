# Eingaben und Startwerte

**Fett** steht, was schon der Assistent fragt. Alles andere liegt auf den Detailseiten und hat einen Startwert, den man ändern kann. Die Felder zu Riester folgen dem, was Anbieter jedes Jahr mitteilen müssen ([§ 92 EStG](https://www.gesetze-im-internet.de/estg/__92.html), [§ 7a AltZertG](https://www.gesetze-im-internet.de/altzertg/__7a.html)), und der [Muster-Standmitteilung](https://www.gdv.de/resource/blob/6312/4f93e7e0d3703eba7503032de250c400/2-gdv-muster-standmitteilung-riester-hybrid-02-2017-data.pdf) der Versicherer. Startwerte ohne Quelle sind Vorschläge. Bei leeren Feldern schätzt die App und kennzeichnet den Wert als geschätzt.

## Über mich

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Geburtsdatum** | keiner | ab 1930 | Alter, Rentengrenzen, Beginn auf den Monat |
| **Kinder mit Kindergeld** | 0 | 0 bis 8 | Kinderzulage, Pflegebeitrag |
| **Alter des jüngsten Kindes** | 5 | 0 bis 17 | wie lange es die Kinderzulage gibt |
| Erwachsene Kinder | nein | ja, nein | kein Zuschlag für Kinderlose in der Pflegeversicherung |
| **Was gerade zutrifft** | angestellt | angestellt, selbstständig, arbeitslos mit Arbeitslosengeld, kein Einkommen | ob und wie viel Rentenbeiträge fließen |
| **Bruttogehalt im Monat** | geschätzt 4.000 € | 0 bis 30.000 € | Rentenpunkte, Steuervorteil |
| Ich arbeite bis | Beginn der gesetzlichen Rente | 17 bis 75 | Ende aller Beiträge |
| Verheiratet | nein | ja, nein | Hinweis zur Steuer, Freibetrag für Kapitalerträge |
| Krankenkasse im Alter | gesetzlich | gesetzlich, privat | Abzüge im Alter |
| Beitrag der privaten Krankenkasse | 600 € | 0 bis 3.000 € | nur bei „privat“, nach heutigen Preisen |
| Kirchensteuer | nein | ja, nein | Einkommen- und Kapitalsteuer |
| Bundesland | keiner | 16 Länder | Kirchensteuer 8 oder 9 %, Pflegebeitrag in Sachsen |
| Steuerklasse | I, verheiratet IV | I bis VI | was die betriebliche Altersvorsorge netto kostet |
| Gehälter pro Jahr | 12 | 12 bis 15 | Jahresbrutto |
| Arbeitszeit in Prozent | 100 % | 1 bis 100 % | Umrechnung bei Teilzeit |

Das Nettogehalt berechnet die App aus dem Brutto. Es dient nur dem Vergleich und als Startwert für den Wunschbetrag.

## Für jede Vorsorge gleich

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| Beginn der Auszahlung | reguläres Rentenalter | je Vorsorge verschieden | eigener Beginn je Vorsorge |
| Pause | keine | 0 bis 40 Jahre, mit Beginn | Elternzeit, Sabbatical, Arbeitslosigkeit |
| Beitrag in der Pause | 0 € | bis 5.000 € | weniger statt nichts einzahlen |
| Beitrag steigt im Jahr um | 0 %, Depot 1 % | 0 bis 10 % | zum Beispiel mit dem Gehalt |
| Stand mit Datum | heute | nicht in der Zukunft | bisherige Rendite, Hochrechnung bis heute |

## Gesetzliche Rente

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Rente laut Rentenbrief** | aus dem Gehalt geschätzt | 0 bis 6.000 € | der letzte der drei Beträge, vor Abzügen |
| **Versicherungsjahre bis heute** | Alter minus 21 | 0 bis 50 | Rente nach 35 oder 45 Jahren |
| Rente ab | 67 | 60 bis 75 | Abschlag oder Zuschlag |
| Rente steigt im Jahr um | siehe Annahmen | 0 bis 6 % | Kaufkraft der Rente |
| In der Pause zählt noch | 0 %, mit Arbeitslosengeld 80 % | 0 bis 100 % | Rentenpunkte in dieser Zeit |
| Schwerbehinderung | nein | ja, nein | Beginn ab 62 |
| Datum des Rentenbriefs | laufendes Jahr | Jahr | richtiger Rentenwert |
| Kindererziehungszeit bei dir | 0 Jahre | 0 bis 3 Jahre | zusätzliche Rentenpunkte |

## Betriebliche Altersvorsorge

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Dein Anteil aus dem Gehalt** | geschätzt 100 € | 0 bis 1.500 € | nur dieser Teil senkt das Brutto |
| **Zuschuss vom Arbeitgeber** | 15 % des eigenen Anteils | 0 bis 1.500 € | kommt dazu |
| **Vertragsguthaben** | geschätzt 5.000 € | ab 0 € | nicht die Summe der Beiträge |
| **Rentenfaktor** | 27 € je 10.000 € | 15 bis 45 € | Monatsrente |
| **Fondsanteil** | 50 % | 0 bis 100 % | dieser Teil schwankt mit der Börse |
| Garantierter Rentenfaktor | 24 € je 10.000 € | 10 bis 45 € | garantierter Betrag |
| Garantierte Mindestrente, Garantiekapital | keine | aus dem Vertrag | garantierter Betrag, wenn er höher ist |
| Fondsanteil ändert sich laufend | nein | ja: eine Rendite für den ganzen Vertrag | dynamische Wertsicherung |
| Garantierte Beiträge | 100 % | 0 bis 100 % | Untergrenze zum Beginn |
| Rendite der Fonds | 6 % | 0 bis 12 % | Wachstum |
| Rendite vom Rest | 3 % | 0 bis 8 % | Sicherungsvermögen |
| Kosten im Jahr | 1 % | 0 bis 4 % | mindert die Rendite |
| Auszahlung als | Rente | Rente, Einmalbetrag | Steuer und Krankenkasse |
| Vertrag läuft seit | keiner | Datum | bisherige Rendite |

## Depot

Alle Felder gibt es je Depot.

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Sparrate im Monat** | geschätzt 100 € | 0 bis 5.000 € | Wachstum |
| **Depotwert** | geschätzt 5.000 € | ab 0 € | Ausgangspunkt |
| **Kosten im Jahr (TER)** | 0,2 % | 0 bis 4 % | mindert die Rendite; Rechner für mehrere Sparpläne |
| Entnahme ab | reguläres Rentenalter | frei | auch vor oder nach der gesetzlichen Rente |
| Davon selbst eingezahlt | 75 % des Werts | ab 0 € | Steuer nur auf den Gewinn |
| Rendite im Jahr | 6 % | 0 bis 12 % | vorsichtig 4, optimistisch 8 |
| Schwankung | 16 % | 0 bis 40 % | Börsenverläufe, Wert wie Vorsorgeplan |
| Einzahlen bis Alter | bis zum Arbeitsende | 17 bis 90 | früher aufhören |
| Einmalig dazu | 0 € | ab 0 € | Bonus, Erbschaft |
| Freistellungsauftrag | 1.000 € | 0 bis 1.000 €, verheiratet 2.000 € | steuerfreier Gewinn pro Jahr |
| Aktienfonds | ja | ja, nein | 30 % der Gewinne steuerfrei |
| Ausschüttend | nein | ja, nein | Steuer schon beim Sparen |
| Gespart seit | keiner | Datum | bisherige Rendite |

## Altersvorsorgedepot (AVD)

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Eigener Beitrag im Monat** | 150 € | 0 bis 570 € | volle Grundzulage von 540 € im Jahr |
| **Guthaben** | 0 € | ab 0 € | Ausgangspunkt |
| Kinderzulage geht an | mich | mich, anderer Elternteil | bis 300 € je Kind und Jahr |
| Auszahlung ab | 67 | 65 bis 70, früher nur mit gesetzlicher Rente | Gesetz |
| Auszahlung als | Auszahlplan | Auszahlplan, lebenslange Rente | Dauer |
| Auszahlplan bis Alter | so weit wie die Entnahme, mindestens 95 | 85 bis 105 | mindestens bis 85 |
| Zu Beginn auf einmal | 0 % | 0 bis 30 % | Gesetz |
| Rendite im Jahr | 6 % | 0 bis 12 % | wie das Depot |
| Kosten im Jahr | 0,5 % | 0 bis 4 % | beim Standarddepot höchstens 1 % |
| Garantierte Beiträge | 0 % | 0, 80 oder 100 % | je nach Produkt |
| Steuererstattung | ins Depot | ins Depot, ausgeben | was mit dem Steuervorteil passiert |

## Riester

| Feld | Startwert | Wozu |
| --- | --- | --- |
| Riester-Guthaben | keiner | Ausgangspunkt. In der Jahresmitteilung: „Gebildetes Kapital“ oder „Stand des Altersvorsorgevermögens“ |
| Was damit passieren soll | ruhen lassen | behalten, ruhen lassen, ins AVD übertragen |
| Vertragsbeginn | keiner | nur zur Übersicht |
| Kosten beim Übertrag | 300 € | das Höchste, was beide Anbieter zusammen verlangen dürfen |
| Steuererstattung | ins Depot | ins Depot oder ausgeben; nur wer weiter einzahlt |
| Summe der Beiträge, Summe der Zulagen | keine | garantierte Summe; manche Anbieter nennen nur eine gemeinsame Zahl |
| Garantierte Rente im Monat | keine | Untergrenze der Rente; in der Jahresmitteilung bei „Beitragsfreistellung“ |
| Rendite | 1,7 % | Startwert wie bei Finanzfluss |

## Wunsch und Entnahme

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| **Wunsch netto im Monat** | 85 % des heutigen Nettos | 0 bis 20.000 € | Lücke, in heutiger Kaufkraft |
| **Ab welchem Alter** | 67 | 60 bis 75 | Startwert für den Beginn jeder Vorsorge |
| Art der Entnahme | aufbrauchen | aufbrauchen, Kapital erhalten, fester Betrag, fester Prozentsatz, Leitplanken | siehe [So wird gerechnet](rechnung.md#entnahme-aus-dem-depot) |
| Entnahme ab | wie beim Depot | frei | eigener Beginn je Szenario |
| Soll reichen bis Alter | 95 | 76 bis 105 | Höhe der Rate |
| Zu Beginn auf einmal | 0 € | ab 0 € | zum Beispiel Reise oder Umbau |
| Betrag im Monat | 1.000 € | 0 bis 50.000 € | nur beim festen Betrag |
| Anteil pro Jahr | 4 % | 0,5 bis 15 % | nur beim festen Prozentsatz |
| Rendite im Alter | wie beim Depot | 0 bis 12 % | vorsichtiger angelegt: 4 % |
| Börse | normal | normal, Crash, schwache Jahre | je Szenario |
| Crash | 40 % mit 68 | 5 bis 80 % | nur bei „Crash“ |
| Schwache Jahre | 10 Jahre mit 1 % | 1 bis 30 Jahre, −5 bis 6 % | nur bei „schwache Jahre“ |
| Barreserve | 0 Jahre | 0 bis 5 Jahre | überbrückt schlechte Jahre |

## Weitere Einnahmen

| Feld | Startwert | Erlaubt | Wozu |
| --- | --- | --- | --- |
| Betrag im Monat | 300 € | ab 0 € | zum Beispiel Miete oder Minijob |
| Ab Alter, bis Alter | 67, lebenslang | frei | Dauer |
| Steigt im Jahr um | 2 % | 0 bis 10 % | Ausgleich der Inflation |
| Muss versteuert werden | ja | ja, nein | Einkommensteuer |

## Ereignisse

Teilzeit, Gehaltssprung, neue Sparrate, Einmalzahlung oder ein Vertrag, der ruht: jeweils ab einem Alter, einzeln abschaltbar, in „Aktuell“ und je Simulation.

## Annahmen für die Zukunft

| Annahme | Startwert | Begründung |
| --- | --- | --- |
| Inflation | 2 % | Ziel der EZB |
| Eigenes Gehalt | +2,5 % pro Jahr | Vorschlag; Vorsorgeplan nimmt 3 % |
| Allgemeine Löhne | +3 % pro Jahr | wie Vorsorgeplan; bestimmt Beitragsgrenzen |
| Gesetzliche Renten | +2,8 % pro Jahr bis 2040, danach +2,6 % | [Modellrechnung der Bundesregierung](https://www.netz-trends.de/rentenversicherungsbericht-2026-beitragssatz-rentenniveau/), danach wie Vorsorgeplan |
| Rentenbeitrag | 18,6 %, ab 2028 19,8 %, bis 2040 21,0 % | [Rentenversicherungsbericht 2026](https://bvn.de/Mitgliederservice/Aktuell/2026/20261125_Rentenversicherungsbeitrag.php) |
| Krankenkasse, Zusatzbeitrag | 2,9 %, jedes Jahr +0,03 Punkte | wie Vorsorgeplan |
| Steuergrenzen | wachsen mit der Inflation | alternativ eingefroren, als Test |
| Steuer auf Depotgewinne | 25 % plus Soli | ab einem Jahr änderbar, als Test |
| Förderung im AVD | bleibt wie im Gesetz | ab einem Jahr änderbar, als Test |

Wer nicht einzeln einstellen will, wählt eines von drei Paketen: vorsichtig, mittel oder optimistisch.
