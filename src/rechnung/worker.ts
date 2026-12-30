// Lange Rechnungen laufen im Web Worker, damit die Seite bedienbar bleibt.
import { spanne } from './index';
import { lohntSich } from './entscheidung';
import { besteAufteilung, vorschlaege } from './vorschlaege';
import type { Anfrage } from './hintergrund';

self.onmessage = (ev: MessageEvent<{ id: number; anfrage: Anfrage }>) => {
  const { id, anfrage: a } = ev.data;
  try {
    const wert =
      a.was === 'spanne'
        ? spanne(a.plan, a.welt, a.entnahme, a.heute)
        : a.was === 'vorschlaege'
          ? vorschlaege(a.plan, a.entnahme, a.heute)
          : a.was === 'lohnt'
            ? lohntSich(a.plan, a.id, a.entnahme, a.heute)
            : besteAufteilung(a.plan, a.entnahme, a.heute);
    self.postMessage({ id, wert });
  } catch (e) {
    self.postMessage({ id, fehler: String(e) });
  }
};
