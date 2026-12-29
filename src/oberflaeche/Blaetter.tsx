// Die Blätter, die von unten aufgehen (am Desktop in der Mitte).
import { raeumeEreignisse } from '../daten/ereignisse';
import { useState } from 'react';
import { istLeer, leereSimulation, MAX_PLAENE, type Art, type Plan, type SimId, type Welt } from '../daten/modell';
import { mitBeginn, type Aenderung } from '../rechnung';
import { freieSim, legeEntnahmeAn, legeSimAn, merkeZeig, neuerPosten, platzFuerSim } from './aktionen';
import { Blatt, Icon, Muster } from './bausteine/Basis';
import { e10, nf } from './format';
import { entnahmeName, simName, stilP, stilS } from './namen';
import { INFO } from './texte';
import { uebernehmeFunde } from '../daten/rentenuebersicht';
import { LokalBlatt } from './seiten/Lokal';
import { CsvImport, fundText } from './seiten/CsvImport';
import { useApp, useErgebnisse, useKk } from './zustand';
import { StandBlatt } from './seiten/Posten';
import { allesLoeschen } from './seiten/Mehr';
import { PasswortBlatt, Sicherung } from './seiten/Sicherung';

export function Blaetter() {
  const { blatt, setBlatt } = useApp();
  if (!blatt) return null;
  return <Inhalt key={blatt.t + (blatt.k ?? '')} zu={() => setBlatt(null)} />;
}

