// Vereinfachte Rechnung für den Klick-Prototyp, Version 2. Alles in heutiger Kaufkraft, Steuerwerte 2026.
// Jeder Posten hat einen eigenen Beginn (ab), Beiträge können pausieren, das Alter kommt aus dem Geburtsdatum.
const Rechnung = (() => {
  const est = x => { x = Math.floor(Math.max(0, x)); if (x <= 12348) return 0; if (x <= 17799) { const y = (x - 12348) / 1e4; return (914.51 * y + 1400) * y; } if (x <= 69878) { const z = (x - 17799) / 1e4; return (173.1 * z + 2397) * z + 1034.87; } return x <= 277825 ? .42 * x - 11135.63 : .45 * x - 19470.38; };
  const PUNKT = 42.52, ENTGELT = 51944, GRENZE = 8450, SVFREI = 338;

  // Feste Zufallsreihen, damit gleiche Eingaben immer gleiche Ergebnisse geben
  let seed = 7;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = Array.from({ length: 300 }, () => Array.from({ length: 140 }, () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(6.283185 * rnd())));
  const rang = (a, p) => a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0])[Math.floor(p * (a.length - 1))], sortiert = a => Float64Array.from(a).sort(), quant = (a, p) => sortiert(a)[Math.floor(p * (a.length - 1))], beide = (n, f) => { const u = [], o = []; for (let i = 0; i < n; i++) { const s = sortiert(f(i)), m = s.length - 1; u.push(s[Math.floor(.1 * m)]); o.push(s[Math.floor(.9 * m)]); } return [u, o]; };
  const glatt = a => a.map((v, i) => i && i < a.length - 1 ? (a[i - 1] + 2 * v + a[i + 1]) / 4 : v);
  const annuitaet = (K, r, T) => { let f = 1, s = 0; for (let j = 0; j < T; j++) { s += f; f /= 1 + r; } return s ? K / s : 0; };

  const rendite = p => p.typ === 'bav' ? p.fonds / 100 * p.rF + (1 - p.fonds / 100) * p.rR - p.c : p.r - p.c;
  const gesamt = p => p.typ === 'bav' ? p.eigen + p.ag : p.beitrag || 0;

  // ── Gesetzliche Rente: Altersgrenzen und Abschläge ──
  // Regelalter nach § 235 SGB VI. Entwurf der Rentenreform (Stand Dez. 2026): ab Jahrgang 1968 je Jahr nach 2032 0,05 Jahre mehr,
  // Rente nach 35 Jahren 3 Jahre und nach 45 Jahren 1 bis 2 Jahre vor dem Regelalter, Abschlag 0,4 % statt 0,3 %
  function grenzen(jahrgang, reform) {
    let regel = jahrgang >= 1964 ? 67 : jahrgang >= 1959 ? 66 + (jahrgang - 1958) / 6 : 66, neu = !!reform && jahrgang >= 1968;
    if (neu) regel = Math.round((67 + .05 * (jahrgang + 67 - 2032) / .95) * 12) / 12;
    const j = jahrgang + 65; return { regel, lang35: neu ? regel - 3 : 63, lang45: neu ? regel - (j < 2030 ? 2 : j < 2035 ? 1.75 : j < 2047 ? 1.5 : 1) : regel - 2, sb: neu && jahrgang >= 1970 ? regel - 5 : 62, sbVoll: neu && jahrgang >= 1970 ? regel - 2 : 65, abschlag: neu ? .4 : .3 };
  }
  // Was beim gewünschten Beginn gilt. jahre: Versicherungsjahre bis dahin
  function rentenart(ab, jahre, sb, G) {
    const spaet = Math.max(0, ab - G.regel) * 12, frueh = Math.max(0, G.regel - ab) * 12, eps = 1e-6;
    if (frueh < eps) return { art: spaet > eps ? 'spaeter' : 'regel', prozent: spaet * .5, geht: true };
    if (jahre >= 45 - eps && ab >= G.lang45 - eps) return { art: 'lang45', prozent: 0, geht: true };
    if (sb && jahre >= 35 - eps && ab >= G.sb - eps) return { art: 'sb', prozent: -Math.max(0, G.sbVoll - ab) * 12 * .3, geht: true };
    if (jahre >= 35 - eps && ab >= G.lang35 - eps) return { art: 'lang35', prozent: -frueh * G.abschlag, geht: true };
    return { art: 'nein', prozent: 0, geht: false };
  }
  const punkte = (brutto, eigen) => Math.max(0, Math.min(GRENZE, brutto) - Math.min(SVFREI, eigen)) * 12 / ENTGELT;
  const pauseIn = (p, a) => p.pauseJ > 0 && a >= p.pauseAb && a < p.pauseAb + p.pauseJ;

  // ── Eine komplette Rechnung. z: Zufallsreihe oder nichts, basis: {eigen, brutto} von heute ──
  function rechne(s, plan, law, z, basis) {
    const me = s.me, { age, kids, kidAge } = me, inf = me.inf / 100, i = inf, jahrgang = +me.geb.slice(0, 4), G = grenzen(jahrgang, law.reform), Y0 = jahrgang + age;
    const P = s.posts.filter(p => p.on !== false), g = P.find(p => p.typ === 'grv'), deps = P.filter(p => p.typ === 'dep'), avd = P.find(p => p.typ === 'avd');
    const eigen = P.filter(p => p.typ === 'bav').reduce((a, p) => a + p.eigen, 0), b0 = basis || { eigen, brutto: me.brutto };
    // Beginn der gesetzlichen Rente
    let gAb = g ? Math.max(age, g.ab) : null, R = null; const ende0 = me.ende ?? null;
    const fehlt = a => g && g.pauseJ > 0 ? Math.max(0, Math.min(a, g.pauseAb + g.pauseJ) - Math.max(age, g.pauseAb)) : 0;
    const jahreBis = a => { const e = Math.min(ende0 ?? a, a); return (g?.vj || 0) + Math.max(0, e - age) - (g && g.pauseAnteil > 0 ? 0 : fehlt(e)); };
    if (g) { R = { ...rentenart(gAb, jahreBis(gAb), g.sb, G), jahre: jahreBis(gAb), wunsch: gAb }; if (!R.geht) { gAb = Math.ceil(G.regel - 1e-9); Object.assign(R, rentenart(gAb, 0, false, G), { geht: false }); } R.ab = gAb; }
    const starts = P.filter(p => p.typ !== 'grv').map(p => p.ab), ende = ende0 ?? gAb ?? (starts.length ? Math.min(...starts) : 67);
    const potAb = deps.length ? Math.max(age + 1, plan.ab ?? Math.min(...deps.map(p => p.ab))) : null;
    const abVon = p => p.typ === 'dep' ? potAb : Math.max(age + 1, p.ab);

    // Ansparen je Posten
    const maxAb = Math.max(age + 1, ...P.map(p => p.typ === 'grv' ? gAb : abVon(p))), N = maxAb - age, zvE = Math.max(0, me.brutto * 12 * .8 - 1230);
    const rate = (p, t) => { const a = age + t; if (a >= Math.min(ende, abVon(p), p.sparbis ?? 200)) return 0; return pauseIn(p, a) ? p.pauseRate || 0 : gesamt(p) * (1 + (p.dyn || 0) / 100) ** t; };
    const st = P.filter(p => p.typ !== 'grv').map(p => { const K = (p.standH ?? p.stand ?? 0) + (p.extra || 0); return { p, ab: abVon(p), K, U: 0, bU: 0, paid: K, basis: (p.typ === 'dep' ? Math.min(p.einstand ?? K * .75, K) : 0) + (p.extra || 0), weg: [K], ein: [p.extra || 0], zul: [0] }; }), ersterDepot = st.find(x => x.p.typ === 'dep');
    for (let t = 0; t < N; t++) {
      const infl = (1 + i) ** t; let zu = 0, ref = 0;
      if (avd && age + t < abVon(avd)) {
        const cA = rate(avd, t) * 12;
        if (cA >= 120) { zu = .5 * Math.min(cA, 360) + .25 * Math.max(0, Math.min(cA, 1800) - 360); if (kids > 0 && kidAge + t < 18) zu += Math.min(cA, 300) * kids; }
        ref = cA ? Math.max(0, est(zvE) - est(zvE - (Math.min(cA, 1800) + zu) / infl) - zu / infl) : 0;
      }
      for (const x of st) {
        if (age + t >= x.ab) { x.weg.push(null); x.ein.push(0); x.zul.push(0); continue; }
        const p = x.p, c = rate(p, t) * 12, b = p.typ === 'bav' ? p.fonds / 100 : 1, r = (1 + rendite(p) / 100) / (1 + i) * (z ? Math.exp(b * .16 * z[t]) : 1) - 1, wachse = (K, y) => K * (1 + r) + y * (1 + r / 2);
        let zulage = 0;
        if (p.typ === 'avd') { zulage = zu; x.K = wachse(x.K, (c + zu) / infl); const u = Math.max(0, c - 1800); x.U = wachse(x.U, u / infl); x.bU += u; x.paid += c + zu; }
        else if (p.typ === 'dep') { const plus = x === ersterDepot && avd?.ref !== 'aus' ? ref : 0; x.K = wachse(x.K, c / infl + plus); x.basis += c + plus * infl; }
        else { x.K = wachse(x.K, c / infl); x.paid += c; }
        x.weg.push(x.K); x.ein.push(c / infl); x.zul.push(zulage / infl);
      }
    }
    for (const x of st) { const n = x.ab - age, gar = (x.p.garantie || 0) / 100 * x.paid / (1 + i) ** n; x.gar = gar; if (gar > x.K) { x.K = gar; x.weg[n] = gar; } }

    // Gesetzliche Rente im Jahr
    let grvJ = 0;
    if (g) { const zahlt = me.status === 'selbst' ? 0 : 1, ep = zahlt * punkte(me.brutto, eigen), ep0 = zahlt * punkte(b0.brutto, b0.eigen), bisA = Math.min(ende, gAb); grvJ = Math.max(0, g.rente + PUNKT * ((ep - ep0) * Math.max(0, bisA - age) + ep * (bisA - G.regel) - ep * fehlt(bisA) * (1 - (g.pauseAnteil || 0) / 100))) * (1 + R.prozent / 100) * 12; }
    const wuchs = a => g ? ((1 + (g.anp ?? me.inf) / 100) / (1 + i)) ** (a - age) : 1;

    // Laufende Auszahlungen je Posten
    const kist = me.kist ? 1.09 : 1, fb = law.frei * 12, pv = .036 + (kids > 0 ? 0 : .006), lumps = [];
    const lohn = grvJ * .8;
    for (const x of st) {
      const p = x.p, realR = (1 + rendite(p) / 100) / (1 + i) - 1;
      if (p.typ === 'bav') {
        const alt = 1 + .03 * (x.ab - 67); x.faktor = p.faktor * alt;
        if (p.art === 'kapital') { const kv = me.kv === 'pkv' ? 0 : Math.max(0, x.K / 10 - fb) * 10 * .175 + x.K * pv, tax = (est(lohn + x.K - kv) - est(lohn)) * kist; x.jahr = 0; lumps.push({ name: p.name, ab: x.ab, brutto: x.K, netto: x.K - kv - tax }); }
        else x.jahr = x.K / 1e4 * x.faktor * 12;
        x.garJahr = p.art === 'kapital' ? 0 : x.gar / 1e4 * (p.faktorG ?? p.faktor) * alt * 12;
      }
      if (p.typ === 'avd') {
        const teil = x.K * (p.teil || 0) / 100; if (teil) lumps.push({ name: p.name, ab: x.ab, brutto: teil, netto: teil - (est(lohn + teil) - est(lohn)) * kist });
        x.bis = p.art === 'rente' ? 200 : Math.max(85, p.bis); x.jahr = p.art === 'rente' ? (x.K - teil) / 1e4 * p.faktor * 12 : annuitaet(x.K - teil, realR, x.bis - x.ab); x.rest = x.K - teil; x.realR = realR; x.garJahr = 0;
      }
    }
    // Depot und was sonst hineinfließt
    const KDep = st.filter(x => x.p.typ === 'dep').reduce((a, x) => a + x.K, 0), rDep = plan.r ?? (KDep ? st.filter(x => x.p.typ === 'dep').reduce((a, x) => a + rendite(x.p) * x.K, 0) / KDep : 5.8), r = (1 + rDep / 100) / (1 + i) - 1;
    const hinein = potAb ? lumps.reduce((a, l) => a + l.netto * (1 + r) ** (potAb - l.ab), 0) : 0, KD = KDep + hinein, T = potAb ? Math.max(1, plan.bis - potAb) : 1;
    const einmal = Math.min(KD, plan.einmal || 0), K1 = KD - einmal, wD = KD ? entnahmeRate(K1, plan, r, T) : 0, n = potAb ? potAb - age : 0;
    const infS = Array.from({ length: T }, (_, j) => (1 + i) ** (n + j)).reduce((a, b) => a + b, 0), basisD = st.reduce((a, x) => a + x.basis, 0) + hinein * (1 + i) ** n, gewinn = KD ? Math.max(0, 1 - basisD / Math.max(1, annuitaet(KD, r, T) * infS)) : 0;
    const frei = Math.min(1000, ...deps.map(p => p.fsa ?? 1000)), kapSt = w => Math.max(0, w * gewinn * .7 - frei) * .26375 * (me.kist ? 1.05 : 1);
    const pfad = KD ? entnehmen(K1, plan, wD, jahresrenditen(plan, r, inf, potAb, T, z, n)) : null;
    const uS = avd ? (x => x.K > 0 ? x.U / x.K : 0)(st.find(x => x.p === avd)) : 0, sh = Math.min(1, .825 + .005 * Math.max(0, (g ? Y0 + gAb - age : Y0) - 2023));

    const xs = P.map(p => st.find(y => y.p === p));
    // Netto in einem Lebensjahr. echt: tatsächlicher Verlauf des Depots statt geplanter Rate
    function jahr(a, echt) {
      const br = P.map((p, k) => { if (p.typ === 'grv') return a >= gAb ? grvJ * wuchs(a) : 0; const x = xs[k]; if (a < x.ab) return 0; if (p.typ === 'bav') return x.jahr; if (p.typ === 'avd') return a < x.bis ? x.jahr : 0; const j = a - potAb, w = j >= T ? 0 : echt && pfad ? pfad.raten[j] : wD; return w * (KDep ? x.K / KDep : 1 / deps.length); });
      const sum = t => br.reduce((q, v, k) => q + (P[k].typ === t ? v : 0), 0), grv = sum('grv'), bav = sum('bav'), av = sum('avd'), dep = sum('dep');
      const priv = me.kv === 'pkv', kvG = priv ? (grv || bav ? Math.max(0, (me.pkv || 0) * 12 - grv * .0875) : 0) : grv * (.0875 + pv), kvB = priv ? 0 : bav > fb ? (bav - fb) * .175 + bav * pv : 0;
      const avT = av * (1 - uS * .7), ts = grv * sh + bav + avT, tax = est(ts - kvG - kvB - 138) * kist, kap = kapSt(dep);
      const teile = P.map((p, k) => { const v = br[k], q = m => m ? v / m : 0; let kv = 0, tx = 0; if (p.typ === 'grv') { kv = kvG; tx = ts ? tax * grv * sh / ts : 0; } if (p.typ === 'bav') { kv = kvB * q(bav); tx = ts ? tax * v / ts : 0; } if (p.typ === 'avd') tx = ts ? tax * avT / ts : 0; if (p.typ === 'dep') tx = kap * q(dep); return { id: p.id, typ: p.typ, name: p.name, brutto: v / 12, kv: kv / 12, steuer: tx / 12, netto: (v - kv - tx) / 12 }; });
      return { alter: a, teile, netto: teile.reduce((q, x) => q + x.netto, 0) };
    }
    const erster = Math.min(...P.map(p => p.typ === 'grv' ? gAb : abVon(p)), maxAb), H = Math.max(plan.bis, maxAb + 1, 90), voll = jahr(maxAb);
    const teile = voll.teile.map(x => { const y = st.find(q => q.p.id === x.id); return y ? { ...x, ab: y.ab, K: y.K, gar: Math.min(x.brutto, (y.garJahr || 0) / 12), weg: y.weg, ein: y.ein, zul: y.zul, U: y.U, faktor: y.faktor } : { ...x, ab: gAb, K: 0, gar: x.brutto, weg: [], ein: [], zul: [] }; });
    const S = k => teile.reduce((a, x) => a + x[k], 0);
    // Kapital in jedem Alter bis maxAb, nach Beginn läuft es ab
    const kapVon = (x, t) => { const v = x.weg[t]; if (v != null) return v; const j = age + t - x.ab; if (x.p.typ === 'bav') return 0; if (x.p.typ === 'avd') { let K = x.rest; for (let q = 0; q < j; q++) K = Math.max(0, (K - (age + q < 200 ? x.jahr : 0)) * (1 + x.realR)); return K; } return pfad ? pfad.weg[Math.min(j, pfad.weg.length - 1)] * (KDep ? x.K / KDep : 1 / deps.length) : 0; };
    const kapital = Object.fromEntries(st.map(x => [x.p.id, Array.from({ length: N + 1 }, (_, t) => kapVon(x, t))])), weg = Array.from({ length: N + 1 }, (_, t) => st.reduce((a, x) => a + kapital[x.p.id][t], 0));
    return { netto: S('netto'), brutto: S('brutto'), steuer: S('steuer'), kv: S('kv'), sicher: teile.reduce((a, x) => a + (x.brutto ? x.netto * x.gar / x.brutto : 0), 0), teile, jahr, erster, ab: maxAb, H, age, n: maxAb - age, N, G, R, ende, lumps: lumps.map(l => ({ ...l, insDepot: !!potAb })), kapitalVon: kapital, weg, kapital: st.reduce((a, x) => a + x.K, 0), potAb, potN: n, T, i, r, rDep, KD, K1, hinein, einmal, wD, wDnetto: (wD - kapSt(wD)) / 12, kapSt, pfad, sh, Y0, eigen };
  }

  // ── Entnahme ──
  function jahresrenditen(plan, r, inf, ab, T, z, n) {
    const a = Array.from({ length: T }, (_, j) => (1 + r) * (z ? Math.exp(.16 * z[60 + j]) : 1) - 1);
    if (plan.boerse === 'crash') { const j = Math.max(0, Math.min(T - 1, plan.crashAlter - ab)); a[j] = -plan.crash / 100; }
    if (plan.boerse === 'schwach') for (let j = 0; j < Math.min(T, plan.schwachJahre); j++) a[j] = (1 + plan.schwachR / 100) / (1 + inf) * (z ? Math.exp(.16 * z[60 + j]) : 1) - 1;
    return a;
  }
  function entnehmen(K, plan, w, rs) {
    const weg = [K], raten = []; let leer = null;
    for (let j = 0; j < rs.length; j++) { const will = plan.art === 'prozent' ? K * plan.prozent / 100 : w, x = Math.min(K, will); if (leer === null && x < will * .98) leer = j; raten.push(x); K = Math.max(0, (K - x) * (1 + rs[j])); weg.push(K); }
    return { weg, raten, leer };
  }
  function entnahmeRate(K, plan, r, T) {
    if (plan.art === 'erhalten') return Math.max(0, K * r / (1 + r));
    if (plan.art === 'fest') return Math.min(K, plan.betrag * 12);
    if (plan.art === 'prozent') return K * plan.prozent / 100;
    return annuitaet(K, r, T);
  }
  function entnahme(c, plan, inf) {
    if (!c.KD) return null;
    const f = z => jahresrenditen(plan, c.r, inf / 100, c.potAb, c.T, z, c.potN), e = c.pfad, V = Z.map(z => entnehmen(c.K1, plan, c.wD, f(z))), [ku, ko] = beide(c.T + 1, i => V.map(v => v.weg[i]));
    let lo = 0, hi = c.K1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; entnehmen(c.K1, { art: 'fest' }, m, f()).leer === null ? lo = m : hi = m; }
    return { ...e, unten: glatt(ku), oben: glatt(ko), reicht: Math.round(V.filter(v => v.leer === null).length / V.length * 100), tragbar: lo / 12, leerAlter: e.leer === null ? null : c.potAb + e.leer };
  }

  // Schlecht, gut und Trefferquote über alle Verläufe
  function verlaeufe(s, plan, law, wunsch, basis) {
    const M = Z.map(z => rechne(s, plan, law, z, basis)), netto = M.map(x => x.netto), u = rang(netto, .1), o = rang(netto, .9);
    const alter = Array.from({ length: M[0].H - M[0].erster + 1 }, (_, k) => M[0].erster + k), [eu, eo] = beide(alter.length, k => M.map(m => m.jahr(alter[k], true).netto)), [ku, ko] = beide(M[0].N + 1, i => M.map(x => x.weg[i]));
    return { schlecht: u[0], gut: o[0], teileSchlecht: M[u[1]].teile, teileGut: M[o[1]].teile, treffer: Math.round(netto.filter(x => x >= wunsch).length / M.length * 100), unten: glatt(ku), oben: glatt(ko), je: Object.fromEntries(M[0].teile.map((x, k) => [x.id, quant(M.map(y => y.teile[k].brutto), .1)])), einUnten: eu, einOben: eo };
  }

  // Bisherige Rendite aus gleichmäßigen Beiträgen
  function bisher(beitrag, monate, stand) {
    if (!(beitrag > 0 && monate > 0 && stand > 0)) return null;
    const fv = r => { const i = (1 + r) ** (1 / 12) - 1; return Math.abs(i) < 1e-9 ? beitrag * monate : beitrag * ((1 + i) ** monate - 1) / i; };
    let lo = -.6, hi = 1; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; fv(m) < stand ? lo = m : hi = m; } return lo * 100;
  }
  return { rechne, entnahme, verlaeufe, bisher, rendite, gesamt, grenzen, rentenart, est, PUNKT, ENTGELT, GRENZE };
})();
if (typeof module !== 'undefined') module.exports = Rechnung;
