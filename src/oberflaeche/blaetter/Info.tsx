// Erklärungen hinter dem „i“, einfach oder genauer
import { useState } from 'react';
import { Blatt } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { e10, nf } from '../format';
import { INFO } from '../texte';
import { useApp, useErgebnisse } from '../zustand';

// Der Betrag, neben dem das „i“ steht, einmal in heutiger Kaufkraft und einmal wie später auf dem Konto
function useKaufkraftText(betrag: number | undefined): [string, string, string] {
  const { plan } = useApp();
  const e = useErgebnisse()('aktuell');
  const jahr = e.jahre.find(j => j.preisindex === e.preisindex)?.jahr;
  const netto = betrag ?? e.nettoImMonat;
  return [
    'In heutiger Kaufkraft',
    plan.einstellungen.kaufkraft
      ? `So viel kannst du dir nach heutigen Preisen leisten. Auf dem Konto stehen ${jahr} dann etwa ${e10(netto)}, weil bis dahin alles teurer wird.`
      : `Gerade siehst du den Betrag, der ${jahr} auf dem Konto steht. Nach heutigen Preisen sind das ${e10(netto / e.preisindex)}.`,
    `Realer Wert, mit ${nf(plan.ich.inflation, 1)} % Inflation im Jahr bis ${jahr} zurückgerechnet. Umstellen kannst du die Anzeige unter „Mehr“.`,
  ];
}

export function InfoBlatt({ b, zu }: BlattProps) {
  const { plan } = useApp();
  const [genau, setGenau] = useState(plan.einstellungen.experte);
  const kaufkraft = useKaufkraftText(b.betrag as number | undefined);
  const [titel, einfach, genauer] = b.k === 'betrag' ? kaufkraft : INFO[b.k!]!;
  return (
    <Blatt titel={titel} zu={zu}>
      <p className="erk">{genau ? genauer : einfach}</p>
      <button type="button" className="kln" onClick={() => setGenau(!genau)}>
        {genau ? 'Einfacher erklären' : 'Genauer erklären'}
      </button>
    </Blatt>
  );
}