function Inhalt({ zu }: { zu: () => void }) {
  const { plan, heute, ui, blatt, aendere, ersetze, zeige, setBlatt, melde } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const basis = ui.basis;
  const b = blatt!;
  const [genau, setGenau] = useState<boolean | null>(null);
  const [name, setName] = useState(() =>
    b.t === 'name'
      ? ((b.k === 'P'
          ? plan.entnahmen.find(e => e.id === ui.entnahme)!.name
          : plan.simulationen.find(s => s.id === ui.sim)!.name) ?? '')
      : '',
  );

  // Neue Simulation aus einer Änderung, sofort anzeigen
  const simAnlegen = (a: Aenderung | ReturnType<typeof leereSimulation> | null, sicht: 'e' | 'v' = 'e') => {
    const probe = structuredClone(plan);
    const id = legeSimAn(probe, a);
    if (!id) return melde(`Mehr als ${MAX_PLAENE} Simulationen gehen nicht. Lösche zuerst eine.`);
    aendere(p => {
      p.simulationen = probe.simulationen;
    });
    zeige({ tab: 'sim', stack: [], sim: id, simT: sicht, zeigS: merkeZeig(ui.zeigS, id) });
    zu();
  };

  if (b.t === 'info') {
    let eintrag = INFO[b.k!]!;
    if (b.k === 'betrag') {
      const e = ergebnis('aktuell');
      const jahr = e.jahre.find(j => j.preisindex === e.preisindex)?.jahr;
      const netto = (b.betrag as number | undefined) ?? e.nettoImMonat;
      eintrag = [
        'In heutiger Kaufkraft',
        plan.einstellungen.kaufkraft
          ? `So viel kannst du dir nach heutigen Preisen leisten. Auf dem Konto stehen ${jahr} dann etwa ${e10(netto)}, weil bis dahin alles teurer wird.`
          : `Gerade siehst du den Betrag, der ${jahr} auf dem Konto steht. Nach heutigen Preisen sind das ${e10(netto / e.preisindex)}.`,
        `Realer Wert, mit ${nf(plan.ich.inflation, 1)} % Inflation im Jahr bis ${jahr} zurückgerechnet. Umstellen kannst du die Anzeige unter „Mehr“.`,
      ];
    }
    const ex = genau ?? plan.einstellungen.experte;
    return (
      <Blatt titel={eintrag[0]} zu={zu}>
        <p className="erk">{eintrag[ex ? 2 : 1]}</p>
        <button type="button" className="kln" onClick={() => setGenau(!ex)}>
          {ex ? 'Einfacher erklären' : 'Genauer erklären'}
        </button>
      </Blatt>
    );
  }
  if (b.t === 'sicherung')
    return (
      <Blatt titel="Sichern und laden" zu={zu}>
        <Sicherung />
      </Blatt>
    );
  if (b.t === 'passwort')
    return (
      <Blatt titel="Sicherung öffnen" zu={zu}>
        <PasswortBlatt datei={b.datei as string} />
      </Blatt>
    );
  if (b.t === 'lokal')
    return (
      <Blatt titel="Deine Zahlen bleiben hier" zu={zu}>
        <LokalBlatt />
      </Blatt>
    );
  if (b.t === 'stand')
    return (
      <Blatt titel="Stand eintragen" zu={zu}>
        <StandBlatt id={b.k!} />
      </Blatt>
    );
  if (b.t === 'posten') {
    const z = b.k as Welt;
    const sim = plan.simulationen.find(s => s.id === z);
    const da = [...plan.vorsorgen, ...(sim?.dazu ?? [])];
    const hat = (a: Art) => da.some(v => v.art === a);
    const waehle = (art: Art) => {
      const p = neuerPosten(art, plan, heute, plan.ich.wunschAlter, ui.entnahme);
      if (z === 'aktuell') {
        aendere(q => {
          q.vorsorgen.push(p);
          if (art === 'avd') {
            for (const s of q.simulationen) s.dazu = s.dazu.filter(x => x.art !== 'avd');
            raeumeEreignisse(q);
          }
        });
        zeige(u => ({ tab: 'vor', stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p: 'detail', x: p.id }] }));
      } else {
        aendere(q => {
          q.simulationen.find(s => s.id === z)!.dazu.push({ ...p, geschaetzt: [] });
        });
        zeige(u => ({ offen: { ...u.offen, [`p${p.id}`]: true }, zeigS: merkeZeig(u.zeigS, z) }));
      }
      zu();
    };
    const liste: [Art, string, boolean][] = [
      ['gesetzlich', 'Gesetzliche Rente', hat('gesetzlich')],
      ['betrieblich', 'Betriebliche Altersvorsorge', false],
      ['avd', 'Altersvorsorgedepot (AVD)', hat('avd')],
      ['depot', hat('depot') ? 'Weiteres Depot' : 'Depot', false],
      ['riester', 'Riester-Vertrag', false],
      ['einnahme', 'Weitere Einnahme', false],
    ];
    return (
      <Blatt titel="Was kommt dazu?" zu={zu}>
        <p className="s">{z === 'aktuell' ? 'Nur eintragen, was du wirklich hast.' : 'Nur für die Simulation.'}</p>
        {z === 'aktuell' && (
          <CsvImport
            geburtsdatum={plan.ich.geburtsdatum}
            titel="Aus rentenuebersicht.de übernehmen"
            fertig={f => {
              const alt = plan;
              aendere(p => uebernehmeFunde(p, f.posten));
              zu();
              melde([fundText(f), ...f.hinweise].join(' '), 'Rückgängig', () => ersetze(alt));
            }}
          />
        )}
        {liste.map(([a, t, x]) => (
          <button type="button" className="lk" key={a} disabled={x} onClick={() => waehle(a)}>
            {t}
            {x ? ', schon da' : ''}
          </button>
        ))}
        <p className="s">Rürup, private Rentenversicherungen und andere folgen in einer späteren Version.</p>
      </Blatt>
    );
  }
  if (b.t === 'loeschen') {
    const v = plan.vorsorgen.find(x => x.id === b.k)!;
    return (
      <Blatt titel={`${v.name} löschen?`} zu={zu}>
        <p>Alle Angaben dazu verschwinden, auch Ereignisse und Änderungen in deinen Simulationen.</p>
        <button
          type="button"
          className="bt w v"
          onClick={() => {
            const alt = plan;
            aendere(p => {
              p.vorsorgen = p.vorsorgen.filter(x => x.id !== v.id);
              for (const s of p.simulationen) delete s.vorsorgen[v.id];
              raeumeEreignisse(p);
            });
            zeige(u => ({ stack: u.stack.slice(0, -1) }));
            zu();
            melde('Gelöscht.', 'Rückgängig', () => ersetze(alt));
          }}
        >
          Löschen
        </button>
      </Blatt>
    );
  }
  if (b.t === 'alles')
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
        <button
          type="button"
          className="bt w v"
          onClick={() =>
            void allesLoeschen().then(p => {
              ersetze(p);
              zeige({
                start: 'welcome',
                tab: 'ov',
                stack: [],
                sim: 'A',
                entnahme: 1,
                zeigS: [],
                zeigP: [1],
                offen: {},
              });
              zu();
            })
          }
        >
          Endgültig löschen
        </button>
      </Blatt>
    );
  if (b.t === 'simneu') {
    const e = ergebnis('aktuell');
    const d = plan.vorsorgen.find(v => v.art === 'depot');
    const ab = e.vollAlter;
    const leer: Aenderung = { ich: {}, vorsorgen: {}, dazu: [] };
    const opt: [string, () => void][] = [['Leer beginnen, wie aktuell', () => simAnlegen(leer)]];
    const s = plan.simulationen.find(x => x.id === ui.sim)!;
    if (!istLeer(s)) opt.push([`Kopie von ${s.id}`, () => simAnlegen({ ...s, name: undefined })]);
    if (d?.art === 'depot') {
      opt.push([
        'Depot: 110 € mehr im Monat',
        () => simAnlegen({ ...leer, vorsorgen: { [d.id]: { sparrate: d.sparrate + 110 } } }),
      ]);
      const spaet = Math.min(90, Math.floor(e.entnahme?.ab ?? d.beginn) + 3);
      if (spaet > e.alterHeute)
        opt.push([
          `Depot erst ab ${spaet} nutzen`,
          () => simAnlegen({ ...leer, vorsorgen: { [d.id]: { beginn: spaet } } }),
        ]);
      opt.push([
        'Depot: 5 Jahre Sparpause',
        () => simAnlegen({ ...leer, vorsorgen: { [d.id]: { pause: { ab: e.alterHeute + 1, jahre: 5, beitrag: 0 } } } }),
      ]);
    }
    for (const a of new Set([Math.min(70, ab + 3), Math.max(63, ab - 4)]))
      if (a !== ab && a > e.alterHeute)
        opt.push([
          `Alles ${a > ab ? 'erst' : 'schon'} ab ${a}`,
          () => simAnlegen({ ...leer, vorsorgen: mitBeginn(plan.vorsorgen, a) }),
        ]);
    return (
      <Blatt titel="Neue Simulation" zu={zu}>
        {opt.map(([t, f]) => (
          <button type="button" className="lk" key={t} onClick={f}>
            {t}
          </button>
        ))}
      </Blatt>
    );
  }
  if (b.t === 'planneu') {
    const ab = Math.floor(ergebnis(basis, ui.entnahme).entnahme?.ab ?? 67);
    const waehle = (art: string) => {
      const probe = structuredClone(plan);
      const id = legeEntnahmeAn(probe, art, ab, ui.entnahme);
      if (!id) return melde(`Mehr als ${MAX_PLAENE} Szenarien gehen nicht. Lösche zuerst eins.`);
      aendere(p => {
        p.entnahmen = probe.entnahmen;
      });
      zeige({ entnahme: id, entT: 'e', zeigP: merkeZeig(ui.zeigP, id) });
      zu();
    };
    return (
      <Blatt titel="Neues Szenario" zu={zu}>
        {(
          [
            ['kopie', `Kopie von Szenario ${ui.entnahme}`],
            ['crash', 'Aufbrauchen, Crash zu Beginn'],
            ['spaeter', 'Aufbrauchen, aber 3 Jahre später beginnen'],
            ['erhalten', 'Kapital erhalten'],
            ['fest', 'Fester Betrag'],
            ['prozent', 'Fester Prozentsatz'],
          ] as const
        ).map(([k, t]) => (
          <button type="button" className="lk" key={k} onClick={() => waehle(k)}>
            {t}
          </button>
        ))}
      </Blatt>
    );
  }
  if (b.t === 'waehlen') {
    const S = b.k === 'S';
    const liste = S
      ? plan.simulationen.map(s => ({
          id: s.id as string | number,
          st: stilS(s.id),
          n: simName(plan, s),
          an: s.id === ui.sim,
          x: kk(ergebnis(s.id).nettoImMonat, ergebnis(s.id).preisindex),
        }))
      : plan.entnahmen.map(p => {
          const e = ergebnis(basis, p.id).entnahme;
          return {
            id: p.id as string | number,
            st: stilP(p.id),
            n: entnahmeName(p),
            an: p.id === ui.entnahme,
            x: e ? kk(e.monatNetto, e.preisindex) : null,
          };
        });
    const neu = () =>
      S
        ? platzFuerSim(plan)
          ? setBlatt({ t: 'simneu' })
          : melde(`Mehr als ${MAX_PLAENE} Simulationen gehen nicht.`)
        : setBlatt({ t: 'planneu' });
    return (
      <Blatt titel={S ? 'Simulation wählen' : 'Szenario wählen'} zu={zu}>
        <div className="lg" role="radiogroup">
          {liste.map(l => (
            <button
              type="button"
              className="ra"
              role="radio"
              key={l.id}
              aria-checked={l.an}
              onClick={() => {
                zeige(S ? { sim: l.id as SimId } : { entnahme: +l.id });
                zu();
              }}
            >
              <Muster s={l.st} />
              <span>
                {l.id}: {l.n}
              </span>
              <b>{l.x == null ? '–' : e10(l.x)}</b>
            </button>
          ))}
        </div>
        <button type="button" className="bt d v" onClick={neu}>
          {S ? '+ Neue Simulation' : '+ Neues Szenario'}
        </button>
      </Blatt>
    );
  }
  if (b.t === 'menue') {
    const S = b.k === 'S';
    const titel = S ? `Simulation ${ui.sim}` : `Szenario ${ui.entnahme}`;
    const mz = (icon: string, t: React.ReactNode, f: () => void, k = '') => (
      <button type="button" className={`mz ${k}`} onClick={f}>
        <Icon name={icon} />
        {t}
      </button>
    );
    const rueck = (text: string, f: (p: Plan) => void) => {
      const alt = plan;
      aendere(f);
      zu();
      melde(text, 'Rückgängig', () => ersetze(alt));
    };
    return (
      <Blatt titel={titel} zu={zu}>
        <div>
          {mz('stift', 'Umbenennen', () => setBlatt({ t: 'name', k: b.k }))}
          {mz('kopie', 'Kopie anlegen', () => {
            if (S) {
              if (!freieSim(plan)) return melde(`Mehr als ${MAX_PLAENE} Simulationen gehen nicht. Lösche zuerst eine.`);
              simAnlegen({ ...plan.simulationen.find(s => s.id === ui.sim)!, name: undefined });
            } else {
              if (plan.entnahmen.length >= MAX_PLAENE)
                return melde(`Mehr als ${MAX_PLAENE} Szenarien gehen nicht. Lösche zuerst eins.`);
              const probe = structuredClone(plan);
              const id = legeEntnahmeAn(probe, 'kopie', 67, ui.entnahme);
              if (id) {
                aendere(p => {
                  p.entnahmen = probe.entnahmen;
                });
                zeige({ entnahme: id, zeigP: merkeZeig(ui.zeigP, id) });
              }
              zu();
            }
          })}
          {S &&
            mz('reset', 'Alle Änderungen verwerfen', () =>
              rueck('Änderungen verworfen.', p => {
                p.simulationen = p.simulationen.map(s => (s.id === ui.sim ? leereSimulation(s.id) : s));
              }),
            )}
          {(S ? plan.simulationen : plan.entnahmen).length > 1 &&
            mz(
              'weg',
              'Löschen',
              () =>
                rueck(S ? 'Simulation gelöscht.' : 'Szenario gelöscht.', p => {
                  if (S) p.simulationen = p.simulationen.filter(s => s.id !== ui.sim);
                  else {
                    p.entnahmen = p.entnahmen.filter(e => e.id !== ui.entnahme);
                    for (const s of p.simulationen) if (s.entnahme === ui.entnahme) delete s.entnahme;
                  }
                }),
              'lo',
            )}
        </div>
      </Blatt>
    );
  }
  if (b.t === 'name') {
    const P = b.k === 'P';
    const speichern = () => {
      const n = name.trim().slice(0, 40) || undefined;
      aendere(p => {
        if (P) p.entnahmen.find(e => e.id === ui.entnahme)!.name = n;
        else p.simulationen.find(s => s.id === ui.sim)!.name = n;
      });
      zu();
    };
    const vorschlag = P
      ? entnahmeName({ ...plan.entnahmen.find(e => e.id === ui.entnahme)!, name: undefined })
      : simName(plan, { ...plan.simulationen.find(s => s.id === ui.sim)!, name: undefined });
    return (
      <Blatt titel="Umbenennen" zu={zu}>
        <label htmlFor="nm">Name</label>
        <div className="gr">
          <input
            id="nm"
            maxLength={40}
            value={name}
            placeholder={vorschlag}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') speichern();
            }}
          />
        </div>
        <p className="s">Ohne Namen beschreibt die App selbst, was anders ist.</p>
        <button type="button" className="bt h v" onClick={speichern}>
          Speichern
        </button>
      </Blatt>
    );
  }
  if (b.t === 'wizfrage')
    return (
      <Blatt titel="Assistent starten" zu={zu}>
        <button
          type="button"
          className="lk"
          onClick={() => {
            zu();
            zeige({ start: 'wiz', wizVoll: true, stack: [] });
          }}
        >
          Mit meinen jetzigen Angaben
        </button>
        <button
          type="button"
          className="lk"
          onClick={() => {
            zu();
            zeige({ start: 'wiz', wizVoll: false, stack: [] });
          }}
        >
          Leer anfangen
        </button>
        <p className="s">Erst am Ende werden deine Angaben ersetzt.</p>
      </Blatt>
    );
  return null;
}
