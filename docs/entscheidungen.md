# Entscheidungen

Was Bauplan und Konzept nicht regeln, ist hier festgehalten.

## Rechnung

- **Rentenbrief:** Er unterstellt gleiche Punkte bis zum regulären Rentenalter. Die angenommene Entwicklung des eigenen Gehalts verschiebt die Punkte deshalb nicht; Ereignisse, Teilzeit und Simulationen tun es.
- **Netto je Posten:** Monatsbetrag = Jahresbetrag ÷ Monate mit Zahlung. „Alles läuft“ ist das erste volle Kalenderjahr nach dem letzten Beginn und nach dem Arbeitsende.
- **Aufbrauchen:** Die Rate steigt jedes Jahr mit der Inflation und ist so berechnet, dass die Jahresschritte genau bis zum gewählten Alter reichen (Verkauf zur Mitte der Zahlungsmonate). Die Monatsformel aus den Referenzfällen (wie Finanzfluss) gilt für die reine Zinsrechnung.
- **AVD-Auszahlplan:** Guthaben geteilt durch die restlichen Monate, wie im Original. Die Raten steigen dadurch mit der Rendite.
- **Kinderzulage:** je Kind 100 % der Beiträge bis höchstens 300 € (§ 85 Abs. 1 EStG, BGBl. 2026 I Nr. 156). Das Original deckelt die Summe aller Kinder auf den Beitrag; wir folgen dem Gesetzestext. Alle Kinder werden so lange gezählt wie das jüngste.
- **Einmalbeträge:** Steuer als Differenz im selben Jahr. Mit Depot wird der Betrag nach Abzügen dort weitergerechnet.
- **Ausschüttende Fonds:** angenommene Ausschüttung 2 % im Jahr.
- **Barreserve:** Bargeld ohne Zins, wird in Jahren mit Verlust zuerst verbraucht.
- **Riester:** Steht kein AVD daneben, legt der Übertrag eines mit Startwerten an. Wechselkosten und Zulage trägt der Nutzer ein.
- **Verheiratet:** Steuer im Alter wie alleinstehend (eher vorsichtig). Die Steuerklasse wirkt nur auf das heutige Netto.

## Gesetzeswerte

- **Quellen:** nur amtliche Seiten. Die SV-Rechengrößen 2027 stehen mit dem Zitat aus der Bundesratsdrucksache 576/26 als „beschlossen“ drin.
- **Rentenwert ab 2027:** noch offen, deshalb Annahme (2,8 % bis 2040, danach 2,6 %).
- **Rentenreform-Entwurf:** **nicht** eingebaut. Für die Zahlen des Referentenentwurfs (etwa der höhere Abschlag) gab es keine amtliche Fundstelle. Siehe `offene-punkte.md`.
- **Steuerentwurf 2027:** zuschaltbar (BT-Drs. 21/8235).

## Oberfläche und Technik

- **Ein Pull Request für die Pakete 6 bis 10**, mit je einem Commit: Die Seiten hängen voneinander ab.
- **Vorschläge und Beste Aufteilung** rechnen im Web Worker.
- **Plus** ist in Web und Docker frei zuschaltbar. Auf Android bleibt es aus, bis es eine Play-Abrechnung gibt.
- **Impressum-Links** zeigt die App erst, wenn beim Bauen `VITE_WEBSITE` gesetzt ist. Die Anschrift steht nicht im öffentlichen Repo.
- **Website-Repo** ist privat, bis die Texte freigegeben sind.
- **Android-Paketname:** `dev.broesamle.rentspannt`.
- **Steuer, die die Auszahlung übersteigt** (große ausschüttende Depots), wird aus dem Depot bezahlt.

## Vereinfachungen

- **Krankenkassenbeitrag auf eine Kapitalauszahlung** (10 Jahre je 1/120) wird in einer Summe vom Einmalbetrag abgezogen.
- **Günstigerprüfung und Kinder:** Bei der Steuer im Arbeitsleben (für den AVD-Vorteil) bleiben Kinderfreibetrag und Kindergeld außen vor.
