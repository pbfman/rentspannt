# Werte und Tests

Die Sozialwerte für 2027 stehen fest, der Steuertarif für 2027 noch nicht. Stand ist der 25. Dezember 2026.

## Gesetzliche Werte

| Wert | 2026 | 2027 | Status 2027 |
| --- | --- | --- | --- |
| Beitragsgrenze Rente, pro Jahr | 101.400 € | 106.200 € | [beschlossen](https://www.steuertipps.de/finanzamt-formalitaeten/sozialversicherung-neue-bemessungsgrenzen-fuer-2027) |
| Beitragsgrenze Krankenkasse, pro Jahr | 69.750 € | 76.500 € | beschlossen |
| Durchschnittsgehalt (vorläufig) | 51.944 € | 53.452 € | beschlossen |
| Bezugsgröße, pro Jahr | 47.460 € | 49.560 € | beschlossen |
| Rentenwert ab Juli | 42,52 € | offen | kommt im Frühjahr |
| Beitragssatz Rente | 18,6 % | 18,6 % | [unverändert](https://bvn.de/Mitgliederservice/Aktuell/2026/20261125_Rentenversicherungsbeitrag.php) |
| Krankenkasse, Zusatzbeitrag im Schnitt | 2,9 % | 2,9 % | [festgelegt](https://www.zusatzbeitrag.net/) |
| Pflegeversicherung, mit einem Kind | 3,6 % | 3,6 % | geltendes Recht |
| Freibetrag Betriebsrente, Krankenkasse, im Monat | 197,75 € | 206,50 € | [beschlossen](https://www.transparent-beraten.de/betriebliche-altersvorsorge/auszahlung/) |
| Betriebsrente ohne Sozialabgaben, pro Jahr | 4.056 € | 4.248 € | [beschlossen](https://www.transparent-beraten.de/betriebliche-altersvorsorge/kuendigen/) |
| Betriebsrente steuerfrei, pro Jahr | 8.112 € | 8.496 € | beschlossen |
| Grundfreibetrag | 12.348 € | 12.348 € | [Entwurf: 12.564 €](https://www.finanz.de/news/neue-steuerregeln-2027-aenderungen-11003/) |
| Zu versteuernder Anteil neuer Renten | 84 % | 84,5 % | geltendes Recht |

## Womit wir vergleichen

Jeder Baustein bekommt Testfälle mit denselben Eingaben wie in einem anderen Rechner. Die Werte werden von Hand übertragen und als feste Tests gespeichert.

| Rechner | Prüft bei uns | Zu beachten |
| --- | --- | --- |
| [Finanzministerium](https://www.bmf-steuerrechner.de) | Lohn- und Einkommensteuer | muss auf den Euro stimmen |
| [Finanzfluss Brutto-Netto](https://www.finanzfluss.de/rechner/brutto-netto-rechner/) | heutiges Netto | Stand 2026 |
| [Finanzfluss Rentenrechner](https://www.finanzfluss.de/rechner/rentenrechner/) | gesetzliche Rente | kennt Inflation, Rentenanpassung und Abzüge |
| [Finanzfluss Rentenlücke](https://www.finanzfluss.de/rechner/rentenluecke-berechnen/) | Lücke und nötige Sparrate | Steuer als Schätzwert, Inflation nicht erwähnt |
| [Finanzfluss AVD](https://www.finanzfluss.de/rechner/altersvorsorgedepot/) | Zulagen, Steuer, Vergleich mit Depot | Inflation nicht erwähnt |
| [Finanzfluss Riester oder AVD](https://www.finanzfluss.de/rechner/riester-oder-altersvorsorgedepot/) | Übertrag | kennt Wechselkosten |
| [Finanzfluss Entnahmeplan](https://www.finanzfluss.de/rechner/entnahmeplan/) | Dauer, Betrag, Kapitalerhalt | keine Angaben zu Steuer und Inflation |
| [Vorsorgeplan](https://inazr.github.io/vorsorgeplan/) | Gesamtrechnung ohne Betriebsrente | Entwurf der Steuerreform abschalten |
| [Rechner für Direktversicherungen](https://rechner-hub.de/betriebsrente-auszahlung-rechner/direktversicherung-auszahlung/) | Betriebsrente | Finanzfluss hat dafür keinen Rechner; zusätzlich von Hand nachrechnen |

## Was als bestanden gilt

- **Steuer und Sozialabgaben:** auf den Euro genau
- **Zinsrechnung und Entnahme:** auf den Cent, bis auf Rundung
- **Gesetzliche Rente:** höchstens 1 % Abweichung
- **AVD, Riester, Gesamtergebnis:** höchstens 3 % Abweichung, jede größere wird erklärt

## Erster Vergleich

Zwei Beispiele von der Finanzfluss-Seite zum Entnahmeplan habe ich mit der geplanten Formel nachgerechnet: 100.000 €, 5 % Rendite, monatliche Entnahme.

| Fall | Finanzfluss | Unsere Formel |
| --- | --- | --- |
| Kapital erhalten | 407,41 € | 407,41 € |
| In 20 Jahren aufbrauchen | 653,83 € | 653,84 € |

Die übrigen Vergleiche mit anderen Rechnern gehören zu Paket 13 im Bauplan.

## Feste Testfälle

Diese Fälle sind nachgerechnet und gelten ab dem ersten Tag. Sie liegen auch als `tests/referenzfaelle.json` im Übergabepaket.

| Fall | Eingabe | Ergebnis |
| --- | --- | --- |
| Einkommensteuer 2026, ledig | 15.000 / 30.000 / 50.000 / 100.000 € zu versteuern | 435 / 4.217 / 10.548 / 30.864 € |
| Steuerpflichtiger Teil der Rente | Beginn 2026 / 2058 | 84 % / 100 % |
| Grundzulage im AVD | 100 / 120 / 1.000 / 1.800 € Eigenbeitrag im Jahr | 0 / 60 / 340 / 540 € |
| Rente mit 63, Jahrgang 1992 | 35 Versicherungsjahre | 14,4 % Abschlag |
| Rente mit 63, Jahrgang 1992 | 34 Versicherungsjahre | nicht möglich, Rechnung ab 67 |
| Rente mit 65, Jahrgang 1992 | 45 Versicherungsjahre | ohne Abschlag |
| Rente mit 62, Schwerbehinderung | 35 Versicherungsjahre | 10,8 % Abschlag |
| Rente mit 70, Jahrgang 1992 | regulär 67 | 18 % Zuschlag |
| Betriebliche Altersvorsorge netto, 2027 | 270 € brutto, 206,50 € frei, 17,5 % und 3,6 % Kasse, 20 % Steuer | 199,33 € |
| Kaufkraft | 2.000 € heute, 2 % Inflation, 32 Jahre | 3.769 € |
| Bisherige Rendite | 300 € im Monat, 7 Jahre, Stand 33.000 € | 7,75 % im Jahr |
| Schlechter Start | 400.000 €, 18.000 € je Jahresanfang, 3-mal −20 %, dann 27-mal +7 % | leer im 18. Jahr |
| Guter Start | dieselben Jahre in umgekehrter Reihenfolge | 502.970 € übrig |
| Gegenprobe zum Original | Fall 1 in `beispiele/jahresschleife.mjs` | 3.706,05 € netto, höchstens 1 % Abweichung |
