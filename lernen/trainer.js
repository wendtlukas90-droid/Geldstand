// Rechentrainer: immer neue Zahlen, von leicht nach schwer. Jeder Generator liefert Aufgabe, Felder, Lösung und Rechenweg.
(function (g) {
  const z = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const nz = (a, b) => { let x = 0; while (!x) x = z(a, b); return x; };
  const w = a => a[z(0, a.length - 1)];
  const N = x => String(Math.round(x * 100) / 100).replace(".", ",").replace("-", "−");
  const K = x => x < 0 ? "(" + N(x) + ")" : N(x);                       // negative Zahl in Klammern
  const P = v => "(" + v.map(N).join("|") + ")";
  const D = ["x", "y", "z"];
  const punkt = (n, a, b) => Array.from({ length: n }, () => z(a, b));
  const T2 = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]];
  const T3 = [[1, 2, 2, 3], [2, 3, 6, 7], [4, 4, 7, 9], [2, 6, 9, 11], [2, 4, 4, 6]];
  const mitVz = v => v.map(x => x * w([1, -1]));
  const misch = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = z(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tripel = n => { const t = w(n === 2 ? T2 : T3); return { v: mitVz(misch(t.slice(0, n))), l: t[n] }; };
  const glied = (a, n, erst) => { const s = a < 0 ? (erst ? "−" : " − ") : (erst ? "" : " + "), b = Math.abs(a), k = b === 1 && n > 0 ? "" : N(b); return s + k + (n === 0 ? "" : "x" + (n === 1 ? "" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[n])); };

  const T = [
    { id: "vek", fach: "mathe", name: "Vektor von A nach B", stufen: ["2D, positive Zahlen", "3D", "3D mit Minus"],
      neu(lv) { const n = lv === 1 ? 2 : 3, lo = lv === 3 ? -9 : 0, A = punkt(n, lo, 9), B = punkt(n, lo, 9);
        const r = B.map((b, i) => b - A[i]);
        return { q: `A${P(A)} und B${P(B)}. Berechne den Vektor AB.`, felder: D.slice(0, n), soll: r, falle: [[r.map(x => -x), "Du hast Anfang minus Ende gerechnet. Es ist Ende minus Anfang: B − A."], [B.map((b, i) => b + A[i]), "Du hast addiert. Für den Weg von A nach B wird abgezogen."]],
          weg: ["Merke: Ende minus Anfang, also B − A.", ...r.map((x, i) => `${D[i]}: ${N(B[i])} − ${K(A[i])} = ${N(x)}`), `AB = ${P(r)}`] }; } },
    { id: "laenge", fach: "mathe", name: "Länge und Abstand", stufen: ["Länge in 2D", "Länge in 3D", "Abstand zweier Punkte"],
      neu(lv) { const { v, l } = tripel(lv === 1 ? 2 : 3); let q, weg = [];
        if (lv < 3) q = `Wie lang ist der Vektor ${P(v)}?`;
        else { const A = punkt(3, -6, 6), B = A.map((a, i) => a + v[i]); q = `Abstand der Punkte A${P(A)} und B${P(B)}?`; weg.push(`Erst AB = B − A = ${P(v)}`); }
        weg.push("Jede Zahl quadrieren (Minus wird dabei Plus), addieren, Wurzel ziehen.",
          `√(${v.map(x => K(x) + "²").join(" + ")}) = √(${v.map(x => x * x).join(" + ")}) = √${l * l} = ${l}`);
        return { q, felder: ["Länge"], soll: [l], weg, falle: [[[l * l], "Fast: Du hast die Wurzel vergessen."], [[v.reduce((a, x) => a + Math.abs(x), 0)], "Du hast die Zahlen nur addiert. Erst jede quadrieren, dann Wurzel."]] }; } },
    { id: "skalar", fach: "mathe", name: "Skalarprodukt und rechter Winkel", stufen: ["Ausrechnen in 2D", "Ausrechnen in 3D", "t für rechten Winkel"],
      neu(lv) {
        if (lv < 3) { const n = lv + 1, a = punkt(n, lv === 1 ? 0 : -6, 6), b = punkt(n, lv === 1 ? 0 : -6, 6), p = a.map((x, i) => x * b[i]), s = p.reduce((x, y) => x + y, 0);
          return { q: `a = ${P(a)}, b = ${P(b)}. Berechne a ∘ b.`, felder: ["a ∘ b"], soll: [s], falle: [[[p.reduce((x, y) => x + Math.abs(y), 0)], "Prüf die Vorzeichen: Plus mal Minus gibt Minus."]],
            weg: ["Oben mal oben, Mitte mal Mitte, unten mal unten. Dann alles addieren.", `${a.map((x, i) => K(x) + "·" + K(b[i])).join(" + ")}`, `= ${p.map(K).join(" + ")} = ${N(s)}`] }; }
        const t = nz(-6, 6), ay = nz(-4, 4), by = 1 * w([1, -1, 2, -2]), az = nz(-4, 4), bz = nz(-4, 4);
        // ax·bx so wählen, dass die Summe 0 wird
        const rest = ay * t + az * bz, a = [1, t, az], b = [-(ay * t + az * bz), ay, bz];
        return { q: `a = (1|t|${N(az)}), b = (${N(b[0])}|${N(ay)}|${N(bz)}). Für welches t stehen a und b senkrecht aufeinander?`, felder: ["t"], soll: [t], falle: [[[-t], "Nur das Vorzeichen stimmt nicht. Beim Rüberbringen dreht es sich um."]],
          weg: ["Senkrecht heißt: a ∘ b = 0.", `1·${K(b[0])} + t·${K(ay)} + ${K(az)}·${K(bz)} = 0`, `${N(ay)}·t = ${N(-(b[0] + az * bz))}`, `t = ${N(t)}`] }; } },
    { id: "mitte", fach: "mathe", name: "Mittelpunkt", stufen: ["2D", "3D mit Minus", "Endpunkt gesucht"],
      neu(lv) { const n = lv === 1 ? 2 : 3, M = punkt(n, lv === 1 ? 1 : -6, 6), d = punkt(n, lv === 1 ? 0 : -5, lv === 1 ? 1 : 5), A = M.map((m, i) => m - d[i]), B = M.map((m, i) => m + d[i]);
        if (lv < 3) return { q: `Mittelpunkt von A${P(A)} und B${P(B)}?`, felder: D.slice(0, n), soll: M, falle: [[M.map(x => 2 * x), "Fast: Du musst noch durch 2 teilen."], [d, "Du hast abgezogen. Beim Mittelpunkt wird addiert und halbiert."]],
          weg: ["Zeile für Zeile addieren und durch 2 teilen.", ...M.map((m, i) => `${D[i]}: (${N(A[i])} + ${K(B[i])}) : 2 = ${N(m)}`)] };
        return { q: `M${P(M)} ist der Mittelpunkt von A und B. A${P(A)}. Wo liegt B?`, felder: D, soll: B,
          weg: ["Von A nach M ist es genauso weit wie von M nach B. Also B = 2·M − A.", ...B.map((b, i) => `${D[i]}: 2·${K(M[i])} − ${K(A[i])} = ${N(b)}`)] }; } },
    { id: "vielfach", fach: "mathe", name: "Parallel: das Vielfache", stufen: ["k finden", "k mit Minus", "Fehlende Zahl"],
      neu(lv) { const u = Array.from({ length: 3 }, () => lv === 1 ? z(1, 5) : nz(-5, 5)), k = lv === 1 ? z(2, 5) : -z(2, 5) * (lv === 3 ? w([1, -1]) : 1), v = u.map(x => k * x);
        if (lv < 3) return { q: `u = ${P(u)} und v = ${P(v)}. Mit welcher Zahl k gilt v = k · u?`, felder: ["k"], soll: [k], falle: [[[1 / k], "Andersrum: v geteilt durch u, nicht u durch v."]],
          weg: ["Oben teilen: v oben durch u oben. Dann mit den anderen Zeilen prüfen.", ...u.map((x, i) => `${N(v[i])} : ${K(x)} = ${N(k)}`), "Überall dasselbe k, also parallel."] };
        return { q: `u = ${P(u)}, v = (${N(v[0])}|${N(v[1])}|a). Für welches a sind u und v parallel?`, felder: ["a"], soll: [v[2]], falle: [[[u[2]], "u musst du noch mit k malnehmen."]],
          weg: ["Erst k aus der ersten Zeile holen.", `k = ${N(v[0])} : ${K(u[0])} = ${N(k)}`, `a = ${N(k)} · ${K(u[2])} = ${N(v[2])}`] }; } },
    { id: "gerade", fach: "mathe", name: "Punkte auf der Geraden", stufen: ["t einsetzen in 2D", "t einsetzen in 3D", "Punktprobe: t finden"],
      neu(lv) { const n = lv === 1 ? 2 : 3, a = punkt(n, lv === 1 ? 0 : -6, 6), u = Array.from({ length: n }, () => lv === 1 ? z(1, 4) : nz(-4, 4)), t = lv === 1 ? z(2, 5) : nz(-5, 5), X = a.map((x, i) => x + t * u[i]);
        const g = `g: x = ${P(a)} + t · ${P(u)}`;
        if (lv < 3) return { q: `${g}. Welcher Punkt gehört zu t = ${N(t)}?`, felder: D.slice(0, n), soll: X, falle: [[u.map(x => t * x), "Du hast den Stützvektor vergessen. Der kommt noch dazu."]],
          weg: ["t mit dem Richtungsvektor malnehmen, dann den Stützvektor dazu.", ...X.map((x, i) => `${D[i]}: ${N(a[i])} + ${K(t)}·${K(u[i])} = ${N(x)}`)] };
        return { q: `${g}. Der Punkt P${P(X)} liegt auf g. Bei welchem t?`, felder: ["t"], soll: [t], falle: [[[-t], "Vorzeichen: Stützvektor vom Punkt abziehen, nicht andersrum."]],
          weg: ["Punkt gleich Gerade setzen und eine Zeile nach t auflösen.", `${N(X[0])} = ${N(a[0])} + t·${K(u[0])}`, `t = (${N(X[0])} − ${K(a[0])}) : ${K(u[0])} = ${N(t)}`, "Die anderen Zeilen müssen dasselbe t geben. Sonst liegt P nicht auf g."] }; } },
    { id: "ebene", fach: "mathe", name: "Ebene und Durchstoßpunkt", stufen: ["d berechnen", "Liegt P in E?", "Gerade trifft Ebene"],
      neu(lv) { const n = Array.from({ length: 3 }, () => lv === 1 ? z(1, 5) : nz(-4, 4)), mal = v => n.reduce((s, x, i) => s + x * v[i], 0), E = d => `E: ${glied(n[0], 1, true)}${glied(n[1], 1).replace("x", "y")}${glied(n[2], 1).replace("x", "z")} = ${N(d)}`;
        const reihe = v => n.map((x, i) => `${K(x)}·${K(v[i])}`).join(" + ");
        if (lv === 1) { const A = punkt(3, 0, 6), d = mal(A); return { q: `Die Ebene hat den Normalenvektor n = ${P(n)} und geht durch A${P(A)}. E: n ∘ x = d. Wie groß ist d?`, felder: ["d"], soll: [d],
          weg: ["A in die linke Seite einsetzen: d = n ∘ A.", `d = ${reihe(A)} = ${N(d)}`] }; }
        if (lv === 2) { const Q = punkt(3, -5, 5), d = mal(Q) + w([0, nz(-6, 6)]), l = mal(Q);
          return { q: `${E(d)}. Setz P${P(Q)} ein. Welche Zahl kommt links raus?`, felder: ["links"], soll: [l],
            weg: ["Für x, y, z die Zahlen von P einsetzen.", `${reihe(Q)} = ${N(l)}`, l === d ? `Gleich ${N(d)}, also liegt P in E.` : `Nicht ${N(d)}, also liegt P nicht in E.`] }; }
        let u; do u = Array.from({ length: 3 }, () => z(-3, 3)); while (!mal(u));
        const a = punkt(3, -4, 4), t = nz(-4, 4), S = a.map((x, i) => x + t * u[i]), d = mal(S);
        return { q: `g: x = ${P(a)} + t · ${P(u)}, ${E(d)}. Bei welchem t stößt g durch E?`, felder: ["t"], soll: [t], falle: [[[-t], "Vorzeichen beim Umstellen prüfen."]],
          weg: ["Jede Zeile der Geraden in die Ebene einsetzen.", a.map((x, i) => `${K(n[i])}·(${N(x)} ${u[i] < 0 ? "−" : "+"} ${N(Math.abs(u[i]))}t)`).join(" + ") + ` = ${N(d)}`, `Zusammenfassen: ${N(mal(a))} ${mal(u) < 0 ? "−" : "+"} ${N(Math.abs(mal(u)))}t = ${N(d)}`, `t = ${N(t)}, Durchstoßpunkt S${P(S)}`] }; } },
    { id: "ableit", fach: "mathe", name: "Ableiten", stufen: ["Potenzregel", "f'(x) an einer Stelle", "Extremstelle finden"],
      neu(lv) {
        if (lv === 1) { const a = z(2, 9) * w([1, 1, -1]), n = z(2, 6);
          return { q: `f(x) = ${glied(a, n, true)}. Bestimme f'(x).`, felder: ["Zahl davor", "Hochzahl"], soll: [a * n, n - 1], falle: [[[a * n, n], "Die Hochzahl muss noch um 1 kleiner werden."], [[a, n - 1], "Die alte Hochzahl muss noch vorne dranmultipliziert werden."]],
            weg: ["Hochzahl nach vorne multiplizieren, dann Hochzahl um 1 kleiner.", `${N(a)} · ${n} = ${N(a * n)}, neue Hochzahl ${n} − 1 = ${n - 1}`, `f'(x) = ${glied(a * n, n - 1, true)}`] }; }
        if (lv === 2) { const a = nz(-4, 4), b = nz(-6, 6), c = z(-9, 9), x = nz(-3, 3), r = 3 * a * x * x + b;
          return { q: `f(x) = ${glied(a, 3, true)}${glied(b, 1)}${c ? glied(c, 0) : ""}. Berechne f'(${N(x)}).`, felder: [`f'(${N(x)})`], soll: [r], falle: [[[a * x * x * x + b * x + c], "Du hast f(x) ausgerechnet. Erst ableiten, dann einsetzen."]],
            weg: ["Erst ableiten, dann einsetzen. Die Zahl ohne x fällt weg.", `f'(x) = ${glied(3 * a, 2, true)}${glied(b, 0)}`, `f'(${N(x)}) = ${K(3 * a)}·${K(x)}² + ${K(b)} = ${N(r)}`] }; }
        const a = nz(-3, 3), x = nz(-5, 5), b = -2 * a * x, c = z(-9, 9);
        return { q: `f(x) = ${glied(a, 2, true)}${glied(b, 1)}${c ? glied(c, 0) : ""}. An welcher Stelle x ist der Extrempunkt?`, felder: ["x"], soll: [x],
          weg: ["Beim Extrempunkt ist die Steigung null: f'(x) = 0.", `f'(x) = ${glied(2 * a, 1, true)}${glied(b, 0)}`, `${N(2 * a)}·x = ${N(-b)}`, `x = ${N(x)} (${a > 0 ? "Tiefpunkt, weil die Parabel nach oben offen ist" : "Hochpunkt, weil die Parabel nach unten offen ist"})`] }; } },
    { id: "db", fach: "vbr", name: "Deckungsbeitrag", stufen: ["DB je Stück", "Gewinn", "Gewinnschwelle"],
      neu(lv) { const kv = z(3, 20), db = w([2, 4, 5, 8, 10]), p = kv + db;
        if (lv === 1) return { q: `Preis ${p} €, variable Kosten ${kv} € je Stück. Deckungsbeitrag je Stück?`, felder: ["DB in €"], soll: [db], weg: ["DB je Stück = Preis − variable Kosten.", `${p} − ${kv} = ${db} €`] };
        const x0 = z(2, 20) * 500, kf = db * x0;
        if (lv === 2) { const x = x0 + w([-1000, -500, 500, 1000, 2000]), menge = Math.max(500, x), gw = db * menge - kf;
          return { q: `Preis ${p} €, variable Kosten ${kv} €, Menge ${menge} Stück, Fixkosten ${kf} €. Gewinn (Verlust mit Minus)?`, felder: ["Gewinn in €"], soll: [gw],
            weg: [`DB je Stück: ${p} − ${kv} = ${db} €`, `DB gesamt: ${db} · ${menge} = ${db * menge} €`, `Gewinn: ${db * menge} − ${kf} = ${N(gw)} €`] }; }
        return { q: `Preis ${p} €, variable Kosten ${kv} €, Fixkosten ${kf} €. Ab wie vielen Stück sind alle Kosten gedeckt?`, felder: ["Stück"], soll: [x0],
          weg: ["Gewinnschwelle: Fixkosten : DB je Stück.", `DB je Stück: ${p} − ${kv} = ${db} €`, `${kf} : ${db} = ${x0} Stück`] }; } },
    { id: "bg", fach: "vbr", name: "Beschäftigungsgrad", stufen: ["Glatte Zahlen", "Beliebige Kapazität", "Ist-Leistung gesucht"],
      neu(lv) { const kap = lv === 1 ? w([100, 200, 500, 1000]) : z(3, 30) * 40, pz = z(8, 19) * 5, ist = kap * pz / 100;
        if (lv < 3) return { q: `Kapazität ${kap} Stunden, gearbeitet ${N(ist)} Stunden. Beschäftigungsgrad in %?`, felder: ["%"], soll: [pz],
          weg: ["Ist durch Kapazität, mal 100.", `${N(ist)} : ${kap} · 100 = ${pz} %`] };
        return { q: `Kapazität ${kap} Stunden, Beschäftigungsgrad ${pz} %. Wie viele Stunden wurde gearbeitet?`, felder: ["Stunden"], soll: [ist],
          weg: ["Ist = Kapazität · Grad : 100.", `${kap} · ${pz} : 100 = ${N(ist)} Stunden`] }; } },
    { id: "vk", fach: "vbr", name: "Verkaufspreis", stufen: ["Barpreis mit Gewinn", "Mit Skonto", "Mit Skonto und Rabatt"],
      neu(lv) { const E = x => Math.round(x * 100) / 100, sk = z(2, 40) * 50, g = w([4, 5, 8, 10, 20]), bvp = E(sk * (100 + g) / 100);
        if (lv === 1) return { q: `Selbstkosten ${sk} €, Gewinnzuschlag ${g} %. Barverkaufspreis?`, felder: ["€"], soll: [bvp], weg: ["Gewinn kommt auf die Selbstkosten drauf.", `${sk} · ${N((100 + g) / 100)} = ${N(bvp)} €`] };
        const s = w([2, 3]), zvp = E(bvp * 100 / (100 - s));
        if (lv === 2) return { q: `Barverkaufspreis ${N(bvp)} €, Skonto ${s} %. Zielverkaufspreis? (auf Cent)`, felder: ["€"], soll: [zvp], falle: [[[E(bvp * (100 + s) / 100)], "Skonto wird im Hundert gerechnet: teilen, nicht draufschlagen."]],
          weg: [`Der Barpreis sind ${100 - s} % vom Zielpreis.`, `${N(bvp)} : ${N((100 - s) / 100)} = ${N(zvp)} €`] };
        const r = w([5, 10, 20]), lvp = E(zvp * 100 / (100 - r));
        return { q: `Selbstkosten ${sk} €, Gewinn ${g} %, Skonto ${s} %, Rabatt ${r} %. Listenpreis netto? (nach jedem Schritt auf Cent)`, felder: ["€"], soll: [lvp],
          weg: [`Barpreis: ${sk} · ${N((100 + g) / 100)} = ${N(bvp)} €`, `Zielpreis: ${N(bvp)} : ${N((100 - s) / 100)} = ${N(zvp)} €`, `Listenpreis: ${N(zvp)} : ${N((100 - r) / 100)} = ${N(lvp)} €`] }; } },
    { id: "zs", fach: "vbr", name: "Zuschlagssätze", stufen: ["MGK-Satz", "FGK-Satz", "Selbstkosten"],
      neu(lv) { const fm = z(2, 20) * 1000, fl = z(2, 20) * 1000, m = w([5, 8, 10, 20, 50]), f = w([80, 100, 120, 150, 200]), mgk = fm * m / 100, fgk = fl * f / 100;
        if (lv === 1) return { q: `Fertigungsmaterial ${fm} €, Materialgemeinkosten ${mgk} €. MGK-Zuschlagssatz in %?`, felder: ["%"], soll: [m], weg: ["Gemeinkosten durch Grundlage, mal 100.", `${mgk} : ${fm} · 100 = ${m} %`] };
        if (lv === 2) return { q: `Fertigungslöhne ${fl} €, Fertigungsgemeinkosten ${fgk} €. FGK-Zuschlagssatz in %?`, felder: ["%"], soll: [f], weg: ["FGK bezieht sich auf die Fertigungslöhne.", `${fgk} : ${fl} · 100 = ${f} %`] };
        const hk = fm + mgk + fl + fgk, vv = w([10, 15, 20]), skk = Math.round(hk * (100 + vv)) / 100;
        return { q: `FM ${fm} €, MGK ${m} %, FL ${fl} €, FGK ${f} %, Verwaltung und Vertrieb zusammen ${vv} %. Selbstkosten?`, felder: ["€"], soll: [skk],
          weg: [`Materialkosten: ${fm} + ${mgk} = ${fm + mgk} €`, `Fertigungskosten: ${fl} + ${fgk} = ${fl + fgk} €`, `Herstellkosten: ${hk} €`, `Selbstkosten: ${hk} · ${N((100 + vv) / 100)} = ${N(skk)} €`] }; } },
    { id: "kz", fach: "vbr", name: "Finanzkennzahlen", stufen: ["EK-Quote", "Liquidität", "Leverage"],
      neu(lv) { if (lv === 1) { const gk = z(2, 20) * 100000, q = w([20, 25, 30, 40, 50, 60]), ek = gk * q / 100;
          return { q: `Eigenkapital ${ek} €, Gesamtkapital ${gk} €. Eigenkapitalquote in %?`, felder: ["%"], soll: [q], weg: ["EK durch Gesamtkapital, mal 100.", `${ek} : ${gk} · 100 = ${q} %`] }; }
        if (lv === 2) { const kv = z(2, 20) * 10000, a = w([10, 20, 30]), b = w([60, 80, 100]), fm = kv * a / 100, fo = kv * b / 100;
          return { q: `Flüssige Mittel ${fm} €, kurzfristige Forderungen ${fo} €, kurzfristige Verbindlichkeiten ${kv} €. Liquidität 2. Grades in %?`, felder: ["%"], soll: [a + b], falle: [[[a], "Das ist Liquidität 1. Grades. Forderungen gehören dazu."]],
            weg: ["(Flüssige Mittel + Forderungen) durch kurzfristige Schulden, mal 100.", `(${fm} + ${fo}) : ${kv} · 100 = ${a + b} %`] }; }
        const ek = w([20000, 25000, 40000, 50000]), fk = 100000 - ek, i = w([6, 8, 9, 14]), e = w([10000, 12000, 15000]), zi = fk * i / 100, r = Math.round((e - zi) / ek * 10000) / 100;
        return { q: `EK ${ek} €, FK ${fk} € zu ${i} %, Ertrag vor Zinsen ${e} €. EK-Rentabilität in %? (auf 2 Stellen, Verlust mit Minus)`, felder: ["%"], soll: [r],
          weg: [`Zinsen: ${fk} · ${i} % = ${N(zi)} €`, `Gewinn: ${e} − ${N(zi)} = ${N(e - zi)} €`, `EK-Rentabilität: ${N(e - zi)} : ${ek} · 100 = ${N(r)} %`] }; } },
    { id: "mat", fach: "vbr", name: "Material und Einkauf", stufen: ["Meldebestand", "Einstandspreis", "Optimale Bestellmenge"],
      neu(lv) { if (lv === 1) { const r = z(2, 20) * 100, t = z(2, 40) * 10, l = z(2, 10), m = r + l * t;
          return { q: `Eiserne Reserve ${r} Stück, Tagesverbrauch ${t} Stück, Lieferzeit ${l} Tage. Meldebestand?`, felder: ["Stück"], soll: [m], weg: ["Reserve + Lieferzeit · Tagesverbrauch.", `${r} + ${l} · ${t} = ${m} Stück`] }; }
        if (lv === 2) { const li = z(2, 40) * 500, ra = w([5, 10, 20]), sk = w([2, 3]), tr = z(1, 20) * 25, ziel = li * (100 - ra) / 100, bar = Math.round(ziel * (100 - sk)) / 100, e = Math.round((bar + tr) * 100) / 100;
          return { q: `Listenpreis ${li} €, Rabatt ${ra} %, Skonto ${sk} %, Transport ${tr} €. Einstandspreis?`, felder: ["€"], soll: [e], falle: [[[Math.round((li * (100 - ra - sk) / 100 + tr) * 100) / 100], "Skonto vom Zieleinkaufspreis rechnen, nicht vom Listenpreis."]],
            weg: [`Zielpreis: ${li} − ${ra} % = ${N(ziel)} €`, `Barpreis: ${N(ziel)} − ${sk} % = ${N(bar)} €`, `Einstand: ${N(bar)} + ${tr} = ${N(e)} €`] }; }
        let x, pr, sa, bk, jb; do { x = w([200, 300, 400, 500, 600, 800, 1000]); pr = w([2, 4, 5, 8]); sa = w([10, 20]); bk = w([50, 100, 200]); jb = x * x * pr * sa / (200 * bk); } while (!Number.isInteger(jb));
        return { q: `Jahresbedarf ${jb} Stück, Bestellkosten ${bk} €, Preis ${pr} €, Lagerkostensatz ${sa} %. Optimale Bestellmenge?`, felder: ["Stück"], soll: [x],
          weg: ["Wurzel aus (200 · Bedarf · Bestellkosten) : (Preis · Satz).", `200 · ${jb} · ${bk} = ${200 * jb * bk}`, `${200 * jb * bk} : (${pr} · ${sa}) = ${x * x}`, `√${x * x} = ${x} Stück`] }; } }
  ];
  const lies = s => { const t = String(s).trim().replace(/[−–]/g, "-").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN; };
  const F = {
    vek: [["Vektor AB", "B − A (Ende minus Anfang)"]], laenge: [["Länge", "√(x² + y² + z²)"], ["Abstand", "Länge von AB"]],
    skalar: [["a ∘ b", "a₁b₁ + a₂b₂ + a₃b₃"], ["senkrecht", "a ∘ b = 0"]], mitte: [["Mitte", "(A + B) : 2"]],
    vielfach: [["parallel", "v = k · u"]], gerade: [["Gerade", "x = a + t · u"], ["Punktprobe", "P = a + t · u, überall dasselbe t?"]],
    ebene: [["Ebene", "n ∘ x = d"], ["Durchstoß", "g in E einsetzen, t lösen"]],
    ableit: [["Potenz", "a·xⁿ → a·n·xⁿ⁻¹"], ["Zahl ohne x", "fällt weg"], ["Extrema", "f'(x) = 0"]],
    db: [["DB/Stück", "p − kv"], ["Gewinn", "DB·x − Kf"], ["Schwelle", "Kf : DB"]], bg: [["Grad", "Ist : Kapazität · 100"]],
    vk: [["Barpreis", "SK + Gewinn"], ["Zielpreis", "BVP : (1 − Skonto)"], ["Listenpreis", "ZVP : (1 − Rabatt)"]], zs: [["MGK %", "MGK : FM · 100"], ["FGK %", "FGK : FL · 100"]], mat: [["Meldebestand", "Reserve + Lieferzeit · Verbrauch"], ["Einstand", "Liste − Rabatt − Skonto + Bezug"], ["opt. Menge", "√(200·JB·Bk : (Preis·Satz))"]], kz: [["EK-Quote", "EK : GK · 100"], ["Liquidität 2", "(Kasse + Ford.) : kfr. Verb. · 100"], ["EK-Rent.", "Gewinn : EK · 100"]] };
  g.TRAINER = { themen: T, formeln: F, lies, zahl: N };
})(typeof window === "undefined" ? global : window);
