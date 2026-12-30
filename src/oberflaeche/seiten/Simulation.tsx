import { istLeer } from '../../daten/modell';
import { useApp } from '../zustand';
import { Leer } from './Leer';
import { SimEinstellen } from './SimEinstellen';
import { SimVergleich } from './SimVergleich';

export function Simulation() {
  const { plan, ui, zeige } = useApp();
  if (!plan.vorsorgen.length && plan.simulationen.every(istLeer)) return <Leer />;
  return (
    <>
      <div className="seg">
        {(
          [
            ['e', 'Einstellen'],
            ['v', 'Vergleichen'],
          ] as const
        ).map(([k, t]) => (
          <button type="button" key={k} aria-pressed={ui.simT === k} onClick={() => zeige({ simT: k })}>
            {t}
          </button>
        ))}
      </div>
      {ui.simT === 'v' ? <SimVergleich breit={false} /> : <SimEinstellen breit={false} />}
    </>
  );
}
