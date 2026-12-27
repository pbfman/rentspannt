# Vergleich mit anderen Rechnern

Stand 27. Dezember 2026. Die Werte sind als feste Tests gespeichert (`tests/vergleich-finanzfluss.test.ts`, `tests/finanzfluss.json`, `tests/gegenprobe.test.ts`).

## Vorsorgeplan 1.6.0 (Original)

Gesamtrechnung ohne betriebliche Altersvorsorge, höchstes Netto bei „Depot mit 95 aufgebraucht“. Grenze 1 %.

| Jahrgang | Brutto im Jahr | Original | Rentspannt | Abweichung |
| --- | --- | --- | --- | --- |
| 1997 | 40.000 € | 3.706,05 € | 3.699,15 € | 0,19 % |
| 2000 | 30.000 € | 1.708,50 € | 1.705,25 € | 0,19 % |
| 1985 | 55.000 € | 3.379,88 € | 3.373,23 € | 0,20 % |
| 1975 | 90.000 € | 4.665,53 € | 4.655,20 € | 0,22 % |
| 1970 | 45.000 € | 1.456,54 € | 1.454,51 € | 0,14 % |

## Finanzfluss

| Rechner | Fälle | Ergebnis | Erklärung der Unterschiede |
| --- | --- | --- | --- |
| Entnahmeplan | 7 | auf den Cent bzw. den gezeigten Euro gleich | – |
| Brutto-Netto 2026 | 4 (2.500 bis 9.000 €) | höchstens 1,40 € im Monat | Finanzfluss rechnet Lohnsteuer mit gerundeter Vorsorgepauschale, wir den Jahrestarif |
| Altersvorsorgedepot | 4 | 1,1 bis 1,9 % (Grenze 3 %) | Finanzfluss rechnet den Steuervorteil ins AVD ein und zahlt mit 3 % aus; bei uns fließt er ins Depot und die Rendite bleibt. Verglichen wird deshalb das Endvermögen |
| Rentenrechner ohne Anpassung | 3 | gleich | – |
| Rentenrechner mit 2,6 % | 1 | Finanzfluss 1.469 €, wir 1.432 € ab Juli 2037 | Finanzfluss zählt zwölf Anpassungen auf den Rentenwert, der die von 2026 schon enthält; wir elf |
| Rentenlücke | 1 | gleiches Netto vor Krankenkasse | Finanzfluss zieht keine Kranken- und Pflegeversicherung ab (bei 1.050 € Rente rund 120 € im Monat) und kennt keine Inflation |

## Nicht verglichen

- **BMF-Steuerrechner:** Der Einkommensteuertarif ist über die Referenzfälle und den Gesetzestext geprüft; die Schnittstelle des Ministeriums wurde nicht angebunden.
- **Riester oder AVD, Rechner für Direktversicherungen:** Die betriebliche Altersvorsorge ist gegen den nachgerechneten Referenzfall geprüft, ein externer Rechner wurde nicht befragt.
