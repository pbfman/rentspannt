// Zugeschaltete Entwürfe und die Suche nach neuen Werten
import type { Plan } from '../daten/modell';
import { alleDateien, bringtNeues, dateiId, nimmAuf, sucheWerte } from '../gesetz';
import { WERTE_QUELLE } from './umgebung';

export const STEUERREFORM = ['est.tarif@2027'];
export const RENTENREFORM = ['reform.abschlagLang35@2028', 'reform.monateJeJahrgang@2028'];
export const reformAn = (plan: Pick<Plan, 'gesetz'>) => RENTENREFORM.every(k => plan.gesetz.entwuerfe.includes(k));
export const schalteEntwurf = (plan: Plan, k: string[], an: boolean) => {
  plan.gesetz.entwuerfe = [...plan.gesetz.entwuerfe.filter(x => !k.includes(x)), ...(an ? k : [])];
};

// „Automatisch“ heißt: beim Öffnen, höchstens einmal in der Woche
export const sollSuchen = (g: Plan['gesetz'], heute: string) =>
  g.suche === 'automatisch' &&
  (!g.zuletztGesucht || g.zuletztGesucht > heute || (Date.parse(heute) - Date.parse(g.zuletztGesucht)) / 864e5 >= 7);

// Lädt die Wertedatei. Neue Werte liegen danach bereit, gerechnet wird mit ihnen erst, wenn sie übernommen sind.
export async function suche(plan: Plan, heute: string): Promise<{ neu: boolean; trage: (p: Plan) => void }> {
  const d = await sucheWerte(WERTE_QUELLE!);
  const unbekannt = !alleDateien(plan.gesetz.nachgeladen).some(x => dateiId(x) === dateiId(d));
  return {
    neu: unbekannt && bringtNeues(plan.gesetz, d, heute),
    trage: p => {
      p.gesetz.zuletztGesucht = heute;
      if (unbekannt) nimmAuf(p.gesetz, d);
    },
  };
}
