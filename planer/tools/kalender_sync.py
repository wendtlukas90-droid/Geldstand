#!/usr/bin/env python3
"""E/L Planer – Kalender-Helfer.

Trägt ausgewählte Termine (z. B. aus Google Kalender) in den E/L Planer ein.
Aufruf:  python3 kalender_sync.py <Helfer-Schlüssel> termine.json [--tage 14] [--leeren]
         (--leeren: wirklich keine Termine -> alte Helfer-Termine entfernen)

termine.json ist eine Liste:
  [{"id": "abc123", "title": "Arbeit", "date": "2026-12-22", "time": "08:00", "end": "16:30", "note": ""}]
Ganztägige Termine ohne time/end. Termine, die beim letzten Lauf drin waren und jetzt
fehlen (ab heute bis zum Ende des Zeitraums), werden im Planer wieder ausgeblendet.
Nur Python-Standardbibliothek, keine Installation nötig.
"""
import json, os, re, sys, time, datetime, urllib.request, urllib.error, urllib.parse

API_KEY = "AIzaSyAeeLXtWgyvLMfTsOEWdW7sCGDTNqrouls"   # öffentliche Web-Konfiguration
PROJECT = "el-planer"
EMU = os.environ.get("EL_EMU")  # nur für Tests: Firebase-Emulator
if EMU:
    PROJECT = "demo-el"
    AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x"
    BASE = "http://127.0.0.1:8085/v1/projects/%s/databases/(default)/documents" % PROJECT
else:
    AUTH = "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + API_KEY
    BASE = "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents" % PROJECT

def req(method, url, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    if token:
        r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r, timeout=30) as res:
            return res.status, json.loads(res.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b"{}")
        except Exception: return e.code, {}

def val(v):
    if isinstance(v, bool): return {"booleanValue": v}
    if isinstance(v, int): return {"integerValue": str(v)}
    if isinstance(v, list): return {"arrayValue": {"values": [val(x) for x in v]}}
    return {"stringValue": str(v)}

def unval(f):
    if "stringValue" in f: return f["stringValue"]
    if "integerValue" in f: return int(f["integerValue"])
    if "booleanValue" in f: return f["booleanValue"]
    if "arrayValue" in f: return [unval(x) for x in f["arrayValue"].get("values", [])]
    return None

def patch(path, fields, token, mask=None, exists=None):
    q = []
    for m in (mask or []): q.append(("updateMask.fieldPaths", m))
    if exists is not None: q.append(("currentDocument.exists", "true" if exists else "false"))
    url = BASE + "/" + path + ("?" + urllib.parse.urlencode(q) if q else "")
    return req("PATCH", url, {"fields": {k: val(v) for k, v in fields.items()}}, token)

def today():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("Europe/Berlin")).date()
    except Exception:
        return datetime.date.today()

def zeit(v):
    """'9:00', '09:00:00' oder '2026-12-22T09:00:00+01:00' -> '09:00'; ganztägig/unbrauchbar -> ''."""
    s = str(v or "").strip()
    if "T" in s: s = s.split("T", 1)[1]
    m = re.match(r"^(\d{1,2})[:.](\d{2})", s)
    if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59: return ""
    return "%02d:%s" % (int(m.group(1)), m.group(2))

def main():
    args = sys.argv[1:]
    flags = [a for a in args if a == "--leeren"]
    args = [a for a in args if a != "--leeren"]
    tage = 14
    if "--tage" in args:
        i = args.index("--tage"); tage = int(args[i + 1]); del args[i:i + 2]
    if len(args) != 2:
        print(__doc__); sys.exit(2)
    key, path = args
    events = json.load(sys.stdin if path == "-" else open(path, encoding="utf-8"))
    if not isinstance(events, list):
        sys.exit("termine.json muss eine Liste sein.")

    st, auth = req("POST", AUTH, {"returnSecureToken": True})
    if st != 200: sys.exit("Anmeldung fehlgeschlagen (%s): %s" % (st, auth))
    tok = auth["idToken"]

    st, h = req("GET", BASE + "/helpers/" + key, token=tok)
    if st != 200: sys.exit("Helfer-Schlüssel ungültig oder ausgeschaltet (%s)." % st)
    h = {k: unval(v) for k, v in h.get("fields", {}).items()}
    cid, role, owner = h["cid"], h["role"], h.get("uid", "")
    old = h.get("ids") or []

    t0 = today(); t1 = t0 + datetime.timedelta(days=tage)
    now = int(time.time() * 1000)
    done, new_ids, errs = [], [], []
    for e in events:
        if not isinstance(e, dict):
            errs.append("übersprungen (kein Eintrag): %r" % e); continue
        date = str(e.get("date", ""))[:10]
        try: datetime.date.fromisoformat(date); ok_date = bool(re.match(r"^\d{4}-\d{2}-\d{2}$", date))
        except ValueError: ok_date = False
        title = " ".join(str(e.get("title") or "").split())
        if not ok_date or not title:
            errs.append("übersprungen (Datum/Titel fehlt): %r" % e); continue
        raw = str(e.get("id") or (title + date))
        eid = "kal_" + re.sub(r"[^A-Za-z0-9_-]", "_", raw)[:120]
        doc = {"id": eid, "scope": "shared", "owner": owner, "role": role, "rep": "",
               "title": title[:80], "date": date,
               "time": zeit(e.get("time")), "end": zeit(e.get("end")) if zeit(e.get("time")) else "",
               "note": str(e.get("note") or "")[:300], "ts": now,
               "src": "kal", "hk": key, "del": False}
        st, res = patch("couples/%s/events/%s" % (cid, eid), doc, tok)
        if st != 200: errs.append("%s: Fehler %s %s" % (doc["title"], st, res.get("error", {}).get("message", "")))
        else:
            done.append("%s %s %s" % (date, doc["time"] or "ganztägig", doc["title"]))
            new_ids.append(eid + "|" + date)

    # Schutz: Konnte der Kalender nicht gelesen werden (leere oder kaputte Liste), nichts wegräumen
    if not done and old and "--leeren" not in flags:
        print("E/L Planer: nichts eingetragen und nichts entfernt. Die Liste war leer oder unbrauchbar. "
              "Wenn wirklich keine Termine anstehen, nochmal mit --leeren aufrufen.")
        for e in errs: print("  ! " + e)
        sys.exit(1 if errs else 0)
    keep = {x.split("|")[0] for x in new_ids}
    gone = 0
    for x in old:
        eid, _, d = x.partition("|")
        if eid in keep: continue
        try: dd = datetime.date.fromisoformat(d)
        except Exception: continue
        if t0 <= dd <= t1:
            st, _ = patch("couples/%s/events/%s" % (cid, eid), {"del": True, "ts": now}, tok, mask=["del", "ts"], exists=True)
            if st == 200: gone += 1
        elif dd > t1:
            new_ids.append(x)   # liegt hinter dem Zeitraum: merken, nicht anfassen
    new_ids = new_ids[-300:]
    patch("helpers/" + key, {"ids": new_ids, "ts": now}, tok, mask=["ids", "ts"])

    print("E/L Planer: %d Termin(e) eingetragen, %d entfernt." % (len(done), gone))
    for d in done: print("  + " + d)
    for e in errs: print("  ! " + e)
    if errs and not done: sys.exit(1)

if __name__ == "__main__":
    main()
