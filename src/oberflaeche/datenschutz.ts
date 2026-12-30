// Datenschutzerklärung der App, fest eingebaut und deshalb auch offline lesbar. Dieselben Absätze stehen auf der Webseite;
// deren Kontrollskript (pruefe.py) vergleicht beide. Verantwortlich ist, wer die App unter VITE_WEBSITE betreibt.
export interface Rechtstext {
  stand: string;
  teile: [titel: string, absaetze: string[]][];
}

export const DATENSCHUTZ: Rechtstext = {
  stand: '30. Dezember 2026',
  teile: [
    [
      'Auf einen Blick',
      [
        'Kein Konto, keine Anmeldung.',
        'Alle Eingaben bleiben auf deinem Gerät. Wir erhalten sie nicht.',
        'Keine Werbung, keine Analyse deines Verhaltens, keine Cookies.',
      ],
    ],
    [
      'Was auf deinem Gerät gespeichert wird',
      [
        'Deine Angaben (zum Beispiel Geburtsdatum, Kinder, Gehalt, Verträge und Guthaben) und deine Einstellungen liegen im Speicher deines Browsers (IndexedDB). Sicherst du deine Daten als Datei, merkt sich der Browser außerdem das Datum und eine kurze Prüfzahl (localStorage), damit die App dir ungesicherte Änderungen anzeigen kann. Auch deine Wahl der hellen oder dunklen Ansicht liegt dort. Die Dateien der App werden zusätzlich zwischengespeichert, damit sie ohne Internet läuft. All das ist für die von dir gewünschte Funktion unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Du kannst alles in der App unter „Mehr“ oder über die Einstellungen deines Browsers löschen.',
        'Die Angabe zur Kirchensteuer und zur Schwerbehinderung bleibt wie alle anderen Angaben ausschließlich auf deinem Gerät.',
        'In der Webversion sind die Daten nicht zusätzlich verschlüsselt. Sie sind durch die Anmeldung an deinem Gerät geschützt.',
      ],
    ],
    [
      'Android-App',
      [
        'In der Android-App liegen deine Daten in einer mit AES-256 verschlüsselten Datenbank. Der Schlüssel entsteht auf deinem Gerät. Für die App-Sperre prüft Android Fingerabdruck, Gesicht oder PIN; die App erhält nur das Ergebnis, keine biometrischen Daten. Eine automatische Sicherung in die Cloud ist abgeschaltet.',
        'Lädst du die App aus dem Google Play Store, verarbeitet Google dabei Daten in eigener Verantwortung, zum Beispiel zu deinem Google-Konto, deinem Gerät und der Zahlung. Dafür gilt die Datenschutzerklärung von Google (policies.google.com/privacy).',
        'Wir bekommen von Google Angaben zu Bestellungen (zum Beispiel Bestellnummer, Preis und Land), Bewertungen, Statistiken und, wenn du dem in Android zugestimmt hast, Absturzberichte. Wir nutzen sie, um Käufe abzuwickeln und Fehler zu beheben (Art. 6 Abs. 1 lit. b und f DSGVO). Was du in der App einträgst, gehört nicht dazu.',
      ],
    ],
    [
      'Sicherung als Datei',
      [
        'Du kannst deine Daten als Datei speichern, auf Wunsch mit Passwort verschlüsselt. Wohin die Datei gelangt, entscheidest du. Ein vergessenes Passwort können wir nicht wiederherstellen.',
      ],
    ],
    [
      'Abruf der Webversion',
      [
        'Beim Abruf verarbeitet der Server technisch notwendige Daten: IP-Adresse, Datum und Uhrzeit, abgerufene Datei, Statuscode, übertragene Datenmenge, Browsertyp und Betriebssystem und, falls dein Browser sie mitteilt, die zuvor besuchte Seite. Das dient der sicheren und fehlerfreien Auslieferung (Art. 6 Abs. 1 lit. f DSGVO). Die Protokolle werden nach höchstens 14 Tagen gelöscht. Die Webversion liegt bei:',
        'netcup GmbH, Emmy-Noether-Straße 10, 76131 Karlsruhe',
        'Wir haben mit dem Anbieter einen Vertrag über Auftragsverarbeitung geschlossen. Er verarbeitet die Daten nur nach unseren Weisungen und unter Einhaltung der DSGVO.',
      ],
    ],
    [
      'Neue Gesetzeswerte',
      [
        'Die App kann nach neuen Gesetzeswerten suchen: wenn du auf den Knopf tippst oder, falls du „Automatisch“ einstellst, beim Öffnen höchstens einmal in der Woche. Dabei lädt sie eine Datei von unserem Webserver, und der Hoster sieht deine IP-Adresse. Es gilt dasselbe wie beim Abruf der Webversion. Deine Angaben werden nicht übertragen.',
      ],
    ],
    [
      'Selbst betrieben (Docker)',
      [
        'Betreibst du Rentspannt auf einem eigenen Server, erhalten wir keinerlei Daten. Verantwortlich ist dann, wer den Server betreibt.',
      ],
    ],
    [
      'Deine Rechte',
      [
        'Du hast jederzeit das Recht auf unentgeltliche Auskunft über deine gespeicherten personenbezogenen Daten, deren Herkunft, Empfänger und den Zweck der Verarbeitung (Art. 15 DSGVO), auf Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18) und Datenübertragbarkeit (Art. 20).',
      ],
    ],
    [
      'Widerspruchsrecht (Art. 21 DSGVO)',
      [
        'Erfolgt eine Verarbeitung auf Grundlage von Art. 6 Abs. 1 lit. e oder f DSGVO, hast du jederzeit das Recht, aus Gründen, die sich aus deiner besonderen Situation ergeben, Widerspruch gegen die Verarbeitung einzulegen.',
      ],
    ],
    [
      'Beschwerderecht bei der Aufsichtsbehörde',
      [
        'Im Falle von Verstößen gegen die DSGVO steht dir ein Beschwerderecht bei einer Aufsichtsbehörde zu, insbesondere in dem Mitgliedstaat deines gewöhnlichen Aufenthalts, deines Arbeitsplatzes oder des Orts des mutmaßlichen Verstoßes.',
      ],
    ],
  ],
};
