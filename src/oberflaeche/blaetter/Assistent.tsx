import { Blatt } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { useApp } from '../zustand';

export function AssistentBlatt({ zu }: BlattProps) {
  const { zeige } = useApp();
  const starte = (wizVoll: boolean) => {
    zu();
    zeige({ start: 'wiz', wizVoll, stack: [] });
  };
  return (
    <Blatt titel="Assistent starten" zu={zu}>
      <button type="button" className="lk" onClick={() => starte(true)}>
        Mit meinen jetzigen Angaben
      </button>
      <button type="button" className="lk" onClick={() => starte(false)}>
        Leer anfangen
      </button>
      <p className="s">Erst am Ende werden deine Angaben ersetzt.</p>
    </Blatt>
  );
}
