# Vergleich mit anderen Rechnern

Stand 31. Dezember 2026. Neben eigenen Tests wird die Rechnung mit einer zweiten, unabhängigen Fassung und mit anderen Rechnern verglichen.

## Zweite, unabhängige Rechnung

`tests/zweitrechnung.ts` rechnet Monat für Monat und ist aus Gesetz und [Rechenregeln](rechnung.md) neu geschrieben, ohne Rechenkern und ohne `src/rechnung`. 1.000 zufällige Pläne laufen an vier verschiedenen Tagen gegen die App. Jeder zweite hat Ereignisse und ein schwieriges Entnahme-Szenario mit Einmalentnahme, Barreserve, Crash, schwachen Jahren oder Leitplanken.

| Verglichen | Erlaubt | Erklärung |
| --- | --- | --- |
| Rente, bAV, Riester, Einnahmen: jeder Bruttobetrag in jedem Jahr | 0,7 % | Beitragsgrenze je Jahr statt je Monat |
| AVD: jeder Bruttobetrag in jedem Jahr | 1,5 % | Jahres- statt Monatsschritte im letzten Jahr |
| Guthaben in jedem Jahr der Ansparphase | 1 % | Jahres- statt Monatsschritte |
| Netto zusammen im angezeigten Jahr | 1,2 %, mit schwierigem Szenario 2,5 % | größter Unterschied in dem Jahr, in dem im Depot der alte Bestand aufgebraucht ist |
| Netto über die ganze Rentenzeit | 1 % | – |

Der Vergleich hat Fehler der App gezeigt, alle sind behoben. Die wichtigsten: Bei einer Rente vor 67 fehlten die Beitragsjahre erst nach und nach statt ab dem ersten Jahr. Eine Barreserve blieb am Ende liegen, statt mitzuzählen. Das Entnahme-Szenario galt schon ab dem 1. Januar statt ab dem Beginn. Ein Crash gleich zu Beginn der Entnahme blieb bei im Dezember Geborenen aus. Bei 8.000 weiteren zufälligen Plänen lag der größte Unterschied beim Netto über die ganze Rentenzeit bei 0,9 %, im Mittel waren es 0,02 %.

Dazu kamen Probeläufe mit absichtlich verfälschten Rechenstellen. Was die Tests dabei nicht bemerkten, ist in `tests/genau.test.ts` von Hand nachgerechnet; Reste ohne Wirkung auf die Anzeige sind geblieben.

## Bundesfinanzministerium

36 Fälle in allen sechs Steuerklassen gegen die Prüfschnittstelle (`tests/bmf.json`): Lohnsteuer und Soli weichen höchstens 2 € im Jahr ab. Das Ministerium rundet Zwischenschritte auf volle Euro.

## Andere Rechner

Die Werte sind als feste Tests gespeichert (`tests/vergleich-finanzfluss.test.ts`, `tests/finanzfluss.json`, `tests/gegenprobe.test.ts`).

## Vorsorgeplan 1.6.0 (Original)

Gesamtrechnung ohne betriebliche Altersvorsorge, höchstes Netto bei „Depot mit 95 aufgebraucht“, in Preisen von 2026 wie im Original. Grenze 1 %.

| Jahrgang | Brutto im Jahr | Original | Rentspannt | Abweichung |
| --- | --- | --- | --- | --- |
| 1997 | 40.000 € | 3.706,05 € | 3.699,68 € | 0,17 % |
| 2000 | 30.000 € | 1.708,50 € | 1.705,65 € | 0,17 % |
| 1985 | 55.000 € | 3.379,88 € | 3.373,78 € | 0,18 % |
| 1975 | 90.000 € | 4.665,53 € | 4.656,15 € | 0,20 % |
| 1970 | 45.000 € | 1.456,54 € | 1.454,95 € | 0,11 % |

## Finanzfluss

| Rechner | Fälle | Ergebnis | Erklärung der Unterschiede |
| --- | --- | --- | --- |
| Entnahmeplan | 7 | auf den Cent bzw. den gezeigten Euro gleich | – |
| Brutto-Netto 2026 | 4 (2.500 bis 9.000 €) | höchstens 1,40 € im Monat | Finanzfluss rechnet Lohnsteuer mit gerundeter Vorsorgepauschale, wir den Jahrestarif |
| Altersvorsorgedepot | 4 | 1,1 bis 1,9 % (Grenze 3 %) | Finanzfluss rechnet den Steuervorteil ins AVD ein und zahlt mit 3 % aus; bei uns fließt er ins Depot und die Rendite bleibt. Verglichen wird deshalb das Endvermögen |
| Rentenrechner ohne Anpassung | 3 | gleich | – |
| Rentenrechner mit 2,6 % | 1 | Finanzfluss 1.469 €, wir 1.432 € ab Juli 2037 | Finanzfluss zählt zwölf Anpassungen auf den Rentenwert, der die von 2026 schon enthält; wir elf |
| Rentenlücke | 1 | gleiches Netto vor Krankenkasse | Finanzfluss zieht keine Kranken- und Pflegeversicherung ab (bei 1.050 € Rente rund 120 € im Monat) und kennt keine Inflation |

## Feste Testfälle

Von Hand nachgerechnet, in `tests/referenzfaelle.json`:

| Fall | Eingabe | Ergebnis |
| --- | --- | --- |
| Einkommensteuer 2026, ledig | 15.000 / 30.000 / 50.000 / 100.000 € zu versteuern | 435 / 4.217 / 10.548 / 30.864 € |
| Steuerpflichtiger Teil der Rente | Beginn 2026 / 2058 | 84 % / 100 % |
| Grundzulage im AVD | 100 / 120 / 1.000 / 1.800 € Eigenbeitrag im Jahr | 0 / 60 / 340 / 540 € |
| Rente mit 63, Jahrgang 1992 | 35 Versicherungsjahre | 14,4 % Abschlag |
| Rente mit 65, Jahrgang 1992 | 45 Versicherungsjahre | ohne Abschlag |
| Rente mit 62, Schwerbehinderung | 35 Versicherungsjahre | 10,8 % Abschlag |
| Rente mit 70, Jahrgang 1992 | regulär 67 | 18 % Zuschlag |
| Kaufkraft | 2.000 € heute, 2 % Inflation, 32 Jahre | 3.769 € |

## Nicht verglichen

- **Riester oder AVD, Rechner für Direktversicherungen:** Die betriebliche Altersvorsorge und der Riester-Übertrag sind gegen die zweite Rechnung und von Hand geprüft, ein externer Rechner wurde nicht befragt.
