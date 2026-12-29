// Rechnet die Referenzfälle nach, die Steuer und Zulagen mit dem Original, den Rest mit kurzen Formeln.
// Aufruf: node tests/referenz-pruefen.mjs. Die Formeln hier sind Prüfhilfen, keine Vorlage für src/rechnung.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kern } from '../beispiele/kern-laden.mjs';

const ort = dirname(fileURLToPath(import.meta.url));
const R = JSON.parse(readFileSync(join(ort, 'referenzfaelle.json'), 'utf8'));
const K = kern(join(ort, '../kern/vorsorgeplan'));
let ok = 0;
let fehler = 0;
const pruefe = (name, ist, soll, g) => {
  if (Math.abs(ist - soll) <= g + 1e-9) ok++;
  else {
    fehler++;
    console.log('FEHLER', name, ist, 'statt', soll);
  }
};

const L = K.lawYear(2026, { ...K.ASSUME, useDraft: false });
const tp = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist: 0, eb24b: 0 };
for (const [x, soll] of R.einkommensteuer2026.faelle)
  pruefe('Einkommensteuer ' + x, Math.floor(K.incomeTax(x, L, tp).est), soll, R.einkommensteuer2026.genauigkeit);
for (const [j, soll] of R.besteuerungsanteil.faelle)
  pruefe('Besteuerungsanteil ' + j, K.LAW.besteuerungsanteil(j), soll, R.besteuerungsanteil.genauigkeit);
for (const [c, soll] of R.grundzulageAvd.faelle)
  pruefe('Grundzulage ' + c, K.zulageGrund(c, K.AVD), soll, R.grundzulageAvd.genauigkeit);

// Rentenbeginn für Jahrgänge ab 1964: regulär 67, nach 35 Jahren ab 63, nach 45 Jahren ab 65, mit Schwerbehinderung ab 62
const beginn = f =>
  f.ab >= 67
    ? (f.ab - 67) * 6
    : f.versicherungsjahre >= 45 && f.ab >= 65
      ? 0
      : f.schwerbehindert && f.versicherungsjahre >= 35 && f.ab >= 62
        ? -Math.max(0, 65 - f.ab) * 3.6
        : f.versicherungsjahre >= 35 && f.ab >= 63
          ? -(67 - f.ab) * 3.6
          : null;
for (const f of R.rentenbeginn.faelle) {
  const p = beginn(f);
  if (f.moeglich) pruefe('Rentenbeginn ' + f.ab, p ?? NaN, f.prozent, 1e-6);
  else pruefe('Rentenbeginn ' + f.ab + ' gesperrt', p === null ? 1 : 0, 1, 0);
}

const b = R.betrieblicheAltersvorsorge2027;
const kasse = (b.brutto - b.freibetrag) * b.krankenkasse + b.brutto * b.pflege;
pruefe('Betriebliche Altersvorsorge', (b.brutto - kasse) * (1 - b.steuersatz), b.netto, b.genauigkeit);
pruefe(
  'Kaufkraft',
  R.kaufkraft.heute * (1 + R.kaufkraft.inflation) ** R.kaufkraft.jahre,
  R.kaufkraft.spaeter,
  R.kaufkraft.genauigkeit,
);
const h = R.bisherigeRendite;
const i = (1 + h.renditeImJahr) ** (1 / 12) - 1;
pruefe('Bisherige Rendite', (h.beitragImMonat * ((1 + i) ** h.monate - 1)) / i / h.stand, 1, 0.001);
for (const e of R.entnahme) {
  const m = (1 + e.rendite) ** (1 / 12) - 1;
  pruefe(
    e.name,
    e.jahre ? (e.kapital * m) / (1 - (1 + m) ** (-12 * e.jahre)) : e.kapital * m,
    e.monatsbetrag,
    e.genauigkeit,
  );
}
const q = R.renditereihenfolge;
const S = Array(q.schlecht.jahre).fill(q.schlecht.rendite);
const G = Array(q.gut.jahre).fill(q.gut.rendite);
const lauf = r => {
  let k = q.kapital;
  for (let j = 0; j < r.length; j++) {
    k -= q.entnahmeJeJahresanfang;
    if (k <= 0) return { leer: j + 1 };
    k *= 1 + r[j];
  }
  return { rest: k };
};
pruefe('Schlecht zuerst', lauf([...S, ...G]).leer, q.schlechtZuerst.leerImJahr, 0);
pruefe('Gut zuerst', lauf([...G, ...S]).rest, q.gutZuerst.rest, q.gutZuerst.genauigkeit);

console.log(`${ok} Referenzfälle bestanden, ${fehler} fehlgeschlagen`);
process.exitCode = fehler ? 1 : 0;
