// Der Tag, an dem Browsertests und Bildschirmfotos spielen. Sonst ändern sich mit jedem Monat die Beträge.
export const TAG = '2026-12-29';

// Stellt nur das Datum um. Die Uhr von Playwright würde auch die Zeitmessung des Browsers ersetzen, die eine Seite der App ausliest.
// ziel: eine Seite oder ein ganzer Kontext von Playwright
export const aufTag = (ziel, tag = TAG) =>
  ziel.addInitScript(t => {
    const Echt = Date;
    const versatz = new Echt(`${t}T10:00:00`).getTime() - Echt.now();
    window.Date = new Proxy(Echt, {
      construct: (_, a) => (a.length ? Reflect.construct(Echt, a) : new Echt(Echt.now() + versatz)),
      get: (d, k) => (k === 'now' ? () => Echt.now() + versatz : Reflect.get(d, k)),
    });
  }, tag);
