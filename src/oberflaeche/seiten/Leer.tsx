import { useApp } from '../zustand';

export function Leer() {
  const { zeige, setBlatt } = useApp();
  return (
    <>
      <h2>Noch nichts eingetragen</h2>
      <p>Sobald du eine Vorsorge einträgst, siehst du hier dein Ergebnis.</p>
      <button type="button" className="bt h v" onClick={() => zeige({ start: 'wiz', wizVoll: false })}>
        Assistent starten
      </button>
      <button type="button" className="bt v" onClick={() => setBlatt({ t: 'posten', k: 'aktuell' })}>
        Vorsorge hinzufügen
      </button>
    </>
  );
}
