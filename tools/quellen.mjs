// Was die Suche beobachtet: je Wert eine amtliche Seite und ein fester Ausdruck, der die Zahl herausliest.
const GII = 'https://www.gesetze-im-internet.de/';
const zahl = s => Number(s.replace(/[\s.  ]/g, '').replace(',', '.'));
const prozent = s => Math.round(zahl(s) * 1e4) / 1e6;

// jaehrlich: die Seite gibt es je Jahr neu. Fehlt sie noch (404), ist nichts zu tun.
export const QUELLEN = [
  {
    id: 'rentenwert',
    jaehrlich: true,
    url: j => `${GII}rwbestv_${j}/__1.html`,
    muster: /Der aktuelle Rentenwert beträgt ab dem 1\. Juli \d{4} ([\d,]+) Euro/,
    lies: zahl,
    was: 'aktueller Rentenwert in Euro',
  },
  {
    id: 'bezugsgroesse',
    jaehrlich: true,
    url: j => `${GII}svbezgrv_${j}/__1.html`,
    muster: /Bezugsgröße[^.]*?für das Jahr \d{4} beträgt ([\d\s  ]+) Euro/,
    lies: zahl,
    was: 'Bezugsgröße in Euro pro Jahr',
  },
  {
    id: 'rv.beitragsgrenze',
    jaehrlich: true,
    url: j => `${GII}svbezgrv_${j}/__4.html`,
    muster: /in der allgemeinen Rentenversicherung auf ([\d\s  ]+) Euro jährlich/,
    lies: zahl,
    was: 'Beitragsbemessungsgrenze der allgemeinen Rentenversicherung in Euro pro Jahr',
  },
  {
    id: 'est.grundfreibetrag',
    url: () => `${GII}estg/__32a.html`,
    muster: /bis ([\d\s  ]+) Euro \(Grundfreibetrag\)/,
    lies: zahl,
    was: 'Grundfreibetrag der Einkommensteuer in Euro',
    aktuell: w => w.get('est.tarif').wert.gfb,
  },
  {
    id: 'kv.allgemein',
    url: () => `${GII}sgb_5/__241.html`,
    muster: /Der allgemeine Beitragssatz beträgt ([\d,]+) Prozent/,
    lies: prozent,
    was: 'allgemeiner Beitragssatz der Krankenversicherung als Anteil',
  },
  {
    id: 'alv.beitragssatz',
    url: () => `${GII}sgb_3/__341.html`,
    muster: /Der Beitragssatz beträgt ([\d,]+) Prozent/,
    lies: prozent,
    was: 'Beitragssatz der Arbeitslosenversicherung als Anteil',
  },
  {
    id: 'pv.beitragssatz',
    url: () => `${GII}pbav_2025/__1.html`,
    muster: /auf ([\d,]+) Prozent der beitragspflichtigen Einnahmen/,
    lies: prozent,
    was: 'Beitragssatz der Pflegeversicherung als Anteil',
  },
  {
    id: 'sparer.pauschbetrag',
    url: () => `${GII}estg/__20.html`,
    muster: /ein Betrag von ([\d\s .  ]+) Euro abzuziehen \(Sparer-Pauschbetrag\)/,
    lies: zahl,
    was: 'Sparer-Pauschbetrag je Person in Euro',
  },
  {
    id: 'teilfreistellung.aktien',
    url: () => `${GII}invstg_2018/__20.html`,
    muster: /Steuerfrei sind bei Aktienfonds (\d+) Prozent der Erträge/,
    lies: prozent,
    was: 'Aktienteilfreistellung als Anteil',
  },
];
