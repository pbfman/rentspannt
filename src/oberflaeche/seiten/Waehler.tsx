import { Icon, Muster } from '../bausteine/Basis';
import type { Stil } from '../namen';
import { useApp } from '../zustand';

export function Waehler({ k, stil, titel, name }: { k: 'S' | 'P'; stil: Stil; titel: string; name: string }) {
  const { setBlatt } = useApp();
  return (
    <div className="pick">
      <button type="button" className="wa" aria-haspopup="dialog" onClick={() => setBlatt({ t: 'waehlen', k })}>
        <Muster s={stil} />
        <span>
          <span className="s">{titel}</span>
          <b>{name}</b>
        </span>
      </button>
      <button
        type="button"
        className="ik"
        aria-label={`${titel} bearbeiten`}
        onClick={() => setBlatt({ t: 'menue', k })}
      >
        <Icon name="punkte" />
      </button>
    </div>
  );
}
