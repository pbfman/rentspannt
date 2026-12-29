// Lädt Vorsorgeplan unverändert in einen eigenen Bereich und gibt seine Funktionen zurück.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const DATEIEN = ['law', 'depot', 'insurance', 'loans', 'sim', 'defaults', 'state', 'analysis']; // Reihenfolge wie im Original
const NAMEN = [
  'LAW',
  'SV',
  'AVD',
  'DEFAULTS',
  'ASSUME',
  'lawYear',
  'incomeTax',
  'kapTax',
  'taxablePension',
  'grvYear',
  'monthsIn',
  'zugangsfaktor',
  'makeDepot',
  'depotValue',
  'depotYear',
  'depotSell',
  'makeAVD',
  'avdValue',
  'avdSaveYear',
  'avdGrowPaid',
  'avdWithdraw',
  'zulageGrund',
  'simulate',
  'maxNet',
  'retireStartAbs',
];

export function kern(ordner) {
  const ctx = vm.createContext({ console, Math, JSON });
  for (const f of DATEIEN) vm.runInContext(readFileSync(join(ordner, 'src', f + '.js'), 'utf8'), ctx);
  return vm.runInContext(`({${NAMEN.join(',')}})`, ctx);
}
