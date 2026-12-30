// Erzeugt das Zeichen in allen Fassungen aus einer Vorlage: node tools/zeichen.mjs [httpdocs der Website]
// Die Rentenbausteine als Landschaft, darüber die Sonne, nachts der Mond.
// icon.svg folgt der Ansicht des Geräts (Favicon), in der App setzt app.css die Farben (.logo).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HELL = { himmel: '#7cc6ee', sonne: '#ffc24d', depot: '#dcb04a', betrieb: '#2b7fb3', gesetz: '#10223a' };
const DUNKEL = { himmel: '#1b4a6b', sonne: '#f4f1e4', depot: '#c79c3b', betrieb: '#2f86bb', gesetz: '#1c3853' };
const DRAUSSEN = { links: 0, rechts: 64, unten: 64 };
const WEG = {
  depot: ({ links: l, rechts: r, unten: u }) => `M${l} 47H0C14 47 15 27 31 27H${r}V${u}H${l}z`,
  betrieb: ({ links: l, rechts: r, unten: u }) => `M${l} 53H0C15 53 16 39 32 39H${r}V${u}H${l}z`,
  gesetz: ({ links: l, rechts: r, unten: u }) => `M${l} 59H0C16 59 17 49 33 49H${r}V${u}H${l}z`,
};
const svg = (f, stil = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${stil}<defs><clipPath id="ecke"><rect width="64" height="64" rx="15"/></clipPath></defs><g clip-path="url(#ecke)"><path fill="${f('himmel')}" d="M0 0h64v64H0z"/><circle cx="40" cy="25" r="14" fill="${f('sonne')}"/>${Object.entries(
    WEG,
  )
    .map(([k, w]) => `<path fill="${f(k)}" d="${w(DRAUSSEN)}"/>`)
    .join('')}</g></svg>\n`;
const farben = p =>
  Object.entries(p)
    .map(([k, v]) => `--z-${k}:${v}`)
    .join(';');
const auto = svg(
  k => `var(--z-${k})`,
  `<style>:root{${farben(HELL)}}@media(prefers-color-scheme:dark){:root{${farben(DUNKEL)}}}</style>`,
);
writeFileSync('public/icon.svg', auto);

// Android: Die Schichten reichen bis zum Rand, der Rahmen kommt vom Handy. „einfarbig“ nutzt Android 13 für eingefärbte Symbole.
const android = f => `<?xml version="1.0" encoding="utf-8"?>
<!-- Erzeugt von tools/zeichen.mjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:translateX="19" android:translateY="20">
        <path android:pathData="M26.07,27A14,14 0 1,1 53.93,27z" android:fillColor="${f('sonne')}" />
${Object.entries(WEG)
  .map(
    ([k, w]) =>
      `        <path android:pathData="${w({ links: -19, rechts: 89, unten: 88 })}" android:fillColor="${f(k)}" />`,
  )
  .join('\n')}
    </group>
</vector>
`;
const res = 'android/app/src/main/res';
const himmel = f =>
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${f}</color>\n</resources>\n`;
const EINFARBIG = { sonne: '#99FFFFFF', depot: '#66FFFFFF', betrieb: '#AAFFFFFF', gesetz: '#FFFFFFFF' };
writeFileSync(
  join(res, 'drawable/ic_launcher_foreground.xml'),
  android(k => HELL[k]),
);
writeFileSync(
  join(res, 'drawable-night/ic_launcher_foreground.xml'),
  android(k => DUNKEL[k]),
);
writeFileSync(
  join(res, 'drawable/ic_launcher_einfarbig.xml'),
  android(k => EINFARBIG[k]),
);
writeFileSync(join(res, 'values/ic_launcher_background.xml'), himmel(HELL.himmel));
writeFileSync(join(res, 'values-night/ic_launcher_background.xml'), himmel(DUNKEL.himmel));

const website = process.argv[2];
if (website) {
  writeFileSync(join(website, 'icon.svg'), auto);
  writeFileSync(
    join(website, 'assets/zeichen-hell.svg'),
    svg(k => HELL[k]),
  );
  writeFileSync(
    join(website, 'assets/zeichen-dunkel.svg'),
    svg(k => DUNKEL[k]),
  );
}
console.log(
  `.logo svg{${Object.keys(HELL)
    .map(k => `--z-${k}:light-dark(${HELL[k]},${DUNKEL[k]})`)
    .join(';')}}`,
);
