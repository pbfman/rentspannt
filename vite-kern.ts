// Bindet den unveränderten Rechenkern ein: Die Quelldateien werden in eine Funktion gepackt,
// jeder Aufruf liefert eine frische Kopie mit eigenen Gesetzestabellen. Kein eval zur Laufzeit.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const DATEIEN = ['law', 'depot', 'insurance', 'loans', 'sim', 'defaults', 'state', 'analysis']; // Reihenfolge wie im Original
const NAMEN = [
  'LAW',
  'SV',
  'AVD',
  'DEFAULTS',
  'ASSUME',
  'lawPick',
  'lawYear',
  'incomeTax',
  'kapTax',
  'kapRate',
  'taxablePension',
  'grvYear',
  'rwJul',
  'monthsIn',
  'zugangsfaktor',
  'makeDepot',
  'depotValue',
  'depotYear',
  'depotSell',
  'depotBuy',
  'makeAVD',
  'avdValue',
  'avdSaveYear',
  'avdGrowPaid',
  'avdWithdraw',
  'zulageGrund',
  'simulate',
  'maxNet',
];
const ID = 'virtual:kern';
const INTERN = '\0' + ID;

export function kernPlugin(): Plugin {
  const pfad = (f: string) => fileURLToPath(new URL(`./kern/vorsorgeplan/src/${f}.js`, import.meta.url));
  return {
    name: 'vorsorgeplan-kern',
    resolveId: id => (id === ID ? INTERN : undefined),
    load(id) {
      if (id !== INTERN) return;
      const quellen = DATEIEN.map(f => {
        this.addWatchFile(pfad(f));
        return readFileSync(pfad(f), 'utf8');
      });
      return `export default function ladeKern() {\n${quellen.join('\n;\n')}\n;return { ${NAMEN.join(', ')} };\n}`;
    },
  };
}
