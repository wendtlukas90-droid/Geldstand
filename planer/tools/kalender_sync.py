#!/usr/bin/env python3
"""E/L Planer – Kalender-Helfer.

Trägt ausgewählte Termine (z. B. aus Google Kalender) in den E/L Planer ein.
Aufruf:  python3 kalender_sync.py <Helfer-Schlüssel> termine.json [--tage 14]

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

def main():
    args = sys.argv[1:]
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
        date = str(e.get("date", ""))[:10]
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", date) or not e.get("title"):
            errs.append("übersprungen (Datum/Titel fehlt): %r" % e); continue
        raw = str(e.get("id") or (e["title"] + date))
        eid = "kal_" + re.sub(r"[^A-Za-z0-9_-]", "_", raw)[:120]
        doc = {"id": eid, "scope": "shared", "owner": owner, "role": role, "rep": "",
               "title": str(e["title"])[:80], "date": date,
               "time": str(e.get("time") or "")[:5], "end": str(e.get("end") or "")[:5],
               "note": str(e.get("note") or "")[:300], "ts": now,
               "src": "kal", "hk": key, "del": False}
        st, res = patch("couples/%s/events/%s" % (cid, eid), doc, tok)
        if st != 200: errs.append("%s: Fehler %s %s" % (doc["title"], st, res.get("error", {}).get("message", "")))
        else:
            done.append("%s %s %s" % (date, doc["time"] or "ganztägig", doc["title"]))
            new_ids.append(eid + "|" + date)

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
