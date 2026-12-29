import { useRef, useState } from 'react';
import { leseRentenuebersicht, textAus, type Fund } from '../../daten/rentenuebersicht';
import { Auf } from '../bausteine/Basis';
import { useApp } from '../zustand';

// Übernimmt die CSV-Datei der Digitalen Rentenübersicht. Sie wird nur auf dem Gerät gelesen.
export function CsvImport({
  geburtsdatum,
  fertig,
  titel = 'Schneller: aus einer Datei übernehmen',
}: {
  geburtsdatum: string | null;
  fertig: (f: Fund) => void;
  titel?: string;
}) {
  const { heute, melde } = useApp();
  const [hinweise, setHinweise] = useState<string[]>([]);
  const feld = useRef<HTMLInputElement>(null);
  const lies = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) return melde('Die Datei ist zu groß.');
    try {
      const fund = leseRentenuebersicht(textAus(await f.arrayBuffer()), heute, geburtsdatum);
      setHinweise(fund.hinweise);
      if (fund.posten.length) fertig(fund);
      else melde(fund.hinweise.at(-1) ?? 'Nichts gefunden.');
    } catch (e) {
      melde(e instanceof Error ? e.message : 'Die Datei lässt sich nicht lesen.');
    }
  };
  return (
    <Auf k="csv" art="angaben" icon="brief" titel={titel} unter="CSV-Datei der Digitalen Rentenübersicht">
      {() => (
        <div className="sp innen">
          <p>
            Auf <b>rentenuebersicht.de</b> siehst du gesetzliche, betriebliche und viele private Ansprüche auf einmal.
            Speichere sie dort als CSV-Datei und wähle sie hier aus.
          </p>
          <p className="s">
            Die Datei bleibt auf deinem Gerät. Du brauchst dort deine Steuer-ID und den Personalausweis mit PIN.
          </p>
          <button type="button" className="bt" onClick={() => feld.current?.click()}>
            CSV-Datei auswählen
          </button>
          <input
            ref={feld}
            type="file"
            accept=".csv,text/csv,text/comma-separated-values"
            hidden
            aria-label="CSV-Datei der Digitalen Rentenübersicht"
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void lies(f);
            }}
          />
          {hinweise.map(h => (
            <p className="s" key={h}>
              {h}
            </p>
          ))}
        </div>
      )}
    </Auf>
  );
}

const ART: Record<string, [string, string]> = {
  gesetzlich: ['gesetzliche Rente', ''],
  betrieblich: ['betriebliche Altersvorsorge', 'betriebliche Verträge'],
  riester: ['Riester-Vertrag', 'Riester-Verträge'],
  avd: ['Altersvorsorgedepot', ''],
  einnahme: ['weitere Einnahme', 'weitere Einnahmen'],
};
export const fundText = (f: Fund) =>
  `Gelesen: ${Object.entries(ART)
    .flatMap(([a, [eins, viele]]) => {
      const n = f.posten.filter(p => p.art === a).length;
      return n === 0 ? [] : [n === 1 ? eins : `${n} ${viele}`];
    })
    .join(', ')}.`;
