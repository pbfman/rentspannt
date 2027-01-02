// Erklärungen zu jedem Fachbegriff: Überschrift, einfache und genaue Fassung
export const INFO: Record<string, [titel: string, einfach: string, experte: string]> = {
  herkunft: [
    'Woher das Geld kommt',
    'Das bleibt dir aus jeder Vorsorge im Monat übrig, wenn alle Abzüge weg sind.',
    'Netto nach Einkommensteuer, Kranken- und Pflegeversicherung der Rentner sowie Abgeltungssteuer auf Depotgewinne. Die Einkommensteuer ist anteilig auf die steuerpflichtigen Posten verteilt.',
  ],
  boerse: [
    'Schlecht, erwartet, gut',
    'Die App spielt viele Börsenverläufe durch. Von je 100 sind 10 schlechter als „schlecht“ und 10 besser als „gut“. Die anderen 80 liegen dazwischen.',
    'Monte-Carlo-Rechnung mit 500 zufälligen Verläufen und 16 % Schwankung im Jahr. „Schlecht“ ist das 10. Perzentil, „gut“ das 90. „Erwartet“ rechnet mit gleichmäßiger Rendite. Die gesetzliche Rente schwankt in dieser Rechnung nicht.',
  ],
  einkommen: [
    'Dein Einkommen im Alter',
    'So viel Geld hast du in jedem Alter im Monat, und woher es kommt.',
    'Netto je Lebensjahr. Beginnt eine Vorsorge später oder endet ein Auszahlplan, siehst du eine Stufe. Das Band zeigt das 10. bis 90. Perzentil. Das Depot folgt dem gewählten Entnahme-Szenario.',
  ],
  kapital: [
    'So wächst dein Kapital',
    'So viel hast du in jedem Alter ungefähr angespart.',
    'Betriebliche Altersvorsorge, AVD und Depot nach Kosten. Das Band zeigt das 10. bis 90. Perzentil der 500 Verläufe. Die gesetzliche Rente hat kein Kapital und fehlt deshalb.',
  ],
  entnahme: [
    'Entnahme',
    'So schnell wird dein Depot in der Rente kleiner.',
    'Verkauft wird rechnerisch zur Mitte des Jahres, der Rest wird weiter verzinst. Die Trefferquote zählt, in wie vielen von 500 Verläufen die geplante Rate bis zum gewählten Alter voll gezahlt werden kann.',
  ],
  rente: [
    'Rente laut Rentenbrief',
    'In deinem jährlichen Rentenbrief stehen drei Beträge. Nimm den letzten: die Rente, wenn du bis zum Rentenalter so weiter einzahlst wie bisher.',
    'Das ist die hochgerechnete künftige Regelaltersrente ohne Rentenanpassungen, vor Steuer, Kranken- und Pflegeversicherung. Nicht gemeint sind die Rente wegen voller Erwerbsminderung und die bisher erreichte Anwartschaft.',
  ],
  briefdatum: [
    'Datum des Rentenbriefs',
    'Das Datum steht oben auf dem Brief. Im Juli steigen die Renten, deshalb ist ein Brief aus dem Juni anders zu lesen als einer aus dem August.',
    'Der Betrag im Brief ist mit dem Rentenwert seines Tages gerechnet. Der gilt immer vom 1. Juli bis zum 30. Juni. Daraus rechnet die App deine Entgeltpunkte zurück. Ein falsches Halbjahr macht rund 3 bis 4 % aus.',
  ],
  rentenbeginn: [
    'Wann du in Rente gehen kannst',
    'Früher in Rente heißt weniger Geld, und zwar für immer. Später heißt mehr.',
    'Regelaltersgrenze 67 ab Jahrgang 1964. Nach 35 Versicherungsjahren ab 63 mit 0,3 % Abschlag je Monat, höchstens 14,4 %. Nach 45 Jahren ab 65 ohne Abschlag. Mit Schwerbehinderung ab 65 ohne, ab 62 mit höchstens 10,8 % Abschlag. Jeder Monat später bringt 0,5 %. Dazu kommen weniger oder mehr Rentenpunkte.',
  ],
  kvAlter: [
    'Krankenkasse im Alter',
    'Wer lange gesetzlich versichert war, ist es auch als Rentner und zahlt nur auf Rente und betriebliche Altersvorsorge Beiträge. So rechnet die App. Warst du lange privat versichert, frag deine Krankenkasse, was für dich gilt.',
    '„Gesetzlich“ meint die Krankenversicherung der Rentner. Sie verlangt, dass du in der zweiten Hälfte deines Arbeitslebens zu 90 % gesetzlich versichert warst (§ 5 Abs. 1 Nr. 11 SGB V). Freiwillig Versicherte zahlen auch auf Depot, AVD und andere Einkünfte, das rechnet die App nicht.',
  ],
  eltern: [
    'Erwachsene Kinder',
    'Eltern zahlen etwas weniger für die Pflegeversicherung, ein Leben lang. Das gilt auch, wenn die Kinder längst ausgezogen sind.',
    'Der Zuschlag für Kinderlose von 0,6 Prozentpunkten gilt nicht für Eltern (§ 55 Abs. 3 Satz 3 SGB XI). Der Abschlag ab dem zweiten Kind endet dagegen mit dem 25. Geburtstag des Kindes.',
  ],
  vj: [
    'Versicherungsjahre',
    'Alle Jahre, die bei der Rentenversicherung zählen. Sie stehen in deinem Versicherungsverlauf.',
    'Für 35 Jahre zählen fast alle Zeiten, auch Schule ab 17, Studium und Arbeitslosigkeit. Für 45 Jahre zählen vor allem Beitragszeiten aus Arbeit, Kindererziehung bis zum 10. Geburtstag und Pflege. Die App fragt nur die Summe ab.',
  ],
  anp: [
    'Rente steigt',
    'Die gesetzliche Rente wird fast jedes Jahr erhöht. So viel nimmst du dafür an.',
    'Annahme zur jährlichen Rentenanpassung. Gleich der Inflation heißt: Die Rente behält ihre Kaufkraft. Sie folgt den Löhnen, gedämpft durch den Nachhaltigkeitsfaktor.',
  ],
  pauseAnteil: [
    'Was in der Zeit zählt',
    'Mit Arbeitslosengeld zählen 80 %, mit Grundsicherung 0 %. Bei halber Stelle sind es 50 %.',
    'Anteil deiner normalen Rentenpunkte in dieser Zeit. Bei Arbeitslosengeld werden Beiträge auf 80 % des letzten Bruttogehalts gezahlt. Bei Grundsicherung fließen keine Beiträge. In den ersten drei Jahren mit Kind kommt etwa ein Punkt im Jahr dazu.',
  ],
  eigen: [
    'Dein Anteil',
    'So viel geht jeden Monat von deinem Bruttogehalt in den Vertrag. Ohne den Zuschuss vom Arbeitgeber. Steht im Vertrag nur ein Gesamtbeitrag, zieh den Zuschuss davon ab.',
    'Entgeltumwandlung. Wir brauchen deinen Anteil getrennt, weil nur er dein Brutto senkt: Du sparst heute Steuer und Sozialabgaben, bekommst später aber etwas weniger gesetzliche Rente. Beides rechnen wir ein.',
  ],
  ag: [
    'Zuschuss vom Arbeitgeber',
    'Das zahlt dein Arbeitgeber zusätzlich ein. Es kommt zu deinem Anteil dazu.',
    'Bei Entgeltumwandlung sind mindestens 15 % deines Anteils Pflicht, soweit der Arbeitgeber Sozialabgaben spart (§ 1a Abs. 1a BetrAVG). Beispiel: 160 € von dir plus 40 € vom Arbeitgeber ergeben 200 € im Vertrag.',
  ],
  beitragA: [
    'Eigener Beitrag',
    'Das zahlst du selbst ein. Die Zulage vom Staat rechnet die App dazu.',
    'Gefördert werden bis zu 1.800 € im Jahr, also 150 € im Monat. Möglich sind höchstens 6.840 € im Jahr. Zulagen und der Steuervorteil werden automatisch berechnet.',
  ],
  dyn: [
    'Beitrag steigt',
    'Um so viel erhöhst du deinen Beitrag jedes Jahr.',
    'Dynamik in Prozent. Liegt sie unter der Inflation, sinkt der Beitrag in heutiger Kaufkraft.',
  ],
  ab: [
    'Auszahlung ab',
    'Ab diesem Alter bekommst du daraus Geld.',
    'Der Beginn ist für jede Vorsorge einzeln wählbar.',
  ],
  abDep: [
    'Entnahme ab',
    'Ab diesem Alter nimmst du Geld aus dem Depot. Das kannst du frei wählen.',
    'Unabhängig von der gesetzlichen Rente. Ein früherer Beginn überbrückt die Zeit bis zur Rente, ein späterer lässt das Geld länger wachsen. Ein Entnahme-Szenario kann einen eigenen Beginn haben.',
  ],
  abBav: [
    'Auszahlung ab',
    'Der Beginn steht in deinem Vertrag. Oft lässt er sich zwischen 62 und 67 verschieben.',
    'Für Zusagen ab 2012 frühestens mit 62, davor mit 60. Der Rentenfaktor gilt für 67. Für ein anderes Alter passen wir ihn um etwa 3 % je Jahr an, genau steht das im Vertrag.',
  ],
  abAvd: [
    'Auszahlung ab',
    'Frühestens mit 65, spätestens mit 70. Bekommst du vorher gesetzliche Rente, geht es auch früher.',
    'Auszahlplan mindestens bis 85 oder lebenslange Rente. Zu Beginn sind bis zu 30 % auf einmal möglich.',
  ],
  avdbis: [
    'Auszahlplan',
    'Bis zu diesem Alter wird dein Guthaben in Raten ausgezahlt, danach ist es leer.',
    'Gesetzlich mindestens bis zum 85. Geburtstag. Je länger der Plan, desto kleiner die Rate.',
  ],
  pause: [
    'Pause',
    'In dieser Zeit zahlst du nichts oder weniger ein. Danach geht es normal weiter.',
    'Zum Beispiel für Elternzeit, Sabbatical oder Arbeitslosigkeit. 0 Jahre heißt: keine Pause. Bei der betrieblichen Altersvorsorge kann der Vertrag beitragsfrei gestellt werden.',
  ],
  fonds: [
    'Fondsanteil',
    'Dieser Teil deines Vertrags schwankt mit der Börse.',
    'Anteil des Guthabens in Aktienfonds. Der Rest liegt meist im Sicherungsvermögen des Versicherers und bringt weniger, schwankt aber kaum.',
  ],
  rendite: [
    'Rendite',
    'So viel wächst dein Geld im Schnitt pro Jahr.',
    'Nominale Rendite vor Kosten und Inflation. Üblich sind Annahmen von 4 % vorsichtig, 6 % mittel und 8 % optimistisch für einen weltweiten Aktien-ETF.',
  ],
  rR: [
    'Rendite vom Rest',
    'So viel bringt der Teil, der nicht in Fonds steckt.',
    'Laufende Verzinsung des Sicherungsvermögens. Sie steht in der Standmitteilung und liegt je nach Versicherer meist zwischen 2 und 3 %.',
  ],
  kosten: [
    'Kosten',
    'Das geht jedes Jahr für Verwaltung und Fonds ab.',
    'Effektivkosten laut Produktinformationsblatt. Sie werden von der Rendite abgezogen. Beim AVD darf das Standarddepot höchstens 1 % kosten.',
  ],
  ter: [
    'Kosten im Depot',
    'Jeder ETF nennt seine Kosten im Jahr, die TER. Bei mehreren ETFs hilft dir der Rechner darunter.',
    'Total Expense Ratio, wird laufend aus dem Fondsvermögen entnommen. Bei mehreren Sparplänen zählt der mit der Sparrate gewichtete Durchschnitt. Kaufgebühren und Depotgebühren kommen extra dazu.',
  ],
  faktor: [
    'Rentenfaktor',
    'So viel Monatsrente bekommst du je 10.000 € Guthaben. Steht im Vertrag nur ein garantierter Faktor, hol dir den aktuellen mit „Mit deinem Jahresbrief abgleichen“.',
    'Aktueller Rentenfaktor aus dem Vertrag oder der Standmitteilung. Bei 27 € und 92.000 € Guthaben sind es 248 € im Monat vor Abzügen.',
  ],
  faktorG: [
    'Garantierter Rentenfaktor',
    'Diesen Rentenfaktor bekommst du mindestens. Er steht im Versicherungsschein.',
    'Liegt meist unter dem aktuellen Rentenfaktor. Wir rechnen damit den garantierten Betrag aus.',
  ],
  gesamtrendite: [
    'Rendite im ganzen Vertrag',
    'So viel wächst dein Vertrag im Jahr, bevor Kosten abgehen. In der Modellrechnung im Jahresbrief stehen Beispiele von 0 bis 6 %.',
    'Eine angenommene Wertentwicklung für Fonds und Sicherungsvermögen zusammen. Passt zu Verträgen, bei denen der Versicherer den Fondsanteil laufend anpasst (dynamische Wertsicherung).',
  ],
  fondsvariabel: [
    'Fondsanteil',
    'Manche Verträge schichten ständig zwischen Fonds und Sicherungsvermögen um. Dann zählt eine Rendite für den ganzen Vertrag.',
    'Bei dynamischen Wertsicherungskonzepten ändert sich der Fondsanteil börsentäglich. Der heutige Anteil bestimmt hier nur, wie stark die Beispielverläufe schwanken.',
  ],
  mindestrente: [
    'Garantierte Mindestrente',
    'Diese Monatsrente bekommst du mindestens. Sie steht im Versicherungsschein oder Jahresbrief, zusammen mit dem Garantiekapital.',
    'Sie kann höher sein als Garantiekapital × garantierter Rentenfaktor. Die App rechnet mit dem höheren Wert und passt ihn an, wenn du die Beiträge änderst.',
  ],
  garantie: [
    'Garantierte Beiträge',
    'So viel deiner Einzahlungen ist zum Rentenbeginn sicher.',
    'Beitragsgarantie in Prozent der eingezahlten Beiträge, ohne Ausgleich der Inflation. Neuere Verträge garantieren oft nur 60 bis 90 %. Beim AVD sind 0, 80 oder 100 % möglich.',
  ],
  einstand: [
    'Selbst eingezahlt',
    'Die Summe deiner Einzahlungen. Nur der Gewinn darüber wird später besteuert.',
    'Einstandswert. Deine Bank zeigt ihn meist als Kaufwert. Bei Aktienfonds sind 30 % der Gewinne steuerfrei, auf den Rest fallen 25 % Abgeltungssteuer und Solidaritätszuschlag an.',
  ],
  fsa: [
    'Freistellungsauftrag',
    'Bis zu 1.000 € Gewinn im Jahr sind steuerfrei, wenn du den Auftrag bei der Bank erteilst.',
    'Sparer-Pauschbetrag nach § 20 Abs. 9 EStG, 1.000 € je Person, für Ehepaare zusammen 2.000 €. Er gilt beim Sparen (Vorabpauschale) und beim Verkaufen.',
  ],
  sparbis: [
    'Einzahlen bis',
    'Bis zu diesem Alter sparst du. Danach kommt nichts mehr dazu.',
    'Ohne eigene Angabe endet das Sparen, wenn du aufhörst zu arbeiten.',
  ],
  extra: [
    'Einmalig dazu',
    'Diesen Betrag legst du heute zusätzlich an, etwa aus einem Bonus oder einer Erbschaft.',
    'Wird sofort zum Depotwert gerechnet und zählt als eigene Einzahlung.',
  ],
  teil: [
    'Auf einmal',
    'So viel lässt du dir am Anfang direkt auszahlen. Höchstens 30 %.',
    'Voll steuerpflichtig im Jahr der Auszahlung. Hast du ein Depot, rechnen wir den Rest nach Steuer dort weiter, sonst zeigen wir ihn als einmaligen Betrag.',
  ],
  ende: [
    'Arbeiten bis',
    'Danach fließen keine Beiträge mehr in deine Vorsorge.',
    'Ohne eigene Angabe ist es der Beginn der gesetzlichen Rente. Hörst du früher auf, fehlen Rentenpunkte und Beiträge.',
  ],
  inf: [
    'Inflation',
    'Um so viel wird alles jedes Jahr teurer.',
    'Angenommene Teuerung. 2 % ist das Ziel der Europäischen Zentralbank. Sie wirkt auf die Umrechnung in heutige Kaufkraft.',
  ],
  wunsch: [
    'Dein Wunschbetrag',
    'Überlege, was du heute im Monat zum Leben brauchst. Die Inflation bis zur Rente rechnet die App selbst dazu.',
    'Netto und in heutiger Kaufkraft, also zu heutigen Preisen. Als Startwert dienen oft 80 bis 90 % des letzten Nettogehalts.',
  ],
  pkv: [
    'Private Krankenversicherung',
    'So viel zahlst du im Alter voraussichtlich im Monat, nach heutigen Preisen.',
    'Beitrag im Ruhestand nach Entlastung durch Altersrückstellungen. Den Zuschuss der Rentenversicherung ziehen wir ab.',
  ],
  einmal: [
    'Einmal zu Beginn',
    'Das nimmst du am ersten Tag auf einmal heraus.',
    'Einmalentnahme aus dem Depot. Die Rate wird danach aus dem Rest berechnet. Die Steuer auf den enthaltenen Gewinn zieht die App ab.',
  ],
  prozent: [
    'Fester Prozentsatz',
    'Du nimmst jedes Jahr denselben Anteil vom Rest.',
    'Die Rate schwankt mit der Börse, das Depot wird aber nie ganz leer. Bekannt ist die 4-%-Regel, die allerdings mit fester, inflationsangepasster Rate rechnet.',
  ],
  crash: [
    'Börse im Szenario',
    'Teste, was passiert, wenn die Kurse in der Rente einbrechen oder lange kaum steigen.',
    'Crash: einmaliger Verlust im gewählten Jahr, danach wieder die Durchschnittsrendite ohne Aufholeffekt. Früh in der Rente trifft er am härtesten (Renditereihenfolge-Risiko).',
  ],
  gleich: [
    'Gleichmäßig verteilt',
    'So viel wäre es, wenn du jeden Monat gleich viel bekämst. Das Altersvorsorgedepot zahlt anfangs wenig und jedes Jahr mehr. Im ersten Jahr sieht es deshalb schlechter aus, als es ist.',
    'Gleich bleibender Monatsbetrag mit demselben Barwert, abgezinst mit der Rendite des Depots. Das Depot wird dabei aufgebraucht, ohne Crash. Beim Auszahlplan schreibt das Gesetz vor, dass die Rate spätestens alle drei Jahre neu berechnet wird: mindestens 80 % des restlichen Guthabens, geteilt durch die restlichen Monate (§ 1 Abs. 1 Satz 1 Nr. 4 Buchst. b AltZertG). Die App rechnet jedes Jahr mit dem ganzen Guthaben.',
  ],
  best: [
    'Beste Aufteilung',
    'Die App probiert viele Aufteilungen durch und zeigt die, bei der im Alter am meisten übrig bleibt.',
    'Rastersuche bei gleichem Nettoaufwand. Verglichen wird der gleich bleibende Monatsbetrag mit demselben Barwert bis zum Ende der Entnahme, denn der Auszahlplan des AVD beginnt niedrig und steigt. Dein Anteil an der betrieblichen Altersvorsorge zählt nach gesparter Steuer und Sozialabgaben, die geringere gesetzliche Rente ist abgezogen. Vereinfachte Rechnung.',
  ],
  sim: [
    'Gestrichelt',
    'Alles Gestrichelte weicht von deinen echten Daten ab.',
    'Eine Simulation speichert nur die Abweichungen. Änderst du später etwas unter „Aktuell“, rechnet sie mit den neuen Werten weiter.',
  ],
  standB: [
    'Vertragsguthaben',
    'So viel ist dein Vertrag heute wert. Je nach Versicherer heißt der Betrag Vertragsguthaben, Policenwert, Gesamtguthaben oder Deckungskapital.',
    'Nicht gemeint sind die Summe deiner Beiträge, die hochgerechnete Rente und die Todesfallleistung. Steht nur ein Rückkaufswert im Brief, nimm diesen. Er kann etwas niedriger sein, weil beim Kündigen Kosten abgehen.',
  ],
  standD: [
    'Depotwert',
    'Der Wert aller ETFs und Fonds, die du fürs Alter behalten willst.',
    'Aktueller Kurswert ohne Verrechnungskonto. Geld, das du vorher ausgeben möchtest, gehört nicht dazu.',
  ],
  standA: [
    'Guthaben',
    'So viel liegt heute in deinem Vertrag, mit allen Zulagen.',
    'Aktueller Vertragswert laut Anbieter. Bereits beantragte, aber noch nicht gutgeschriebene Zulagen zählen nicht mit.',
  ],
  standR: [
    'Riester-Guthaben',
    'So viel liegt in deinem Vertrag. Nimm die Zahl aus der letzten Jahresmitteilung, mit ihrem Datum.',
    'Gemeint ist das gebildete Kapital (§ 1 Abs. 5 AltZertG). Nicht die Summe deiner Beiträge und nicht der Betrag bei Kündigung. In der Bescheinigung nach § 92 EStG steht es als „Stand des Altersvorsorgevermögens“.',
  ],
  schwankung: [
    'Schwankung',
    'So stark geht dein Depot von Jahr zu Jahr auf und ab.',
    'Standardabweichung der Jahresrendite in den Börsenverläufen. 16 % passt zu einem weltweiten Aktien-ETF.',
  ],
  steuerklasse: [
    'Steuerklasse',
    'Steht auf deiner Gehaltsabrechnung.',
    'Wirkt nur auf dein heutiges Netto und darauf, was die betriebliche Altersvorsorge netto kostet.',
  ],
  lohnPlus: [
    'Löhne',
    'So stark steigen die Gehälter im Land.',
    'Bestimmt, wie Beitragsgrenzen, Durchschnittsentgelt und Bezugsgröße fortgeschrieben werden.',
  ],
  riesterZulage: [
    'Riester-Zulagen',
    'So viel legt der Staat jedes Jahr dazu. Steht in deiner Jahresmitteilung.',
    'Für Verträge vor 2027 gelten die bisherigen Zulagen weiter, solange du nicht in die neue Förderung wechselst.',
  ],
  steuervorteil: [
    'Steuervorteil',
    'Deine Beiträge senken die Steuer. Ist das mehr wert als die Zulagen, bekommst du den Rest mit der Steuererklärung zurück.',
    'Günstigerprüfung nach § 10a EStG. In Riester-Verträgen von vor 2027 zählen höchstens 2.100 € im Jahr samt Zulage. Hast du ein Altersvorsorgedepot, sind es für alle Verträge zusammen 1.800 € und dazu die Zulage. Kinderfreibeträge bleiben außen vor.',
  ],
  riesterGarantie: [
    'Summe der Beiträge',
    'Alles, was bisher in den Vertrag geflossen ist. Viele Anbieter zählen die Zulagen schon dazu.',
    'Beiträge und Zulagen sind im Riester-Vertrag zum Beginn der Auszahlung sicher, auch wenn das Guthaben darunter liegt. Bei einem Übertrag ins Altersvorsorgedepot fällt diese Zusage weg.',
  ],
  riesterZulagen: [
    'Summe der Zulagen',
    'Alle Zulagen, die bisher in den Vertrag geflossen sind. Nennt deine Mitteilung nur eine gemeinsame Summe, bleibt hier 0 €.',
    'Beide Summen stehen in der Bescheinigung nach § 92 EStG, die jeder Anbieter einmal im Jahr schickt.',
  ],
  riesterRente: [
    'Garantierte Rente',
    'So viel bekommst du mindestens im Monat, auch wenn du nichts mehr einzahlst. Steht in deiner Jahresmitteilung bei „Beitragsfreistellung“.',
    'Zahlst du weiter ein, wächst sie in unserer Rechnung im selben Verhältnis wie deine Beiträge. Fonds- und Banksparpläne nennen oft keine garantierte Rente, dann bleibt hier 0 €.',
  ],
  wechselkosten: [
    'Kosten beim Übertrag',
    'Höchstens 300 €: Der alte Anbieter darf bis zu 150 € verlangen, der neue auch. Oft ist es weniger.',
    '§ 1 Abs. 1 Satz 3 und 4 AltZertG. Seit 2027 ist der Wechsel beim alten Anbieter nach fünf Jahren kostenlos. Ob das auch für deinen älteren Vertrag gilt, sagt dir dein Anbieter. In vielen Jahresmitteilungen steht der Betrag unter „Anbieterwechsel“.',
  ],
  uebertrag: [
    'Riester-Vertrag übertragen',
    'Dein Guthaben zieht ins Altersvorsorgedepot um. Zulagen und Steuervorteile musst du nicht zurückzahlen. Beauftrage den neuen Anbieter damit und kündige nicht selbst.',
    'Der Übertrag ist steuerfrei und keine schädliche Verwendung (§ 3 Nr. 55c, § 93 Abs. 2 EStG). Die Frist beträgt drei Monate zum Ende eines Quartals. Auf das übertragene Geld gibt es keine neue Zulage, und die Garantie des alten Vertrags fällt weg. Zurück in die alte Förderung geht es nicht.',
  ],
  kez: [
    'Kindererziehungszeiten',
    'In den ersten drei Jahren mit Kind gibt es zusätzliche Rentenpunkte, etwa einen im Jahr. Eltern können die Zeit aufteilen: 3 heißt alles bei dir, 1,5 heißt die Hälfte, 0 heißt alles beim anderen Elternteil.',
    'Aufteilen geht mit einer gemeinsamen Erklärung bei der Rentenversicherung, auch für einen Teil der Zeit (§ 56 Abs. 2 SGB VI). Gerechnet wird die Zeit ab heute bis zum dritten Geburtstag des jüngsten Kindes, dein Anteil gleichmäßig verteilt. 0,0833 Entgeltpunkte je Monat bis zum dritten Geburtstag, auch neben der Arbeit, zusammen höchstens bis zur Beitragsgrenze (§§ 56, 70 SGB VI). Die Zeit bekommt immer nur ein Elternteil. Ihr könnt gemeinsam erklären, wer sie bekommt. Wir rechnen sie für das jüngste Kind ab heute. Frühere Zeiten stecken schon im Rentenbrief.',
  ],
  zusatz: [
    'Zusatzbeitrag',
    'Jede Krankenkasse nimmt etwas mehr oder weniger. Der Satz steht auf der Seite deiner Kasse.',
    'Kassenindividueller Zusatzbeitrag (§ 242 SGB V). Ohne eigene Angabe gilt der Durchschnitt, den das Gesundheitsministerium bekannt gibt. Er wirkt auf dein heutiges Netto und auf die Abzüge im Alter.',
  ],
  foerderBis: [
    'Förderung im AVD',
    'Teste, was passiert, wenn der Staat die Zulagen eines Tages streicht.',
    'Nach diesem Jahr rechnen wir ohne Zulagen und ohne Steuervorteil. Das ist nur ein Test, das Gesetz sieht kein Ende vor.',
  ],
  nettoHeute: [
    'Dein Netto heute',
    'Das bleibt vom Gehalt nach Steuern und Versicherungen übrig.',
    'Lohnsteuer nach Steuerklasse, Solidaritätszuschlag, Kirchensteuer und Sozialbeiträge, geprüft gegen den Rechner des Finanzministeriums. Entgeltumwandlung für die betriebliche Altersvorsorge ist abgezogen. Freibeträge auf der Lohnsteuerkarte kennt die App nicht.',
  ],
  wirkung: [
    'Was der Vertrag wirklich kostet',
    'Dein Anteil geht vom Brutto ab. Du sparst heute Steuern und Beiträge, bekommst später aber etwas weniger gesetzliche Rente.',
    'Entgeltumwandlung ist bis 4 % der Beitragsgrenze frei von Sozialabgaben und bis 8 % steuerfrei (§ 3 Nr. 63 EStG). Auf den umgewandelten Betrag fließen keine Rentenbeiträge, deshalb entstehen weniger Entgeltpunkte. Beides ist im Ergebnis schon enthalten.',
  ],
  lohnt: [
    'Vertrag oder Depot',
    'Derselbe Nettobetrag fließt einmal in den Vertrag und einmal in ein Depot. Verglichen wird, was im Alter nach allen Abzügen übrig bleibt.',
    'Mit Zulagen, Steuervorteil, Zuschuss, Kosten und Abzügen im Alter. Beide Wege nutzen deine eingetragenen Renditen. Weil Auszahlungen unterschiedlich verlaufen, zählt der gleich bleibende Monatsbetrag mit demselben Barwert bis zum Ende der Entnahme (mindestens bis 95), abgezinst mit der Rendite des Depots.',
  ],
  einnahme: [
    'Weitere Einnahmen',
    'Alles, was sonst noch jeden Monat kommt, etwa Miete.',
    'Betrag nach heutigen Preisen. Wähle, ob er versteuert werden muss. Krankenkassenbeiträge rechnet die App darauf nicht.',
  ],
  leitplanken: [
    'Leitplanken',
    'In schlechten Jahren nimmst du etwas weniger, in guten etwas mehr.',
    'Steigt die Entnahmequote über 120 % des Startwerts, sinkt die Rate um 10 %. Fällt sie unter 80 %, steigt sie um 10 %. Dazu gelten deine Unter- und Obergrenze.',
  ],
  barreserve: [
    'Barreserve',
    'So viele Jahresraten liegen als Geld bereit, damit du in schlechten Jahren nicht verkaufen musst.',
    'Die Reserve wird zu Beginn aus dem Depot genommen, bringt keinen Zins und wird in Jahren mit Verlust zuerst verbraucht. Was übrig bleibt, zahlt die letzten Raten.',
  ],
  riesterWarnung: [
    'Riester neben dem AVD',
    'Schließt du ab 2027 ein Altersvorsorgedepot ab, gilt die neue Förderung auch für deinen alten Riester-Vertrag. Das lässt sich nicht zurücknehmen.',
    'Gefördert sind dann alle Beiträge zusammen bis 1.800 € im Jahr. Die Zulage verteilt sich nach den Beiträgen auf die Verträge, die bisherige Riester-Zulage fällt weg (§ 52 Abs. 50a Satz 6, § 87 Abs. 1 EStG). So rechnet die App.',
  ],
};
