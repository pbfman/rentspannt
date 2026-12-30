import { raeumeEreignisse } from '../../daten/ereignisse';
import { neuerPlan } from '../../daten/modell';
import { ablage } from '../../daten/speicher';
import { waehleAnsicht } from '../ansicht';
import { Blatt } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { vergissSicherung } from '../seiten/Sicherung';
import { useApp } from '../zustand';

export function VorsorgeLoeschenBlatt({ b, zu }: BlattProps) {
  const { plan, aendere, ersetze, zeige, melde } = useApp();
  const v = plan.vorsorgen.find(x => x.id === b.k)!;
  const loesche = () => {
    aendere(p => {
      p.vorsorgen = p.vorsorgen.filter(x => x.id !== v.id);
      for (const s of p.simulationen) delete s.vorsorgen[v.id];
      raeumeEreignisse(p);
    });
    zeige(u => ({ stack: u.stack.slice(0, -1) }));
    zu();
    melde('Gelöscht.', 'Rückgängig', () => ersetze(plan));
  };
  return (
    <Blatt titel={`${v.name} löschen?`} zu={zu}>
      <p>Alle Angaben dazu verschwinden, auch Ereignisse und Änderungen in deinen Simulationen.</p>
      <button type="button" className="bt w v" onClick={loesche}>
        Löschen
      </button>
    </Blatt>
  );
}

export function AllesLoeschenBlatt({ zu }: BlattProps) {
  const { plan, ersetze, zeige, setBlatt } = useApp();
  const loesche = async () => {
    await ablage.loesche();
    vergissSicherung();
    waehleAnsicht('auto');
    ersetze(neuerPlan());
    zeige({
      start: 'welcome',
      tab: 'ov',
      stack: [],
      sim: 'A',
      entnahme: 1,
      basis: 'aktuell',
      zeigS: [],
      zeigP: [1],
      offen: {},
    });
    zu();
  };
  return (
    <Blatt titel="Alle Daten löschen?" zu={zu}>
      <p>
        Alle Eingaben, Simulationen und Szenarien auf diesem Gerät verschwinden. Ohne Sicherung lässt sich das nicht
        zurückholen.
      </p>
      {plan.vorsorgen.length > 0 && (
        <button type="button" className="bt v" onClick={() => setBlatt({ t: 'sicherung' })}>
          Vorher sichern
        </button>
      )}
      <button type="button" className="bt w v" onClick={() => void loesche()}>
        Endgültig löschen
      </button>
    </Blatt>
  );
}
