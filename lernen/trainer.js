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
        return { q: `A${P(A)} und B${P(B)}. Berechne den Vektor AB.`, felder: D.slice(0, n), soll: r,
          weg: ["Merke: Ende minus Anfang, also B − A.", ...r.map((x, i) => `${D[i]}: ${N(B[i])} − ${K(A[i])} = ${N(x)}`), `AB = ${P(r)}`] }; } },
    { id: "laenge", fach: "mathe", name: "Länge und Abstand", stufen: ["Länge in 2D", "Länge in 3D", "Abstand zweier Punkte"],
      neu(lv) { const { v, l } = tripel(lv === 1 ? 2 : 3); let q, weg = [];
        if (lv < 3) q = `Wie lang ist der Vektor ${P(v)}?`;
        else { const A = punkt(3, -6, 6), B = A.map((a, i) => a + v[i]); q = `Abstand der Punkte A${P(A)} und B${P(B)}?`; weg.push(`Erst AB = B − A = ${P(v)}`); }
        weg.push("Jede Zahl quadrieren (Minus wird dabei Plus), addieren, Wurzel ziehen.",
          `√(${v.map(x => K(x) + "²").join(" + ")}) = √(${v.map(x => x * x).join(" + ")}) = √${l * l} = ${l}`);
        return { q, felder: ["Länge"], soll: [l], weg }; } },
    { id: "skalar", fach: "mathe", name: "Skalarprodukt und rechter Winkel", stufen: ["Ausrechnen in 2D", "Ausrechnen in 3D", "t für rechten Winkel"],
      neu(lv) {
        if (lv < 3) { const n = lv + 1, a = punkt(n, lv === 1 ? 0 : -6, 6), b = punkt(n, lv === 1 ? 0 : -6, 6), p = a.map((x, i) => x * b[i]), s = p.reduce((x, y) => x + y, 0);
          return { q: `a = ${P(a)}, b = ${P(b)}. Berechne a ∘ b.`, felder: ["a ∘ b"], soll: [s],
            weg: ["Oben mal oben, Mitte mal Mitte, unten mal unten. Dann alles addieren.", `${a.map((x, i) => K(x) + "·" + K(b[i])).join(" + ")}`, `= ${p.map(K).join(" + ")} = ${N(s)}`] }; }
        const t = nz(-6, 6), ay = nz(-4, 4), by = 1 * w([1, -1, 2, -2]), az = nz(-4, 4), bz = nz(-4, 4);
        // ax·bx so wählen, dass die Summe 0 wird
        const rest = ay * t + az * bz, a = [1, t, az], b = [-(ay * t + az * bz), ay, bz];
        return { q: `a = (1|t|${N(az)}), b = (${N(b[0])}|${N(ay)}|${N(bz)}). Für welches t stehen a und b senkrecht aufeinander?`, felder: ["t"], soll: [t],
          weg: ["Senkrecht heißt: a ∘ b = 0.", `1·${K(b[0])} + t·${K(ay)} + ${K(az)}·${K(bz)} = 0`, `${N(ay)}·t = ${N(-(b[0] + az * bz))}`, `t = ${N(t)}`] }; } },
    { id: "mitte", fach: "mathe", name: "Mittelpunkt", stufen: ["2D", "3D mit Minus", "Endpunkt gesucht"],
      neu(lv) { const n = lv === 1 ? 2 : 3, M = punkt(n, lv === 1 ? 1 : -6, 6), d = punkt(n, lv === 1 ? 0 : -5, lv === 1 ? 1 : 5), A = M.map((m, i) => m - d[i]), B = M.map((m, i) => m + d[i]);
        if (lv < 3) return { q: `Mittelpunkt von A${P(A)} und B${P(B)}?`, felder: D.slice(0, n), soll: M,
          weg: ["Zeile für Zeile addieren und durch 2 teilen.", ...M.map((m, i) => `${D[i]}: (${N(A[i])} + ${K(B[i])}) : 2 = ${N(m)}`)] };
        return { q: `M${P(M)} ist der Mittelpunkt von A und B. A${P(A)}. Wo liegt B?`, felder: D, soll: B,
          weg: ["Von A nach M ist es genauso weit wie von M nach B. Also B = 2·M − A.", ...B.map((b, i) => `${D[i]}: 2·${K(M[i])} − ${K(A[i])} = ${N(b)}`)] }; } },
    { id: "ableit", fach: "mathe", name: "Ableiten", stufen: ["Potenzregel", "f'(x) an einer Stelle", "Extremstelle finden"],
      neu(lv) {
        if (lv === 1) { const a = z(2, 9) * w([1, 1, -1]), n = z(2, 6);
          return { q: `f(x) = ${glied(a, n, true)}. Bestimme f'(x).`, felder: ["Zahl davor", "Hochzahl"], soll: [a * n, n - 1],
            weg: ["Hochzahl nach vorne multiplizieren, dann Hochzahl um 1 kleiner.", `${N(a)} · ${n} = ${N(a * n)}, neue Hochzahl ${n} − 1 = ${n - 1}`, `f'(x) = ${glied(a * n, n - 1, true)}`] }; }
        if (lv === 2) { const a = nz(-4, 4), b = nz(-6, 6), c = z(-9, 9), x = nz(-3, 3), r = 3 * a * x * x + b;
          return { q: `f(x) = ${glied(a, 3, true)}${glied(b, 1)}${c ? glied(c, 0) : ""}. Berechne f'(${N(x)}).`, felder: [`f'(${N(x)})`], soll: [r],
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
          weg: ["Ist = Kapazität · Grad : 100.", `${kap} · ${pz} : 100 = ${N(ist)} Stunden`] }; } }
  ];
  const lies = s => { const t = String(s).trim().replace(/[−–]/g, "-").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN; };
  g.TRAINER = { themen: T, lies, zahl: N };
})(typeof window === "undefined" ? global : window);
