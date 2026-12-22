(function () {
'use strict';
var V = window.ELVendor, CFG = window.EL_FIREBASE;
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
var parse = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
var today = function () { return ymd(new Date()); };
var MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
var DOW = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
var other = function (r) { return r === 'E' ? 'L' : 'E'; };
var LS = 'el.state', LD = 'el.local';
var NAMES = { E: 'Emma', L: 'Lukas' };
var MOODS = [['🦦', 'Hammer gut'], ['🥰', 'Verliebt'], ['😊', 'Gut'], ['😐', 'Geht so'], ['😔', 'Mies'], ['😴', 'Müde']];
var REACTS = ['❤️', '😘', '🔥', '🥹'];
var SINCE = window.EL_SINCE || '2026-05-12';
var BDAY = { L: '04-23', E: '07-26' }, GEN = { E: 'Emmas', L: 'Lukas’' };
var XI = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var APPV = '41';
var DLI = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
var MAXDAY = 5;
var MILESTONES = [100, 500, 1000, 2000, 3000];
var standalone = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
var iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);

var S = {
  role: null, code: null, uid: null, photos: {}, events: {}, tab: 'home', filter: 'all',
  month: new Date(new Date().getFullYear(), new Date().getMonth(), 1), sel: today(),
  couple: null, cloud: !!(CFG && V), pending: null, fatal: '', screen: '', unsub: null, edit: null, draft: null, mood: '', introSeen: false, key: null, keySaved: false, story: null, timer: null, si: {}, bg: null, dirty: true
};

/* ---------- Speicher ---------- */
/* Handy wie neu: Intro, Feiern, Rückblick-Merker vergessen */
function forgetDevice(keepBg) { ['el.party', 'el.recap', 'el.think', 'el.wrap'].concat(keepBg ? [] : ['el.bg']).forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); S.introSeen = false; }
function saveState() { try { localStorage.setItem(LS, JSON.stringify({ role: S.role, code: S.code, introSeen: S.introSeen, key: S.key, keySaved: S.keySaved, helper: S.helper })); } catch (e) {} }
function loadState() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
function saveLocal() {
  if (S.cloud) return;
  try { localStorage.setItem(LD, JSON.stringify({ photos: S.photos, events: S.events, couple: S.couple })); }
  catch (e) { toast('Speicher voll – bitte ältere Fotos weglassen.'); }
}
function loadLocal() {
  try { var d = JSON.parse(localStorage.getItem(LD)) || {}; S.photos = d.photos || {}; S.events = d.events || {}; S.couple = d.couple || null; S.dirty = true; } catch (e) {}
}

/* ---------- Helfer ---------- */
function toast(t) {
  var el = $('#toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 2600);
}
function colorOf(role) { return role === 'E' ? 'var(--e)' : 'var(--l)'; }
function fmtLong(s) { return parse(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); }
function greeting() { var h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; }
function setPhoto(p) { if (p && p.id !== 'bg') { S.photos[p.id] = p; S.dirty = true; } }
function photosOf(date, role) {
  if (S.dirty || !S.idx) {
    var ix = {};
    Object.keys(S.photos).forEach(function (k) { var p = S.photos[k], key = p.date + '_' + p.role; (ix[key] = ix[key] || []).push(p); });
    Object.keys(ix).forEach(function (k) { ix[k].sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }); });
    S.idx = ix; S.dirty = false;
  }
  return S.idx[date + '_' + role] || [];
}
function photo(date, role) { return photosOf(date, role)[0]; }
/* Stimmung + Text gibt es nur beim ersten Foto des Tages */
function moodPhoto(date, role) { var l = photosOf(date, role), m = l.filter(function (p) { return p.mood || p.text; }); return m.length ? m[m.length - 1] : l[l.length - 1]; }
function stackAt(date, role) { var l = photosOf(date, role), i = Math.min(S.si[date + '_' + role] || 0, Math.max(0, l.length - 1)); return { list: l, i: i, p: l[i] }; }
function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); }
function localStreak(role) {
  var d = new Date(), n = 0;
  if (!photo(ymd(d), role)) d.setDate(d.getDate() - 1);
  while (photo(ymd(d), role)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* Fotos werden nur ab Vormonat geladen; der Zähler steht deshalb zusätzlich online, damit lange Serien nicht abbrechen */
function storedStreak(role) {
  var c = S.couple && S.couple.streak && S.couple.streak[role];
  return c && (c.last === today() || c.last === yesterday()) ? c.n : 0;
}
function streak(role) { return Math.max(localStreak(role), storedStreak(role)); }
function visibleEvents() {
  return Object.keys(S.events).map(function (k) { return S.events[k]; }).filter(function (e) {
    return !e.del;
  });
}
function filtered() { return visibleEvents(); }
function eventsOn(date, list) {
  var out = [];
  (list || filtered()).forEach(function (e) { if (e.date === date) out.push(e); else if (repeatsOn(e, date)) out.push(Object.assign({}, e, { date: date, occ: true })); });
  return out
    .sort(function (a, b) { return (a.time || '') < (b.time || '') ? -1 : 1; });
}
/* Wiederholungen: täglich, wöchentlich, monatlich, jährlich (ab dem Startdatum) */
var REP = { d: 'Täglich', w: 'Wöchentlich', m: 'Monatlich', y: 'Jährlich' };
function repeatsOn(e, date) {
  if (!e.rep || e.kind === 'meet' || date <= e.date) return false;
  if (e.rep === 'd') return true;
  var a = parse(e.date), b = parse(date);
  if (e.rep === 'w') return a.getDay() === b.getDay();
  function last(x) { return new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); }
  var dayOk = b.getDate() === Math.min(a.getDate(), last(b));
  if (e.rep === 'm') return dayOk;
  if (e.rep === 'y') return a.getMonth() === b.getMonth() && dayOk;
  return false;
}
function evColor(e) { return e.kind === 'meet' ? 'var(--meet)' : colorOf(e.role); }
function inviteLink() { return location.origin + location.pathname + '?join=' + S.code; }

/* ---------- Fotos ---------- */
async function compress(file) {
  var src, w, h;
  var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return null; });
  if (bmp) { src = bmp; w = bmp.width; h = bmp.height; }
  else {
    src = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  return drawPhoto(src, w, h);
}
function drawPhoto(src, w, h) {
  var W = 864, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d'), sc = Math.max(W / w, H / h), dw = w * sc, dh = h * sc;
  x.translate(W, 0); x.scale(-1, 1);
  x.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.8);
}
/* Hintergrundbild für „Tage zusammen“: schwarz-weiß, Ausschnitt wählbar, privat im Online-Speicher */
var BGW = 1080, BGH = 560;
/* Ausschnitt: z = Zoom (1–4), x/y = Lage in Prozent (0 = links/oben, 100 = rechts/unten) */
/* kleinster Zoom = ganzes Foto sichtbar (Rest wird mit einer unscharfen Kopie aufgefüllt) */
function bgZmin(b) { var a = BGW / b.width, c = BGH / b.height; return Math.min(1, Math.min(a, c) / Math.max(a, c)); }
function bgDef(b) { return { z: bgZmin(b), x: 50, y: 50 }; }
function bgCrop(bmp, p, W, H) {
  if (typeof p === 'number') p = { z: 1, x: p, y: p };
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d'), sc = Math.max(W / bmp.width, H / bmp.height) * (p.z || 1), dw = bmp.width * sc, dh = bmp.height * sc;
  x.imageSmoothingQuality = 'high';
  if (dw < W - 1 || dh < H - 1) {
    // Ränder: dasselbe Foto groß und unscharf dahinter
    var cs = Math.max(W / bmp.width, H / bmp.height) / 24, t = document.createElement('canvas'); t.width = Math.max(1, Math.round(W / 24)); t.height = Math.max(1, Math.round(H / 24));
    t.getContext('2d').drawImage(bmp, (t.width - bmp.width * cs) / 2, (t.height - bmp.height * cs) / 2, bmp.width * cs, bmp.height * cs);
    x.drawImage(t, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, W, H);
  }
  x.drawImage(bmp, (W - dw) * p.x / 100, (H - dh) * p.y / 100, dw, dh);
  return { c: c, x: x };
}
function makeBg(bmp, pos, W, H) {
  W = W || BGW; H = H || BGH;
  var r = bgCrop(bmp, pos, W, H), im = r.x.getImageData(0, 0, W, H), d = im.data, hist = new Uint32Array(256), n = d.length / 4, i, g;
  for (i = 0; i < d.length; i += 4) { g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); d[i] = g; hist[g]++; }
  // Auto-Tonwert: dunkelste/hellste 2 % abschneiden, damit das Bild nicht zu düster wirkt
  var lo = 0, hi = 255, acc = 0;
  for (acc = 0, lo = 0; lo < 255 && (acc += hist[lo]) < n * 0.02; lo++);
  for (acc = 0, hi = 255; hi > 0 && (acc += hist[hi]) < n * 0.02; hi--);
  if (hi - lo < 40) { lo = Math.max(0, lo - 20); hi = Math.min(255, hi + 20); }
  for (i = 0; i < d.length; i += 4) { g = (d[i] - lo) / (hi - lo); g = Math.max(0, Math.min(1, g)); g = Math.pow(g, 0.9) * 255; d[i] = d[i + 1] = d[i + 2] = g; }
  r.x.putImageData(im, 0, 0);
  return W === BGW ? r.c.toDataURL('image/jpeg', 0.82) : r.c;
}
/* Gelbe Linien: so viel vom Hintergrund ist im Story-Bild zu sehen (Fotofeld 1080×920, mittig) */
function bgStoryGuide() {
  var vis = Math.min(1, BGH * STW / 920 / BGW), l = ((1 - vis) / 2 * 100).toFixed(2) + '%';
  return '<div class="bgsg" style="left:' + l + ';right:' + l + '"><span>Story-Bild</span></div><div class="bgsd" style="left:0;width:' + l + '"></div><div class="bgsd" style="right:0;width:' + l + '"></div>';
}
function bgPreview() {
  var pv = $('#bgPv'); if (!pv || !S.bgSrc) return;
  var c = makeBg(S.bgSrc, S.bgPos, 540, 280), x = pv.getContext('2d');
  x.drawImage(c, 0, 0);
}
function openBgSheet() {
  if (typeof S.bgPos !== 'object') S.bgPos = bgDef(S.bgSrc);
  openSheet('<h3>Ausschnitt wählen</h3><p class="mute" style="margin:-4px 0 12px">Mit dem Finger verschieben, mit zwei Fingern oder dem Regler zoomen. Das Bild wird schwarz-weiß.</p>' +
    '<div class="bgpv" id="bgPvW"><canvas id="bgPv" width="540" height="280"></canvas><div class="hshade"></div><div class="bgnum">' + daysTogether() + '</div><div class="bghint">✋ Ziehen zum Verschieben</div>' + bgStoryGuide() + '</div>' +
    '<div class="bgr"><span class="bgzi">−</span><input type="range" id="bgZoom" min="' + Math.floor(bgZmin(S.bgSrc) * 100) + '" max="400" value="' + Math.round(S.bgPos.z * 100) + '" aria-label="Zoom"><span class="bgzi">+</span><button class="bgrot" data-act="bgRot" aria-label="Drehen">↻</button></div>' +
    '<div class="actions"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn grad" data-act="bgSave">Übernehmen</button></div>');
  bgPreview();
  $('#bgZoom').addEventListener('input', function () { S.bgPos.z = +this.value / 100; bgPreview(); });
  bgGestures($('#bgPvW'));
}
/* Verschieben mit einem Finger, Zoomen mit zwei Fingern (Pointer Events) */
function bgGestures(el) {
  var pts = {}, start = null;
  function snap() { var k = Object.keys(pts), r = el.getBoundingClientRect(); return { k: k, r: r, p: { z: S.bgPos.z, x: S.bgPos.x, y: S.bgPos.y }, a: k.map(function (i) { return { x: pts[i].x, y: pts[i].y }; }) }; }
  function dist(a) { return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; }
  function mid(a) { return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 } : a[0]; }
  el.addEventListener('pointerdown', function (e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} pts[e.pointerId] = { x: e.clientX, y: e.clientY }; start = snap(); el.classList.add('dragging'); e.preventDefault(); });
  el.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId] || !start) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var now = Object.keys(pts).map(function (i) { return pts[i]; }), b = S.bgSrc, r = start.r, p = start.p, z = p.z;
    if (now.length > 1 && start.a.length > 1) { z = Math.max(bgZmin(b), Math.min(4, p.z * dist(now) / (dist(start.a) || 1))); S.bgPos.z = z; var zr = $('#bgZoom'); if (zr) zr.value = Math.round(z * 100); }
    var m0 = mid(start.a), m1 = mid(now), sc = Math.max(r.width / b.width, r.height / b.height) * z, ovX = b.width * sc - r.width, ovY = b.height * sc - r.height;
    S.bgPos.x = ovX > 0.5 ? Math.max(0, Math.min(100, p.x - (m1.x - m0.x) / ovX * 100)) : 50;
    S.bgPos.y = ovY > 0.5 ? Math.max(0, Math.min(100, p.y - (m1.y - m0.y) / ovY * 100)) : 50;
    bgPreview(); e.preventDefault();
  });
  function up(e) { delete pts[e.pointerId]; start = Object.keys(pts).length ? snap() : null; if (!start) el.classList.remove('dragging'); }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
function setBgImg(img) {
  S.bg = img || null;
  try { if (img) localStorage.setItem('el.bg', img); else localStorage.removeItem('el.bg'); } catch (e) {}
  render();
}
/* „Tage zusammen“ als Story-Bild (1080×1920, hochkant) in mehreren Designs */
var STW = 1080, STH = 1920;
var ST_SERIF = 'ui-serif,"New York",Georgia,"Times New Roman",serif', ST_SANS = '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Helvetica,Arial,sans-serif';
var ST_KINDS = [{ k: 'karte', n: 'Ein Foto' }, { k: 'karte2', n: 'Ihr zwei', need: 'duo' }];
/* Dauer seit SINCE: Jahre, Monate, Tage (Kalender-genau) */
function stSpan() {
  var a = parse(SINCE), b = parse(today()), y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y: y, m: m, d: d, months: y * 12 + m };
}
function stPl(n, one, many) { return n.toLocaleString('de-DE') + ' ' + (n === 1 ? one : many); }
function stDuration() {
  var p = stSpan(), parts = [];
  if (p.y) parts.push(stPl(p.y, 'Jahr', 'Jahre')); if (p.m) parts.push(stPl(p.m, 'Monat', 'Monate')); if (p.d || !parts.length) parts.push(stPl(p.d, 'Tag', 'Tage'));
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' und ' + parts[parts.length - 1] : parts[0];
}
function stEquiv() {
  var p = stSpan(), n = daysTogether(), out = [];
  if (p.months) out.push(stPl(p.months, 'Monat', 'Monaten'));
  if (n >= 7) out.push(stPl(Math.floor(n / 7), 'Woche', 'Wochen'));
  out.push(stPl(n, 'Tag', 'Tagen'));
  if (out.length < 3) out.push(stPl(n * 24, 'Stunde', 'Stunden'));
  return out.slice(0, 3);
}
/* Optional: Mitteilung im iPhone-Stil über dem Bild */
function stAlert(x, title, lines, top) {
  var W = 760, X = (STW - W) / 2, H = 150 + lines.length * 50 + 120, cx = STW / 2;
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, STW, STH);
  x.save(); stShadow(x, 'rgba(0,0,0,.22)', 50, 10); x.fillStyle = 'rgba(244,244,246,.97)'; stRR(x, X, top, W, H, 34); x.fill(); x.restore();
  stText(x, title, cx, top + 92, '700 50px ' + ST_SANS, '#111');
  lines.forEach(function (t, i) { var f = stFont(x, t, '400', ST_SANS, 40, W - 80); stText(x, t, cx, top + 156 + i * 50, '400 ' + f + 'px ' + ST_SANS, '#111'); });
  var ly = top + H - 120; x.fillStyle = 'rgba(60,60,67,.29)'; x.fillRect(X, ly, W, 2);
  stText(x, 'OK', cx, ly + 76, '500 50px ' + ST_SANS, '#0a7aff');
}
function stLoad(src) { return new Promise(function (ok) { if (!src) return ok(null); var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
function stLatest(role) {
  var best = null;
  Object.keys(S.photos).forEach(function (k) { var p = S.photos[k]; if (p.role === role && p.img && (!best || p.date > best.date)) best = p; });
  return best ? photo(best.date, role) || best : null;
}
function stFont(x, txt, weight, fam, max, maxW) { var s = max; do { x.font = weight + ' ' + s + 'px ' + fam; s -= 6; } while (s > 40 && x.measureText(txt).width > maxW); return s + 6; }
function stText(x, txt, X, y, font, color, spacing, align) {
  x.font = font; x.fillStyle = color; x.textBaseline = 'alphabetic'; align = align || 'center';
  if (!spacing) { x.textAlign = align; x.fillText(txt, X, y); x.textAlign = 'center'; return; }
  var chars = Array.from(txt), w = chars.reduce(function (a, ch) { return a + x.measureText(ch).width + spacing; }, -spacing);
  var px = align === 'left' ? X : X - w / 2; x.textAlign = 'left';
  chars.forEach(function (ch) { x.fillText(ch, px, y); px += x.measureText(ch).width + spacing; }); x.textAlign = 'center';
}
function stRR(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
function stCover(x, img, X, Y, W, H, pos) {
  var sc = Math.max(W / img.width, H / img.height), dw = img.width * sc, dh = img.height * sc, p = pos == null ? .5 : pos;
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.drawImage(img, X + (W - dw) / 2, Y + (H - dh) * p, dw, dh); x.restore();
}
function stShadow(x, col, blur, dy) { x.shadowColor = col; x.shadowBlur = blur; x.shadowOffsetX = 0; x.shadowOffsetY = dy || 0; }
function stInfo() {
  var n = daysTogether(), since = parse(SINCE);
  return {
    n: n.toLocaleString('de-DE'), word: n === 1 ? 'Tag' : 'Tage',
    since: 'seit dem ' + since.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }),
    short: since.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hours: (n * 24).toLocaleString('de-DE') + ' Stunden'
  };
}
/* Story-Bild im Stil „Zusammen seit“ (1080×1920, hochkant) */
function drawStory(k, a) {
  var c = document.createElement('canvas'); c.width = STW; c.height = STH;
  var x = c.getContext('2d'), I = stInfo(), cx = STW / 2, g, r, i, fs, img = a.main, INK = '#1c1a1d';
  x.imageSmoothingQuality = 'high';
  if (k === 'karte' || k === 'karte2') {
    var RED = '#7a2437', HEAD = '#8c2d42', VAL = '#5b5658', barH = 300, phY = barH, phH = 920, pnY = phY + phH;
    x.fillStyle = '#fff'; x.fillRect(0, 0, STW, STH);
    x.fillStyle = RED; x.fillRect(0, 0, STW, barH);
    stText(x, 'Emma & Lukas', cx, 190, '400 86px ' + ST_SERIF, '#fff');
    stText(x, new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), cx, 262, '500 44px ' + ST_SANS, 'rgba(255,255,255,.92)');
    if (k === 'karte2') { stCover(x, a.e, 0, phY, STW / 2 - 3, phH, .35); stCover(x, a.l, STW / 2 + 3, phY, STW / 2 - 3, phH, .35); x.fillStyle = '#fff'; x.fillRect(STW / 2 - 3, phY, 6, phH); }
    else if (img) stCover(x, img, 0, phY, STW, phH, .35);
    else {
      g = x.createLinearGradient(0, phY, 0, pnY); g.addColorStop(0, '#2a1218'); g.addColorStop(1, '#4a1c28'); x.fillStyle = g; x.fillRect(0, phY, STW, phH);
      stText(x, 'E  ♡  L', cx, phY + phH / 2 + 30, '400 110px ' + ST_SERIF, 'rgba(255,255,255,.85)', 10);
    }
    g = x.createLinearGradient(0, pnY - 260, 0, pnY); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(0, pnY - 260, STW, 260);
    x.save(); stShadow(x, 'rgba(0,0,0,.4)', 16, 2);
    stText(x, parse(SINCE).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), cx, pnY - 44, 'italic 400 60px ' + ST_SERIF, '#fff'); x.restore();
    stText(x, 'IHR SEID ZUSAMMEN SEIT', cx, pnY + 112, '500 50px ' + ST_SANS, HEAD, 1);
    fs = stFont(x, stDuration(), '400', ST_SERIF, 64, 960); stText(x, stDuration(), cx, pnY + 196, '400 ' + fs + 'px ' + ST_SERIF, VAL);
    x.fillStyle = '#e2dfe0'; x.fillRect(0, pnY + 262, STW, 3);
    stText(x, 'DAS ENTSPRICHT', cx, pnY + 376, '500 50px ' + ST_SANS, HEAD, 1);
    stEquiv().forEach(function (t, j) {
      var y = pnY + 470 + j * 92;
      if (j) stText(x, 'oder', 470, y, '400 58px ' + ST_SERIF, VAL, 0, 'right');
      stText(x, t, 528, y, '400 58px ' + ST_SERIF, VAL, 0, 'left');
    });
    if (a.alert) stAlert(x, 'Besonderer Tag', ['Ihr seid heute zusammen seit:', stDuration()], pnY - 380);
  }
  return c;
}
function stBlob2(c) { return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.92); }); }
function openShot() {
  openSheet('<h3>Als Story teilen</h3>' +
    '<div class="stbig" id="stBig"><div class="stload">Bilder werden gemacht …</div></div>' +
    '<div class="stchips" id="stChips"></div>' +
    '<button class="stpickbtn" data-act="stPhoto">🖼️ Anderes Foto aus deiner Galerie</button>' +
    '<label class="stopt"><span><b>🔔 Mitteilung einblenden</b><small>„Besonderer Tag“ als iPhone-Mitteilung über dem Bild</small></span><input type="checkbox" id="stAlert"' + (S.shotAlert ? ' checked' : '') + '><i></i></label>' +
    '<div class="actions"><button class="btn ghost" data-act="close">Schließen</button><button class="btn grad" data-act="stShare" disabled>📤 Teilen</button></div>');
  var me = stLatest(S.role), ot = stLatest(other(S.role)), e = stLatest('E'), l = stLatest('L');
  Promise.all([stLoad(S.bg || (ot || me || {}).img), stLoad(e && e.img), stLoad(l && l.img)]).then(function (im) {
    shotBuild({ main: im[0], e: im[1], l: im[2], alert: !!S.shotAlert }, 'karte');
  }).catch(shotFail);
}
function shotFail() { var sc = $('#stBig'); if (sc) sc.innerHTML = '<div class="stload">Das hat nicht geklappt. Versuch es nochmal.</div>'; }
function shotBuild(a, sel) {
  var kinds = ST_KINDS.filter(function (o) { return !o.need || (o.need === 'duo' ? a.e && a.l : a.main); });
  if (S.shot) Object.keys(S.shot.urls).forEach(function (k) { URL.revokeObjectURL(S.shot.urls[k]); });
  var run = S.shot = { sel: kinds.some(function (o) { return o.k === sel; }) ? sel : kinds[0].k, files: {}, urls: {}, kinds: kinds, a: a };
  var b0 = $('#sheet [data-act="stShare"]'); if (b0) b0.disabled = true;
  return kinds.reduce(function (pr, o) {
    return pr.then(function () {
      if (S.shot !== run) return;
      var c = drawStory(o.k, a);
      return stBlob2(c).then(function (b) {
        c.width = c.height = 0; // Speicher am iPhone gleich wieder freigeben
        if (S.shot !== run || !b) return; run.files[o.k] = b; run.urls[o.k] = URL.createObjectURL(b); if (o.k === run.sel) shotShow();
      });
    });
  }, Promise.resolve()).then(function () {
    if (S.shot !== run) return; var ch = $('#stChips'); if (!ch) return;
    ch.innerHTML = kinds.filter(function (o) { return run.urls[o.k]; }).map(function (o) { return '<button class="stc' + (o.k === run.sel ? ' on' : '') + '" data-act="stPick" data-k="' + o.k + '"><img src="' + run.urls[o.k] + '" alt=""><span>' + o.n + '</span></button>'; }).join('');
    var b = $('#sheet [data-act="stShare"]'); if (b) b.disabled = false;
  }).catch(shotFail);
}
function shotFile(f) {
  if (!f || !S.shot) return;
  var a = S.shot.a, sel = S.shot.sel, url = URL.createObjectURL(f);
  var bb = $('#stBig'); if (bb) bb.innerHTML = '<div class="stload">Bilder werden gemacht …</div>';
  stLoad(url).then(function (img) {
    if (!img) { URL.revokeObjectURL(url); toast('Das Foto konnte nicht geladen werden.'); return shotShow(); }
    // großes Handyfoto auf Story-Größe verkleinern, das spart Speicher
    var sc = Math.min(1, 1920 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    shotBuild({ main: c, e: a.e, l: a.l, alert: a.alert }, sel);
  });
}
function shotShow() { var b = $('#stBig'); if (b && S.shot && S.shot.urls[S.shot.sel]) b.innerHTML = '<img src="' + S.shot.urls[S.shot.sel] + '" alt="Vorschau">'; }
/* Eigene Kamera: Frontkamera, kein Blitz, Vorschau = Ergebnis */
var cam = { stream: null };
var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function openCamera() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return $('#file').click();
  var el = $('#cam'), v = $('#camV');
  el.classList.toggle('selfie', !!S.camMode); var hb = el.querySelector('.camhead b'); if (hb) hb.textContent = S.camMode ? 'Deine Reaktion' : 'Dein Foto heute';
  el.classList.add('open', 'loading'); var cl = el.querySelector('.camload'); if (cl) cl.textContent = 'Kamera startet …';
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1440 }, height: { ideal: 1080 } }, audio: false }).then(function (st) {
    if (!el.classList.contains('open')) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
    cam.stream = st; v.srcObject = st; v.play().catch(function () {});
    v.onloadeddata = function () { el.classList.remove('loading'); };
  }, function () { var t = el.querySelector('.camload'); if (t) t.textContent = 'Kamera nicht erlaubt. Tipp unten auf „iPhone-Kamera benutzen“.'; });
}
function closeCamera() {
  var el = $('#cam'); el.classList.remove('open', 'loading');
  if (!S.camKeep) S.camMode = null;
  if (cam.stream) { cam.stream.getTracks().forEach(function (t) { t.stop(); }); cam.stream = null; }
  $('#camV').srcObject = null;
}
function shoot() {
  var v = $('#camV'); if (!cam.stream || !v.videoWidth) return;
  if (S.camMode) { var sid = S.camMode, sf = makeSelfie(v, v.videoWidth, v.videoHeight, true); $('#cam').classList.add('snap'); setTimeout(function () { $('#cam').classList.remove('snap'); closeCamera(); saveSelfie(sid, sf); }, 220); return; }
  var img = drawPhoto(v, v.videoWidth, v.videoHeight);
  var el = $('#cam'); el.classList.add('snap');
  setTimeout(function () { el.classList.remove('snap'); closeCamera(); S.draft = img; S.mood = ''; openPost(); }, 220);
}
$('#bgFile').addEventListener('change', async function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) return;
  try {
    S.bgSrc = await createImageBitmap(f, { imageOrientation: 'from-image' });
    S.bgPos = bgDef(S.bgSrc);
    openBgSheet();
  } catch (e) { toast('Das Bild konnte nicht gelesen werden.'); }
});
$('#stFile').addEventListener('change', function () { shotFile(this.files && this.files[0]); });
document.addEventListener('change', function (e) {
  if (e.target.id !== 'stAlert' || !S.shot) return;
  S.shotAlert = e.target.checked; var a = S.shot.a; a.alert = S.shotAlert;
  shotBuild(a, S.shot.sel === 'karte2' ? 'karte2' : 'karte');
});
$('#file').addEventListener('change', async function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) { S.camMode = null; return; }
  if (S.camMode) { var sid = S.camMode; S.camMode = null; try { var bm = await createImageBitmap(f, { imageOrientation: 'from-image' }); saveSelfie(sid, makeSelfie(bm, bm.width, bm.height, false)); } catch (e) { toast('Das Foto konnte nicht gelesen werden.'); } return; }
  try { S.draft = await compress(f); S.mood = ''; openPost(); }
  catch (e) { toast('Das Foto konnte nicht gelesen werden.'); }
});

/* ---------- Start / Verbindung ---------- */
async function boot() {
  try { S.bg = localStorage.getItem('el.bg') || null; } catch (e) {}
  var st = loadState(); S.role = st.role || null; S.code = st.code || null; S.introSeen = !!st.introSeen; S.key = st.key || null; S.keySaved = !!st.keySaved; S.helper = st.helper || null;
  var m = (location.search + location.hash).match(/join=([A-Za-z0-9]+)/);
  if (m) { S.pending = S.code ? null : m[1]; if (!(iphone && !standalone)) history.replaceState(null, '', location.pathname); }
  if (S.cloud) {
    try { S.uid = await V.init(CFG); }
    catch (e) { S.fatal = 'Die Verbindung zum Online-Speicher klappt gerade nicht. Prüfe dein Internet und versuch es nochmal.'; render(); return; }
    if (S.code && S.role) start();
    else if (S.pending && standalone) await joinCouple(S.pending);
  } else {
    loadLocal(); S.uid = S.role;
  }
  render();
}
function start() {
  if (!S.cloud) { S.uid = S.role; return; }
  if (S.unsub) S.unsub();
  var now = new Date(), cutoff = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  ensureKey();
  V.getBg(S.code).then(function (img) { if (img && img !== S.bg) setBgImg(img); else if (img === '' && S.bg) setBgImg(null); else if (img === null && S.bg) V.setBg(S.code, S.bg).catch(function () {}); }, function () {});
  S.unsub = V.subscribe(S.code, S.role, ymd(cutoff),
    function (list) { list.forEach(setPhoto); S.loaded = true; render(); clearTimeout(S.logT); S.logT = setTimeout(syncLog, 2500); if (S.lbId && $('#lb').classList.contains('open') && S.photos[S.lbId]) showPhoto(S.photos[S.lbId], true); },
    function (list) { var m = {}; list.forEach(function (e) { m[e.id] = e; }); S.events = m; render(); },
    function (c) { S.couple = c; render(); setTimeout(checkThink, 400); },
    function (e) { toast(e && e.code === 'permission-denied' ? 'Kein Zugriff – Regeln im Online-Speicher prüfen.' : 'Verbindungsproblem.'); });
}
function ensureKey() {
  if (!S.cloud || S.key || S.keyBusy || !S.code) return;
  S.keyBusy = true;
  V.makeKey(S.code, S.role).then(function (k) { S.key = k; S.keySaved = false; saveState(); render(); }, function () {}).then(function () { S.keyBusy = false; });
}
function rescueCode() { return (S.code + S.key).match(/.{1,4}/g).join('-'); }
async function recoverPlace() {
  var v = $('#rescueIn').value, b = $('#rescueBtn');
  if (!v.trim()) { toast('Gib deinen Notfall-Code ein.'); return; }
  b.disabled = true; b.textContent = 'Einen Moment …';
  try {
    var r = await V.recover(v);
    S.role = r.role; S.code = r.code; S.key = r.key; S.keySaved = true; S.introSeen = true; S.pending = null; S.screen = '';
    saveState(); start(); render(); toast('Willkommen zurück, ' + NAMES[S.role] + '!');
  } catch (e) { b.disabled = false; b.textContent = 'Platz zurückholen'; toast(e.message || 'Das hat nicht geklappt.'); }
}
async function createCouple(role) {
  if (S.busy) return; S.busy = true;
  try {
    S.role = role; S.code = await V.createCouple(role); saveState(); start();
    S.screen = ''; render(); openInvite(true);
  } catch (e) { S.role = null; toast('Anlegen hat nicht geklappt: ' + (e.message || e)); }
  S.busy = false;
}
async function joinCouple(code) {
  if (S.busy) return; S.busy = true;
  try {
    var r = await V.joinCouple(code.trim().toLowerCase());
    S.role = r.role; S.code = code.trim().toLowerCase(); S.pending = null; saveState(); start(); S.screen = ''; render();
    if (S.role === 'E' && !S.introSeen) showIntro(); else toast('Willkommen, ' + NAMES[S.role] + '!');
  } catch (e) { toast(e.message || 'Beitreten hat nicht geklappt.'); }
  S.busy = false;
}
function chooseLocalRole(role) { S.role = role; S.uid = role; saveState(); S.screen = ''; render(); }

/* ---------- Icons ---------- */
var IC = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  gal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};
var wm = '<span class="wm"><b class="e">E</b><i>/</i><b class="l">L</b><small>Planer</small></span>';

/* ---------- Ansichten ---------- */
function photoCard(date, role) {
  var st = stackAt(date, role), p = st.p, n = st.list.length, mine = role === S.role && date === today(), key = date + '_' + role;
  var act = p ? 'data-act="zoom" data-d="' + date + '" data-r="' + role + '" data-i="' + st.i + '"' : (mine ? 'data-act="pick"' : '');
  var tag = act ? 'button' : 'div';
  var rx = (p && p.reactions ? Object.keys(p.reactions).filter(function (k) { return p.reactions[k]; }).map(function (k) { return '<span>' + p.reactions[k] + '</span>'; }).join('') : '') +
    selfies(p).map(function (x) { return '<span class="sf"><img src="' + x.img + '" alt=""></span>'; }).join('');
  if (!p && S.cloud && !S.loaded) return '<div class="stackw"><div class="ph sk"></div></div>';
  var back = '';
  if (n > 1) back = '<div class="sback b1"><img src="' + st.list[(st.i + 1) % n].img + '" alt=""></div>' + (n > 2 ? '<div class="sback b2"><img src="' + st.list[(st.i + 2) % n].img + '" alt=""></div>' : '');
  var card = '<' + tag + ' class="ph ' + (p ? '' : 'empty ') + role + '" ' + act + (p && role !== S.role ? ' data-dbl="' + p.id + '"' : '') + '>' +
    (p ? '<img src="' + p.img + '" alt="Foto ' + NAMES[role] + '">' : '<div class="big">' + role + '</div><div class="cap">' + (mine ? 'Zeig dich heute' : NAMES[role] + ' fehlt noch') + '</div>') +
    '<div class="badge ' + role + '">' + role + '</div>' + (p ? '<div class="cap">' + NAMES[role] + '</div>' : '') +
    (n > 1 ? '<div class="cnt">' + (st.i + 1) + '/' + n + '</div>' : '') +
    (rx ? '<div class="rx">' + rx + '</div>' : '') + '</' + tag + '>';
  var dots = n > 1 ? '<div class="sdots">' + st.list.map(function (x, i) { return '<i class="' + (i === st.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '';
  var plus = mine && p && n < MAXDAY ? '<button class="plus" data-act="pick" aria-label="Noch ein Foto">+</button>' : (mine && !p ? '<div class="plus nb">+</div>' : '');
  return '<div class="stackw' + (n > 1 ? ' multi' : '') + '" data-stack="' + key + '">' + back + card + plus + dots + '</div>';
}
function evRow(e) {
  var who = e.kind === 'meet' ? '<span class="tag meet">🦦 ' + (isPlanned(e) ? 'Geplant' : 'Treffen') + '</span>' + (isPlanned(e) ? (e.date !== today() ? '<span class="note">' + nextLabel(e).replace(' ' + e.time, '') + '</span>' : '') : activeMeet() && activeMeet().id === e.id ? '<span class="note">läuft gerade</span>' : e.endTs ? '<span class="note">' + dur(e.endTs - e.startTs) + '</span>' : '') : '<span class="tag priv ' + e.role + '">' + NAMES[e.role] + '</span>' + (e.rep && REP[e.rep] ? '<span class="note">🔁 ' + REP[e.rep] + '</span>' : '');
  return '<button class="ev" data-act="edit" data-id="' + esc(e.id) + '"><div class="bar" style="background:' + evColor(e) + '"></div>' +
    '<div class="tm">' + (e.time ? esc(e.time) + (e.end ? '<i>bis ' + esc(e.end) + '</i>' : '') : 'Ganzer<i>Tag</i>') + '</div><div class="evb"><div class="t">' + esc(e.title) + '</div>' +
    '<div class="m">' + who + (e.note ? '<span class="note">' + esc(e.note) + '</span>' : '') + '</div></div></button>';
}
function daysTogether() { return Math.round((parse(today()) - parse(SINCE)) / 86400000); }
function nextMonthday() {
  var n = new Date(), d = parse(SINCE).getDate();
  var at = function (y, m) { return new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate())); };
  var t = at(n.getFullYear(), n.getMonth());
  if (ymd(t) < today()) t = at(n.getFullYear(), n.getMonth() + 1);
  return Math.round((parse(ymd(t)) - parse(today())) / 86400000);
}
/* Besondere Tage: Jahrestage, runde Tage, Geburtstage */
function specials(ds) {
  var out = [], md = ds.slice(5), y = +ds.slice(0, 4) - +SINCE.slice(0, 4);
  if (md === SINCE.slice(5) && y > 0) out.push({ kind: 'year', n: y, icon: '💞', title: y + (y === 1 ? ' Jahr' : ' Jahre') + ' zusammen' });
  var dd = Math.round((parse(ds) - parse(SINCE)) / 86400000);
  if (MILESTONES.indexOf(dd) >= 0) out.push({ kind: 'days', n: dd, icon: '✨', title: dd + ' Tage zusammen' });
  ['E', 'L'].forEach(function (r) { if (BDAY[r] === md) out.push({ kind: 'bday', role: r, icon: '🎂', title: GEN[r] + ' Geburtstag' }); });
  return out;
}
var HOL = {};
function holidays(y) {
  if (HOL[y]) return HOL[y];
  var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1, E = new Date(y, mo - 1, da);
  var add = function (n) { var x = new Date(E); x.setDate(x.getDate() + n); return ymd(x); }, o = {};
  o[y + '-01-01'] = 'Neujahr'; o[add(-2)] = 'Karfreitag'; o[add(0)] = 'Ostersonntag'; o[add(1)] = 'Ostermontag'; o[y + '-05-01'] = 'Tag der Arbeit';
  o[add(39)] = 'Christi Himmelfahrt'; o[add(49)] = 'Pfingstsonntag'; o[add(50)] = 'Pfingstmontag'; o[y + '-10-03'] = 'Tag der Deutschen Einheit';
  o[y + '-10-31'] = 'Reformationstag';
  var bb = new Date(y, 10, 22); while (bb.getDay() !== 3) bb.setDate(bb.getDate() - 1); o[ymd(bb)] = 'Buß- und Bettag';
  o[y + '-12-24'] = 'Heiligabend'; o[y + '-12-25'] = '1. Weihnachtstag'; o[y + '-12-26'] = '2. Weihnachtstag'; o[y + '-12-31'] = 'Silvester';
  return (HOL[y] = o);
}
function holiday(ds) { return holidays(+ds.slice(0, 4))[ds]; }
function holRow(ds) {
  var n = holiday(ds); if (!n) return '';
  return '<div class="ev spec"><div class="bar" style="background:var(--both)"></div><div class="tm spi">' + (/Weihnacht|Heilig/.test(n) ? '🎄' : n === 'Silvester' ? '🎆' : n === 'Neujahr' ? '🥂' : /Oster|Karfrei/.test(n) ? '🐣' : '📅') + '</div><div class="evb"><div class="t">' + n + '</div><div class="m"><span class="tag shared">Feiertag</span></div></div></div>';
}
function nextBirthday() {
  var best = null;
  ['E', 'L'].forEach(function (r) {
    var y = new Date().getFullYear(), d = parse(y + '-' + BDAY[r]);
    if (ymd(d) < today()) d = parse((y + 1) + '-' + BDAY[r]);
    var n = Math.round((d - parse(today())) / 86400000);
    if (!best || n < best.n) best = { role: r, n: n };
  });
  return best;
}
function specRow(o) {
  return '<div class="ev spec"><div class="bar" style="background:' + (o.kind === 'bday' ? colorOf(o.role) : 'linear-gradient(var(--e),var(--l))') + '"></div><div class="tm spi">' + o.icon + '</div><div class="evb"><div class="t">' + o.title + '</div></div></div>';
}
function hm(ts) { var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function bubble(role, text, ts, extra, act) {
  return '<' + (act ? 'button ' + act : 'div') + ' class="bub ' + role + (role === S.role ? ' me' : '') + '"><div class="av ' + role + '">' + role + '</div><div class="bx"><b>' + NAMES[role] + '</b>' + esc(text) +
    (ts || extra ? '<small>' + (ts ? hm(ts) : '') + (extra ? (ts ? ' · ' : '') + extra : '') + '</small>' : '') + '</div></' + (act ? 'button' : 'div') + '>';
}
function say(date, role) {
  var p = moodPhoto(date, role); if (!p || !(p.mood || p.text)) return '';
  var m = MOODS.filter(function (x) { return x[0] === p.mood; })[0];
  return '<button class="say ' + role + '" data-act="zoom" data-d="' + date + '" data-r="' + role + '" data-i="' + photosOf(date, role).indexOf(p) + '">' +
    '<span class="se">' + (p.mood || '💬') + '</span><span class="sq"><span class="q">' + (p.text ? esc(p.text) : (m ? m[1] : '')) + '</span><span class="st">' + hm(p.ts) + '</span></span></button>';
}
function duo(date) {
  return '<div class="duo">' + ['E', 'L'].map(function (r) { return '<div class="col">' + photoCard(date, r) + say(date, r) + '</div>'; }).join('') + '</div>';
}
/* EmLu-Zeit: Treffen per Knopfdruck */
function meets() { return Object.keys(S.events).map(function (k) { return S.events[k]; }).filter(function (e) { return e.kind === 'meet'; }).sort(function (a, b) { return (b.startTs || 0) - (a.startTs || 0); }); }
/* SKEW: kleine Uhr-Abweichung zwischen den Handys zählt nicht als „geplant“ */
var SKEW = 3 * 60000;
function isPlanned(e) { return (e.startTs || 0) > Date.now() + SKEW; }
function activeMeet() { var n = Date.now(); return meets().filter(function (e) { return !isPlanned(e) && (e.endTs ? n < e.endTs : n - (e.startTs || 0) < 20 * 3600000); })[0]; }
function meetsDone() { var n = Date.now(); return meets().filter(function (e) { return e.endTs && e.endTs <= n; }); }
function meetsPlanned() { return meets().filter(isPlanned).reverse(); }
/* Ende eines Eintrags in ms (ganztägig = Tagesende); ohne „Bis“ zählt 1 Std nach Beginn */
function evEndTs(e) {
  if (e.kind === 'meet') { var a = activeMeet(); if (a && a.id === e.id) return Infinity; if (e.endTs) return e.endTs; }
  var base = parse(e.date).getTime();
  if (!e.time) return base + 86400000;
  var st = base + (+e.time.slice(0, 2) * 60 + +e.time.slice(3)) * 60000;
  if (!e.end) return st + 3600000;
  var en = base + (+e.end.slice(0, 2) * 60 + +e.end.slice(3)) * 60000; return en > st ? en : en + 86400000;
}
function todayList() { var n = Date.now(), all = eventsOn(today(), visibleEvents()); return { all: all, left: all.filter(function (e) { return evEndTs(e) > n; }) }; }
function dur(ms) { var m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); m = m % 60; return h ? h + ' Std' + (m ? ' ' + m + ' Min' : '') : m + ' Min'; }
function clock(ms) { var t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(sec); }
function homeSig() { var a = activeMeet(); return todayList().left.map(function (e) { return e.id; }).join() + '|' + (a ? a.id : '') + '|' + meetsPlanned().length; }
function tickSince() {
  if (S.tab === 'home' && S.sig !== undefined && !$('#sheet').classList.contains('open') && Date.now() - (tickSince.last || 0) > 15000) { tickSince.last = Date.now(); if (homeSig() !== S.sig) render(); } document.querySelectorAll('[data-since]').forEach(function (i) { i.textContent = clock(Date.now() - +i.dataset.since); }); document.querySelectorAll('[data-until]').forEach(function (i) { i.textContent = '⏳ ' + cdText(+i.dataset.until - Date.now()); }); }
function nextLabel(e) {
  var tm = new Date(); tm.setDate(tm.getDate() + 1);
  var d = e.date === today() ? 'heute' : e.date === ymd(tm) ? 'morgen' : parse(e.date).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  return d + ' ' + e.time;
}
function emluCard() {
  var a = activeMeet(), all = meetsDone(), pl = meetsPlanned(), tot = 0;
  all.forEach(function (e) { if (e.endTs) tot += e.endTs - e.startTs; });
  return '<button class="emlu' + (a ? ' on' : '') + '" data-act="emlu" id="emluBtn"><span class="etop"><span class="otter">🦦</span><span class="ego">' + (a ? 'Beenden' : 'Start') + '</span></span><span class="et"><b>EmLu-Zeit</b><span id="emluSub">' +
    (a ? 'seit ' + a.time + ' · <i class="tick" data-since="' + a.startTs + '">' + clock(Date.now() - a.startTs) + '</i>' : pl.length ? nextLabel(pl[0]) + ' <i class="cdn" data-until="' + pl[0].startTs + '">⏳ ' + cdText(pl[0].startTs - Date.now()) + '</i>' : 'Tippen, wenn ihr euch seht') + '</span></span></button>' +
    '<button class="emlu-all" data-act="meets"><span>💜 ' + (all.length ? all.length + ' Treffen' : pl.length ? pl.length + ' geplant' : 'Eure Treffen') + '</span><span>›</span></button>';
}
/* Flamme: wächst bis 1 Jahr, ab 50 Tagen alle 50 Tage neue Farbe, ab 350 nur noch rot */
var FLAME = [[0, '#ffd35c', '#ff7a1a'], [50, '#ffc2d6', '#e0457b'], [100, '#dcc6ff', '#8a4fe0'], [150, '#b5e0ff', '#3b78d8'], [200, '#a6f0d8', '#17a37f'], [250, '#fff1a0', '#dc9a00'], [300, '#ffffff', '#8f9bb5'], [350, '#ff9a7a', '#c8102e']];
function flameTier(n) { var t = FLAME[0]; FLAME.forEach(function (f) { if (n >= f[0]) t = f; }); return t; }
function flameSize(n) { return Math.round(30 + 26 * Math.min(n, 365) / 365); }
function flameSvg(n, px) {
  var t = flameTier(n), id = 'fg' + (++flameSvg.k);
  return '<svg class="flame" viewBox="0 0 64 80" width="' + Math.round(px * 0.8) + '" height="' + px + '" aria-hidden="true" style="--fc:' + t[2] + '"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t[2] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs>' +
    '<path fill="url(#' + id + ')" d="M32 2C36 18 54 28 54 50C54 66 44 78 32 78C20 78 10 66 10 50C10 38 17 30 22 24C22 32 25 37 30 38C27 26 28 12 32 2Z"/>' +
    '<path fill="' + t[1] + '" opacity=".9" d="M32 40C35 48 44 53 44 62C44 70 38 76 32 76C26 76 20 70 20 62C20 56 24 52 26 49C26 54 28 57 31 57C29 51 30 45 32 40Z"/></svg>';
}
flameSvg.k = 0;
function flameNext(n) { if (n >= 350) return 'Rote Flamme erreicht ❤️‍🔥'; var nx = (Math.floor(n / 50) + 1) * 50; return 'Neue Farbe in ' + (nx - n) + (nx - n === 1 ? ' Tag' : ' Tagen'); }
function streakCard() {
  var e = streak('E'), l = streak('L'), both = Math.min(e, l), hot = Math.max(e, l) > 0;
  function best(r) { var c = S.couple && S.couple.streak && S.couple.streak[r]; return Math.max(streak(r), c && c.best || 0); }
  function col(r, n) { return '<span class="sv ' + r + (photo(today(), r) ? ' done' : '') + '"><i>' + n + '</i><small>' + NAMES[r] + (photo(today(), r) ? ' ✓' : '') + '</small></span>'; }
  var fs = flameSize(both), rec = Math.max(best('E'), best('L'));
  return '<div class="streakc' + (hot ? ' hot' : '') + '"><span class="fl" style="width:' + Math.round(fs * 0.8) + 'px">' + flameSvg(both, fs) + '</span><div class="stx"><b>' +
    (both > 0 ? both + (both === 1 ? ' Tag' : ' Tage') + ' in Folge' : 'Tage in Folge') + '</b><span>' + (both > 0 ? flameNext(both) : 'Jeden Tag ein Foto') + (rec > 0 ? ' · Rekord ' + rec : '') + '</span></div>' +
    '<div class="svs">' + col('E', e) + col('L', l) + '</div></div>';
}
function viewHome() {
  S.sig = homeSig();
  var t = today(), meP = photo(t, S.role), otP = photo(t, other(S.role)), pn = NAMES[other(S.role)];
  var tl = todayList(), list = tl.left, nm = nextMonthday(), nudge = '', sp = specials(t).map(function (o) { return o.kind === 'bday' && o.role === S.role ? { icon: o.icon, title: 'dein Geburtstag' } : o; }), nb = nextBirthday();
  if (!meP) nudge = '<div class="nudge todo">📸 Du hast heute noch kein Foto gepostet.' + (otP ? ' ' + pn + ' schon!' : '') + '</div>';
  if (S.cloud && S.key && !S.keySaved) nudge += '<button class="nudge key" data-act="rescue"><b>🔑 Sichere deinen Notfall-Code</b><span>Damit kommst du auch mit einem neuen Handy wieder rein.</span></button>';
  return '<div class="card together hero' + (S.bg ? ' has-bg' : '') + '">' + (S.bg ? '<img class="hbg" src="' + S.bg + '" alt="">' : '') + '<div class="hshade"></div>' +
    '<button class="hshare" data-act="shot" aria-label="Als Story teilen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></button>' +
    '<div class="hin"><div class="num">' + daysTogether() + '</div><div class="tx"><b>Tage zusammen</b><span>seit ' +
    parse(SINCE).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span><span>' +
    (sp.length ? sp[0].icon + ' Heute: ' + sp[0].title + '!' : nm === 0 ? '💞 Heute ist euer Monatstag!' : 'Monatstag in ' + nm + (nm === 1 ? ' Tag' : ' Tagen')) + '</span></div></div></div>' +
    (nb.n > 0 && nb.n <= 14 ? '<div class="soon">🎂 ' + (nb.role === S.role ? 'Dein Geburtstag' : GEN[nb.role] + ' Geburtstag') + ' ist in ' + nb.n + (nb.n === 1 ? ' Tag' : ' Tagen') + '</div>' : '') +
    '<div class="quick"><div class="qcol">' + emluCard() + '</div>' + thinkCard() + '</div>' +
    '<div class="sec"><span>Eure Fotos heute</span>' + (meP && otP ? '<span class="secok">Beide da ✓</span>' : '') + '</div>' +
    duo(t) + streakCard() + nudge + memoryCard();
}
function viewCal() {
  var y = S.month.getFullYear(), m = S.month.getMonth(), first = new Date(y, m, 1);
  var off = (first.getDay() + 6) % 7, start = new Date(y, m, 1 - off), cells = '', all = filtered(), t = today();
  var rows = Math.ceil((off + new Date(y, m + 1, 0).getDate()) / 7);
  for (var i = 0; i < rows * 7; i++) {
    var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), s = ymd(d);
    var ev = eventsOn(s, all).slice(0, 3);
    cells += '<button class="day' + (d.getMonth() !== m ? ' out' : '') + (s === t ? ' today' : '') + (s === S.sel ? ' sel' : '') + (holiday(s) ? ' hol' : '') + (eventsOn(s, all).some(function (e) { return e.kind === 'meet'; }) ? ' met' : '') + '" data-act="sel" data-d="' + s + '" aria-label="' + fmtLong(s) + (eventsOn(s, all).length ? ', ' + eventsOn(s, all).length + (eventsOn(s, all).length === 1 ? ' Eintrag' : ' Einträge') : '') + '"><span class="n">' + d.getDate() + '</span>' + (specials(s).length ? '<span class="sp">' + specials(s)[0].icon + '</span>' : '') + '<span class="dots">' +
      ev.map(function (e) { return '<i style="background:' + evColor(e) + '"></i>'; }).join('') + '</span></button>';
  }
  var list = eventsOn(S.sel, all);
  return jarBanner() +
    '<div class="mhead"><h2>' + MON[m] + ' ' + y + '</h2><div class="nav"><button data-act="mprev" aria-label="Zurück">‹</button><button data-act="mnext" aria-label="Weiter">›</button></div></div>' +
    '<div class="card"><div class="grid">' + DOW.map(function (d, i) { return '<div class="dow' + (i > 4 ? ' we' : '') + '">' + d + '</div>'; }).join('') + cells + '</div></div>' +
    '<div class="sec"><span>' + fmtLong(S.sel) + '</span><button class="add" data-act="add">+ Eintrag</button></div>' +
    '<div class="card daylist">' + specials(S.sel).map(specRow).join('') + holRow(S.sel) + (list.length ? list.map(evRow).join('') : (specials(S.sel).length || holiday(S.sel) ? '' : '<div class="none">Kein Eintrag an diesem Tag.</div>')) + '</div>';
}
function monthAdd(m, n) { var d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function monthName(m) { return MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
function pastMonths() {
  var cur = today().slice(0, 7), first = cur;
  Object.keys(S.photos).forEach(function (k) { var m = S.photos[k].date.slice(0, 7); if (m < first) first = m; });
  if (S.couple && S.couple.created) { var c = new Date(S.couple.created), cm = c.getFullYear() + '-' + pad(c.getMonth() + 1); if (cm < first) first = cm; }
  var out = [], m = monthAdd(cur, -1);
  while (m >= first && out.length < 120) { out.push(m); m = monthAdd(m, -1); }
  return out;
}
/* Ältere Monate werden erst geladen, wenn man die Galerie öffnet */
function loadMonths(months) {
  S.mload = S.mload || {};
  var loaded = monthAdd(today().slice(0, 7), -1);
  months.forEach(function (m) {
    if (S.mload[m]) return;
    if (!S.cloud || m >= loaded) { S.mload[m] = 'done'; return; }
    S.mload[m] = 'loading';
    V.loadPhotos(S.code, m + '-01', monthAdd(m, 1) + '-01').then(function (list) {
      list.forEach(setPhoto); S.mload[m] = 'done'; if (S.tab === 'gal') render();
    }, function () { S.mload[m] = ''; });
  });
}
function rbTile(m, d, sel) {
  if (sel === undefined) {
    var h1 = function (r) { var p = photo(d, r); return '<i class="' + r + '">' + (p ? '<img src="' + p.img + '" alt="" loading="lazy">' : r) + '</i>'; };
    return '<button class="rbt" data-act="storyAt" data-m="' + m + '" data-d="' + d + '">' + h1('E') + h1('L') + '<span>' + (+d.slice(8)) + '.</span></button>';
  }
  function half(r) { var p = photo(d, r), n = photosOf(d, r).length; return p ? '<button class="' + r + '" data-act="zoom" data-d="' + d + '" data-r="' + r + '" data-i="0" aria-label="Foto ' + NAMES[r] + ' ansehen"><img src="' + p.img + '" alt="" loading="lazy">' + (n > 1 ? '<em>' + n + '</em>' : '') + '</button>' : '<i class="' + r + '">' + r + '</i>'; }
  return '<div class="rbt">' + half('E') + half('L') + '<span>' + (+d.slice(8)) + '.</span></div>';
}
function viewGal() {
  var cur = today().slice(0, 7), months = [cur].concat(pastMonths()), first = months[months.length - 1];
  if (!S.gm || S.gm > cur || S.gm < first) S.gm = cur;
  var gm = S.gm, gy = gm.slice(0, 4), years = [];
  months.forEach(function (m) { if (years.indexOf(m.slice(0, 4)) < 0) years.push(m.slice(0, 4)); });
  loadMonths([gm]);
  var yr = '<div class="gyr">' + years.map(function (y) { return '<button class="' + (y === gy ? 'on' : '') + '" data-act="gy" data-y="' + y + '">' + y + '</button>'; }).join('') + '<button class="wy" data-act="wrapOpen" data-n="' + (yearNo() + 1) + '" data-s="1">✨ Euer Jahr</button></div>';
  var mo = '<div class="gmo">' + MON.map(function (n, i) {
    var m = gy + '-' + pad(i + 1), ok = m <= cur && m >= first, has = storyDates(m).length;
    return '<button class="' + (m === gm ? 'on' : '') + (has ? ' has' : '') + '" data-act="gm" data-m="' + m + '"' + (ok ? '' : ' disabled') + '>' + n.slice(0, 3) + '</button>';
  }).join('') + '</div>';
  var ds = storyDates(gm), st = S.mload[gm];
  if (ds.indexOf(S.gd) < 0) S.gd = ds[ds.length - 1] || '';
  var body = ds.length ? '<div class="gday"><h3>' + fmtLong(S.gd) + '</h3>' + duo(S.gd) + '</div><div class="rbg g3">' + ds.slice().reverse().map(function (d) { return rbTile(gm, d, S.gd); }).join('') + '</div>'
    : st === 'loading' ? '<div class="rbg g3"><i class="rbt sk"></i><i class="rbt sk"></i><i class="rbt sk"></i></div>'
    : '<div class="card"><div class="none">' + (gm === cur ? 'Diesen Monat noch keine Fotos. Mach das erste auf dem Heute-Tab.' : 'In diesem Monat gibt es keine Fotos.') + '</div></div>';
  var yn = yearNo(), yrs = '<button class="wchip now" data-act="wrapOpen" data-n="' + (yn + 1) + '" data-s="1"><b>✨ Euer Jahr bisher</b><small>Jahr ' + (yn + 1) + ' als Story</small></button>';
  for (var k = yn; k >= 1; k--) yrs += '<button class="wchip" data-act="wrapOpen" data-n="' + k + '"><b>💞 ' + (k === 1 ? 'Euer erstes Jahr' : 'Jahr ' + k) + '</b><small>' + yearRange(k)[0].slice(0, 4) + '/' + yearRange(k)[1].slice(2, 4) + '</small></button>';
  return yr + mo +
    '<div class="gmh"><div><b>' + monthName(gm) + '</b><span>' + (ds.length ? ds.length + (ds.length === 1 ? ' Tag' : ' Tage') + ' mit Fotos' : 'Keine Fotos') + '</span></div>' + (ds.length ? '<button class="chip" data-act="story" data-m="' + gm + '">▶ Abspielen</button>' : '') + '</div>' +
    moodCal(gm) + body + (yn ? '<div class="sec"><span>Eure Jahre</span></div><div class="wrow">' + yrs.replace(/^<button class="wchip now"[\s\S]*?<\/button>/, '') + '</div>' : '');
}
function viewWelcome() {
  if (!S.cloud) {
    return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Wer bist du?</h1><p class="sub">Demo-Modus: läuft nur auf diesem Handy.</p>' +
      '<div class="pickrole"><button class="role E" data-act="lrole" data-r="E">E<small>Emma</small></button><button class="role L" data-act="lrole" data-r="L">L<small>Lukas</small></button></div></div>';
  }
  if (S.screen === 'role') {
    return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Wer bist du?</h1><p class="sub">Der andere bekommt automatisch den anderen Buchstaben.</p>' +
      '<div class="pickrole"><button class="role E" data-act="create" data-r="E">E<small>Emma</small></button><button class="role L" data-act="create" data-r="L">L<small>Lukas</small></button></div>' +
      '<button class="btn ghost" data-act="back">Zurück</button></div>';
  }
  if (S.screen === 'code') {
    return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Code eingeben</h1><p class="sub">Den Code findest du bei deinem Gegenüber unter Einstellungen.</p>' +
      '<label class="field"><span>Einladungs-Code</span><input id="codeIn" autocapitalize="none" autocomplete="off" placeholder="z. B. k3m9x2qa7bnp"></label>' +
      '<div class="actions"><button class="btn ghost" data-act="back">Zurück</button><button class="btn grad" data-act="join">Beitreten</button></div></div>';
  }
  if (S.screen === 'rescue') {
    return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Platz zurückholen</h1><p class="sub">Gib deinen Notfall-Code ein. Dann ist alles wieder da: Fotos, Termine, Kommentare.</p>' +
      '<label class="field"><span>Notfall-Code</span><input id="rescueIn" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="abcd-efgh-…"></label>' +
      '<div class="actions"><button class="btn ghost" data-act="back">Zurück</button><button class="btn grad" id="rescueBtn" data-act="recover">Platz zurückholen</button></div></div>';
  }
  if (S.pending) {
    return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Du wurdest eingeladen</h1><p class="sub">Tipp auf Beitreten, dann seid ihr verbunden.</p>' +
      '<button class="btn grad" data-act="acceptInvite">Beitreten</button></div>';
  }
  return '<div class="welcome center">' + wm + '<h1 style="margin-top:26px">Euer kleiner Platz zu zweit.</h1><p class="sub">Jeden Tag ein Foto und ein Kalender für euch zwei.</p>' +
    '<div class="actions" style="flex-direction:column"><button class="btn grad" data-act="newplan">Neuen Planer starten</button><button class="btn ghost" data-act="havecode">Ich habe einen Code</button></div>' +
    '<button class="link" data-act="rescueScreen">App neu installiert oder neues Handy?</button></div>';
}
var SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg>';
function viewInstall() {
  var steps = [
    ['Teilen-Symbol antippen', 'Das Quadrat mit dem Pfeil ' + SHARE + ' unten in Safari. Bei neueren iPhones steckt es im Menü neben der Adresse (⋯).'],
    ['„Zum Home-Bildschirm“ wählen', 'Etwas nach unten scrollen, dann antippen.'],
    ['Oben rechts „Hinzufügen“', 'Dann liegt das E/L-Symbol auf deinem Home-Bildschirm.'],
    ['App von dort öffnen', 'Nicht mehr hier in Safari. In der App geht es weiter.']
  ];
  return '<div class="guide">' + '<div class="center">' + wm + '<h1 style="margin-top:22px">Noch 4 Handgriffe</h1><p class="sub">' + (S.pending ? 'Dein Einladungs-Code ist gespeichert. Danach bist du automatisch verbunden.' : 'Erst auf den Home-Bildschirm legen, dann öffnen.') + '</p></div>' +
    steps.map(function (x, i) { return '<div class="card step"><div class="no">' + (i + 1) + '</div><div><b>' + x[0] + '</b><span>' + x[1] + '</span></div></div>'; }).join('') +
    '<div class="bounce">↓</div></div>';
}
function render() {
  var app = $('#app');
  if (iphone && !standalone) { app.innerHTML = viewInstall(); return; }
  if (S.fatal) { app.innerHTML = '<div class="welcome center">' + wm + '<p class="sub" style="margin-top:20px">' + esc(S.fatal) + '</p><button class="btn main" data-act="retry">Nochmal versuchen</button></div>'; return; }
  var ready = S.role && (S.cloud ? S.code : true);
  if (!ready) { app.innerHTML = viewWelcome(); return; }
  var body = S.tab === 'home' ? viewHome() : S.tab === 'cal' ? viewCal() : viewGal();
  var banner = !S.cloud ? '<div class="banner">Demo-Modus: Die Daten bleiben nur auf diesem Handy. Der Online-Speicher ist noch nicht verbunden.</div>' : '';
  var tabs = [['home', 'Heute', IC.home], ['cal', 'Kalender', IC.cal], ['gal', 'Galerie', IC.gal]].map(function (t) {
    var bd = t[0] === 'cal' && S.role ? todayList().left.length : 0;
    return '<button data-act="tab" data-t="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' + (S.anim === 'view' ? ' just' : '') : '') + '">' + (bd ? '<span class="tbadge" aria-label="' + bd + ' heute">' + bd + '</span>' : '') + t[2] + t[1] + '</button>';
  }).join('');
  var y = window.scrollY, anim = S.anim; S.anim = '';
  var title = S.tab === 'home' ? greeting() + ', ' + NAMES[S.role] : S.tab === 'cal' ? 'Kalender' : 'Galerie';
  app.innerHTML = '<div class="mini' + (y > 56 ? ' show' : '') + '" id="mini"><b>' + (S.tab === 'home' ? 'Heute' : title) + '</b></div>' +
    '<div id="pw"><header class="hdr"><div class="hl"><span class="hd">' + fmtLong(today()) + '</span><h1>' + title + '</h1></div><button class="icon-btn" data-act="settings" aria-label="Einstellungen">' + IC.gear + '</button></header>' +
    banner + '<div class="' + (anim === 'view' ? 'view' : '') + '">' + body + '</div></div><nav class="tabs' + (S.tabSmall ? ' small' : '') + '">' + tabs + '</nav>';
  if (anim && anim.indexOf('stack:') === 0) { var sw = app.querySelector('[data-stack="' + anim.split(':')[1] + '"] .ph'); if (sw) sw.classList.add(anim.split(':')[2] === 'n' ? 'swN' : 'swP'); }
  if (anim === 'L' || anim === 'R') { var g = app.querySelector('.grid'); if (g) g.classList.add(anim === 'L' ? 'slideL' : 'slideR'); }
  if (anim === 'sel') { var n = app.querySelector('.day.sel .n'); if (n) n.classList.add('pop'); var l = app.querySelector('.daylist'); if (l) l.classList.add('fadeUp'); }
  if (!S.counted && !reduce && S.tab === 'home') { var tg = app.querySelector('.together .num'); if (tg) { S.counted = true; countUp(tg); } }
  if (anim === 'post') { var c = app.querySelector('.ph.' + S.role); if (c) c.classList.add('pop'); }
  window.scrollTo(0, y);
  if (!S.partyChecked) { S.partyChecked = true; setTimeout(checkParty, 600); setTimeout(checkWrap, 1500); setTimeout(checkRecap, 2500); setTimeout(checkRecap, 7000); setTimeout(checkThink, 1800); }
}

/* ---------- Sheets ---------- */
function burst(emoji, rc) {
  for (var i = 0; i < 6; i++) {
    var b = document.createElement('span'); b.className = 'burst'; b.textContent = emoji;
    b.style.left = (rc.left + rc.width / 2) + 'px'; b.style.top = (rc.top + rc.height / 2) + 'px';
    document.body.appendChild(b);
    var a = (i / 6) * Math.PI * 2 - Math.PI / 2, d = 50 + Math.random() * 30;
    b.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + (Math.sin(a) * d - 30) + 'px)) scale(1.1)', opacity: 0 }],
      { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = (function (x) { return function () { x.remove(); }; })(b);
  }
}
function countUp(el) {
  var to = +el.textContent, t0 = 0, last = -1;
  if (!(to > 0)) return;
  el.style.minWidth = el.getBoundingClientRect().width + 'px';
  function f(t) {
    if (!t0) t0 = t;
    var k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 4), v = Math.round(to * e);
    if (!el.isConnected) return;
    if (v !== last) { el.textContent = v; last = v; }
    if (k < 1) requestAnimationFrame(f);
  }
  el.textContent = 0; requestAnimationFrame(f);
}
function openSheet(html) { var s = $('#sheet'); s.innerHTML = '<div class="sheet"><div class="grab"></div>' + html + '</div>'; s.classList.add('open'); lockScroll('sheet'); }
/* Fenster mit ungespeicherter Eingabe nicht durch Danebentippen oder Wischen verlieren */
function sheetBusy() {
  if ($('#sheet [data-act="post"]')) return true;
  var f = ['eT', 'eD', 'eTm', 'eEnd', 'eN', 'eR'].some(function (id) { var el = $('#' + id); if (!el) return false; if (el.tagName === 'SELECT') return Array.prototype.some.call(el.options, function (o) { return o.selected !== o.defaultSelected && el.selectedIndex > 0; }); return el.value !== el.defaultValue; });
  return f;
}
function softClose() { if (sheetBusy()) return toast('Nicht gespeichert. Oder „Abbrechen“ tippen.'); closeSheet(); }
function closeSheet() { S.shot = null; $('#sheet').classList.remove('open'); S.edit = null; S.jarPlan = null; unlockScroll('sheet'); }
function openEvent(ev) {
  var isNew = !ev; S.edit = ev || null;
  var e = ev || { scope: 'shared', date: S.sel, time: '', end: '', title: '', note: '' };
  var sc = e.kind === 'meet' ? 'meet' : 'shared';
  openSheet('<h3>' + (isNew ? 'Neuer Eintrag' : 'Eintrag bearbeiten') + '</h3>' +
    '<div class="seg" id="scopeSeg"><button type="button" data-act="scope" data-s="shared" class="' + (sc === 'shared' ? 'on' : '') + '">📅 Termin</button>' +
    '<button type="button" data-act="scope" data-s="meet" class="meetseg' + (sc === 'meet' ? ' on' : '') + '">🦦 EmLu-Zeit</button></div>' +
    '<label class="field"><span>Titel</span><input id="eT" maxlength="60" value="' + esc(e.title) + '" placeholder="z. B. Kino, Zahnarzt, Date"></label><div class="err" id="eErr"></div>' +
    '<label class="field"><span>Datum</span><input id="eD" type="date" value="' + e.date + '"></label>' +
    '<div class="three"><label class="field"><span>Von</span><input id="eTm" type="time" value="' + esc(e.time) + '"></label>' +
    '<label class="field"><span>Bis</span><input id="eEnd" type="time" value="' + esc(e.end || '') + '"></label></div>' +
    '<button type="button" class="clear" data-act="allday">Ganzer Tag (ohne Uhrzeit)</button>' +
    '<label class="field" id="repF"' + (sc === 'meet' ? ' style="display:none"' : '') + '><span>Wiederholen</span><select id="eR">' + [['', 'Nie'], ['d', 'Täglich'], ['w', 'Wöchentlich'], ['m', 'Monatlich'], ['y', 'Jährlich']].map(function (o) { return '<option value="' + o[0] + '"' + ((e.rep || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' + (!isNew && e.rep ? '<small class="mute" style="display:block;margin-top:5px;font-size:12px">Änderungen und Löschen gelten für alle Wiederholungen.</small>' : '') + '</label>' +
    '<label class="field"><span>Notiz</span><textarea id="eN" maxlength="300">' + esc(e.note) + '</textarea></label>' +
    '<div class="actions"><button class="btn ghost" data-act="close">Abbrechen</button>' +
    (isNew ? '' : '<button class="btn del" id="eDel" data-act="del">Löschen</button>') +
    '<button class="btn main" data-act="saveEv">Speichern</button></div>');
  $('#sheet').dataset.scope = sc;
  $('#eTm').addEventListener('change', function () {
    var v = this.value, en = $('#eEnd'); if (!v) return;
    if (!en.value || en.value <= v) { var h = (+v.slice(0, 2) + 1) % 24; en.value = h === 0 ? '23:59' : pad(h) + v.slice(2); }
  });
  $('#eT').addEventListener('keydown', function (k) { if (k.key === 'Enter') { k.preventDefault(); saveEvent(); } });
}
function saveEvent() {
  var title = $('#eT').value.trim();
  if (!title) { $('#eErr').textContent = 'Bitte gib einen Titel ein.'; $('#eT').focus(); return; }
  var old = S.edit, id = old ? old.id : 'e' + Date.now() + Math.random().toString(36).slice(2, 6);
  var sc = $('#sheet').dataset.scope;
  var ev = Object.assign({}, old || {}, { id: id, scope: sc === 'meet' ? 'shared' : sc, owner: old ? old.owner : S.uid, role: old ? old.role : S.role,
    rep: sc === 'meet' ? '' : $('#eR').value, title: title, date: $('#eD').value || today(), time: $('#eTm').value || '', end: $('#eEnd').value || '', note: $('#eN').value.trim(), ts: Date.now() });
  if (sc === 'meet') {
    if (!ev.time) { $('#eErr').textContent = 'Für eine EmLu-Zeit brauchst du eine Uhrzeit bei „Von“.'; $('#eTm').focus(); return; }
    ev.kind = 'meet'; if (!old || old.kind !== 'meet') ev.startTs = 0;
  } else if (ev.kind === 'meet') { ev.kind = ''; delete ev.startTs; delete ev.endTs; }
  if (ev.kind === 'meet') { ev.endTs = 0; if (ev.time) ev.startTs = parse(ev.date).getTime() + (+ev.time.slice(0, 2) * 60 + +ev.time.slice(3)) * 60000; if (ev.end) { var en = parse(ev.date).getTime() + (+ev.end.slice(0, 2) * 60 + +ev.end.slice(3)) * 60000; ev.endTs = en > ev.startTs ? en : en + 86400000; } }
  if (!ev.time) ev.end = '';
  if (ev.kind !== 'meet' && ev.time && ev.end && ev.end <= ev.time) { $('#eErr').textContent = '„Bis“ muss nach „Von“ liegen.'; $('#eEnd').focus(); return; }
  if (S.jarPlan) { if (ev.kind === 'meet') cset('ideas.' + S.jarPlan, null); S.jarPlan = null; }
  S.events[id] = ev;
  /* Wiederholung von einem späteren Tag aus bearbeitet: beim Tag bleiben statt zum ersten Datum zu springen */
  if (!(old && ev.rep && repeatsOn(ev, S.sel))) { S.sel = ev.date; S.month = new Date(parse(ev.date).getFullYear(), parse(ev.date).getMonth(), 1); }
  saveLocal(); closeSheet(); render();
  if (S.cloud) V.saveEvent(S.code, ev).catch(function () { toast('Speichern hat nicht geklappt.'); });
}
function delEvent() {
  var b = $('#eDel');
  if (b.dataset.ask !== '1') { b.dataset.ask = '1'; b.textContent = 'Sicher?'; setTimeout(function () { if (b) { b.dataset.ask = '0'; b.textContent = 'Löschen'; } }, 3000); return; }
  var id = S.edit.id; delete S.events[id]; saveLocal(); closeSheet(); render();
  if (S.cloud) V.delEvent(S.code, id).catch(function () { toast('Löschen hat nicht geklappt.'); });
}
function openInvite(first) {
  var link = inviteLink(), svg = V.qrSvg(link);
  openSheet('<div class="center"><h3>' + (first ? 'Jetzt dein Gegenüber einladen' : 'Einladen') + '</h3>' +
    '<p class="mute">Lass sie die Kamera aufs Bild halten. Der Link öffnet sich, dann tippt sie auf Beitreten.</p>' +
    '<div class="qr">' + svg + '</div>' +
    '<div class="actions"><button class="btn ghost" data-act="copy">Link kopieren</button><button class="btn grad" data-act="share">Teilen</button></div>' +
    '<p class="mute" style="margin-top:16px">Oder Code von Hand:</p><div class="code">' + esc(S.code) + '</div>' +
    '<button class="btn main" data-act="close">' + (first ? 'Weiter' : 'Fertig') + '</button></div>');
}
function openRescue() {
  if (!S.key) { ensureKey(); toast('Der Notfall-Code wird gerade eingerichtet. Versuch es gleich nochmal.'); return; }
  openSheet('<h3>Dein Notfall-Code</h3>' +
    '<p class="mute" style="margin-bottom:12px">Neues Handy oder App gelöscht? Öffne den Planer, tipp auf „App neu installiert oder neues Handy?“ und gib diesen Code ein. Dann ist alles wieder da.</p>' +
    '<div class="code" id="rescueCode">' + esc(rescueCode()) + '</div>' +
    '<p class="mute" style="margin-bottom:14px">Mach einen Screenshot oder speicher ihn in deinen Notizen. Gib ihn niemandem außer dir selbst.</p>' +
    '<div class="actions"><button class="btn ghost" data-act="copyKey">Kopieren</button><button class="btn grad" data-act="keyDone">Hab ich gesichert</button></div>');
}
/* Helfer-Schlüssel gehört immer nur zum aktuellen Planer */
function dropHelper() { var k = S.helper; S.helper = null; if (k && S.cloud) V.delHelper(k).catch(function () {}); }
/* Kalender-Helfer: ein Agent trägt jeden Abend wichtige Termine aus dem Google Kalender ein */
var KAL_URL = 'https://raw.githubusercontent.com/wendtlukas90-droid/Geldstand/main/planer/tools/kalender_sync.py';
function kalText() {
  var o = NAMES[other(S.role)], me = NAMES[S.role];
  return 'Jeden Abend für den E/L Planer:\n' +
    '1. Lies meinen Google Kalender für die nächsten 14 Tage (ab heute).\n' +
    '2. Such nur die Termine raus, bei denen ' + o + ' wissen sollte, dass ich was vorhabe: Arbeit/Schichten, Schule/Prüfungen, Arzt, Reisen/Unterwegs, Treffen, Sport, Familie, Feiern. Lass Kleinkram, reine Erinnerungen, Aufgaben, Geburtstage anderer und sehr Privates weg.\n' +
    '3. Schreib sie als JSON-Liste in die Datei termine.json, z. B.:\n' +
    '[{"id":"<Google-Event-ID>","title":"Arbeit","date":"2026-12-22","time":"08:00","end":"16:30"},{"id":"<ID>","title":"Urlaub Oma","date":"2026-12-27"}]\n' +
    '(Kurze Titel, ganztägig ohne time/end, bei mehrtägigen Terminen einen Eintrag pro Tag mit der ID + "_" + Datum.)\n' +
    '4. Führ dann aus:\n' +
    'curl -sL ' + KAL_URL + ' -o kalender_sync.py && python3 kalender_sync.py ' + S.helper + ' termine.json\n' +
    '5. Sag mir in einer Zeile, was eingetragen wurde. Termine, die nicht mehr in der Liste sind, nimmt das Skript automatisch wieder raus. Konntest du den Kalender nicht lesen, führ nichts aus und sag es mir. Stehen wirklich keine Termine an, häng --leeren an den Befehl.\n' +
    '(Schlüssel gehört zu ' + me + '. Nicht weitergeben.)';
}
function openKal() {
  if (!S.helper) {
    openSheet('<h3>📅 Kalender-Helfer</h3>' +
      '<p class="mute" style="margin-bottom:12px">Ein Claude-Chat kann jeden Abend deine wichtigsten Termine aus deinem Google Kalender hier eintragen. Dann sieht ' + NAMES[other(S.role)] + ' immer, wann du was vorhast. Die Termine bekommen deine Farbe.</p>' +
      '<p class="mute" style="margin-bottom:14px">Dafür bekommt der Chat einen eigenen Schlüssel. Der darf nur Kalender-Termine eintragen, sonst nichts – keine Fotos sehen, nichts löschen. Du kannst ihn jederzeit ausschalten.</p>' +
      '<div class="actions"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn grad" data-act="kalOn">Einschalten</button></div>');
    return;
  }
  openSheet('<h3>📅 Kalender-Helfer ist an</h3>' +
    '<p class="mute" style="margin-bottom:12px">Kopier die Anleitung und schick sie in deinen Planer-Chat als Aufgabe für jeden Abend.</p>' +
    '<div class="code" style="font-size:13px;white-space:pre-wrap;word-break:normal;overflow-wrap:anywhere;letter-spacing:0;font-family:var(--sans);text-align:left;max-height:180px;overflow:auto">' + esc(kalText()) + '</div>' +
    '<div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="kalOff">Ausschalten</button><button class="btn grad" data-act="kalCopy">Anleitung kopieren</button></div>');
}
function openSettings() {
  var members = S.couple && S.couple.members ? S.couple.members.length : 1;
  var status = !S.cloud ? 'Demo-Modus (nur dieses Handy)' : members >= 2 ? 'Verbunden mit ' + NAMES[other(S.role)] : 'Wartet noch auf ' + NAMES[other(S.role)];
  openSheet('<h3>Einstellungen</h3>' +
    '<div class="card" style="padding:16px;margin-bottom:14px"><div class="mute">Du bist</div><div style="font-family:var(--serif);font-size:30px;font-weight:700;color:' + colorOf(S.role) + '">' + NAMES[S.role] + '</div>' +
    '<div class="mute" style="margin-top:6px">' + status + '</div></div>' +
    (S.cloud && members < 2 ? '<button class="btn grad" style="width:100%;margin-bottom:10px" data-act="invite">QR-Code zum Einladen</button>' : '') +
    (!S.cloud ? '<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="swap">Zu ' + NAMES[other(S.role)] + ' wechseln (Demo)</button>' : '') +
    (S.cloud ? '<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="rescue">🔑 Mein Notfall-Code</button>' : '') +
    (S.cloud && S.role === 'L' ? '<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="kal">📅 Kalender-Helfer' + (S.helper ? ' · an' : '') + '</button>' : '') +
    (S.bg ? '<div class="two"><button class="btn ghost" data-act="bgPick">🖼️ Hintergrund ändern</button><button class="btn ghost" data-act="bgDel">Entfernen</button></div>'
      : '<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="bgPick">🖼️ Hintergrund wählen</button>') +
    '<button class="btn main" style="width:100%;margin-top:4px" data-act="close">Fertig</button>' +
    '<div class="setfoot"><button class="linkbtn" data-act="leave" id="leaveBtn">Von diesem Handy abmelden</button><button class="linkbtn ver" data-act="ver">Version ' + APPV + '</button>' +
    (S.cloud ? '<button class="btn del" style="width:100%;margin-top:10px;display:none" id="restartBtn" data-act="restart">Alles löschen und neu starten</button>' : '') + '</div>');
}
function showPhoto(p, keep) {
  S.lbId = p.id;
  var list = photosOf(p.date, p.role), i = Math.max(0, list.indexOf(p)), n = list.length;
  var others = p.role !== S.role, my = p.reactions && p.reactions[S.role];
  var m = MOODS.filter(function (x) { return x[0] === p.mood; })[0];
  var rr = others ? '<div class="rrow">' + REACTS.map(function (e) { return '<button data-act="react" data-e="' + e + '" data-id="' + p.id + '" class="' + (my === e ? 'on' : '') + '">' + e + '</button>'; }).join('') + '<button class="sfb" data-act="selfie" data-id="' + p.id + '" aria-label="Selfie-Reaktion">🤳</button></div>' : '';
  var sfl = selfies(p), sfs = sfl.length ? '<div class="sfs">' + sfl.map(function (x) { return '<span class="sfi ' + x.r + '"><img src="' + x.img + '" alt="Selfie ' + NAMES[x.r] + '"><small>' + NAMES[x.r] + '</small></span>'; }).join('') + '</div>' : '';
  var cap = !(p.mood || p.text) ? '' : '<div class="say big ' + p.role + '"><span class="se">' + (p.mood || '💬') + '</span><span class="sq"><span class="q">' + (p.text ? esc(p.text) : (m ? m[1] : '')) + '</span><span class="st">' + NAMES[p.role] + ' · ' + hm(p.ts) + '</span></span></div>';
  var dots = n > 1 ? '<div class="sdots lbd">' + list.map(function (x, j) { return '<i class="' + (j === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '';
  $('#lb').innerHTML = '<div class="lbw"><div class="lbh"><b>' + NAMES[p.role] + ', ' + parse(p.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) + (n > 1 ? ' · ' + (i + 1) + '/' + n : '') + '</b><div class="lbb"><button class="xb" data-act="dl" data-id="' + p.id + '" aria-label="In Fotos sichern">' + DLI + '</button><button class="xb" data-act="lbclose" aria-label="Schließen">' + XI + '</button></div></div>' +
    '<div class="picw"><img class="pic" src="' + p.img + '" alt="Foto ' + NAMES[p.role] + '"' + (others ? ' data-dbl="' + p.id + '"' : '') + '>' +
    (n > 1 ? '<button class="pnav l" data-act="lbprev" aria-label="Neueres Foto">‹</button><button class="pnav r" data-act="lbnext" aria-label="Älteres Foto">›</button>' : '') + '</div>' + dots + cap + sfs + rr + '</div>';
  $('#lb').classList.add('open'); lockScroll('lb');
}
function lbStep(d) {
  var p = S.photos[S.lbId]; if (!p) return;
  var list = photosOf(p.date, p.role), n = list.length; if (n < 2) return;
  var i = (list.indexOf(p) + d + n) % n; S.si[p.date + '_' + p.role] = i; showPhoto(list[i]); render();
  var pic = $('#lb .pic'); if (pic && !reduce) pic.classList.add(d > 0 ? 'swN' : 'swP');
}
function openPost() {
  var moods = MOODS.map(function (m) { return '<button type="button" data-act="mood" data-m="' + m[0] + '" class="' + (S.mood === m[0] ? 'on' : '') + '">' + m[0] + '<small>' + m[1] + '</small></button>'; }).join('');
  var n = photosOf(today(), S.role).length;
  if (n) return openSheet('<h3>Noch ein Foto</h3><img class="prev" src="' + S.draft + '"><p class="mute center" style="margin:-6px 0 14px">Foto ' + (n + 1) + ' von heute. Kommt oben auf deinen Stapel, deine Stimmung von heute bleibt.</p>' +
    '<div class="actions"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn grad" data-act="post">Posten</button></div>');
  openSheet('<h3>Wie geht\'s dir?</h3><img class="prev" src="' + S.draft + '">' +
    '<div class="moods" id="moods">' + moods + '</div><div class="err" id="pErr"></div>' +
    '<label class="field"><span>Deine Sprechblase</span><input id="pT" enterkeyhint="send" maxlength="80" placeholder="z. B. Endlich Feierabend und ich vermiss dich"></label>' +
    '<div class="actions"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn grad" data-act="post">Posten</button></div>');
}
function openMeets() {
  var all = meetsDone(), pl = meetsPlanned(), a = activeMeet(), nDone = all.length, tot = 0, longest = 0, byM = {};
  if (a && !a.endTs) all = [a].concat(all);
  all.forEach(function (e) { if (e.endTs) { var d = e.endTs - e.startTs; tot += d; if (d > longest) longest = d; } (byM[e.date.slice(0, 7)] = byM[e.date.slice(0, 7)] || []).push(e); });
  var rows = Object.keys(byM).sort().reverse().map(function (m) {
    return '<div class="mm"><b>' + monthName(m) + '</b><span>' + byM[m].length + (byM[m].length === 1 ? ' Treffen' : ' Treffen') + '</span></div><div class="card">' + byM[m].map(evRow).join('') + '</div>';
  }).join('');
  var plan = pl.length ? '<div class="mm"><b>Geplant</b><span>' + pl.length + '</span></div><div class="card">' + pl.map(evRow).join('') + '</div>' : '';
  openSheet('<h3>🦦 Unsere Treffen</h3><div class="mstats"><div><i>' + nDone + '</i><small>Treffen</small></div><div><i>' + (tot ? Math.round(tot / 3600000) : 0) + '</i><small>Std. gesamt</small></div><div><i>' + (longest ? Math.round(longest / 3600000 * 10) / 10 : 0) + '</i><small>Std. längstes</small></div></div>' +
    plan + (rows || (plan ? '' : '<p class="mute center">Noch keine Treffen gespeichert.</p>')) + '<button class="btn ghost" style="width:100%;margin-top:14px" data-act="close">Schließen</button>');
}
function storyDates(month) { var o = {}; Object.keys(S.photos).forEach(function (k) { var d = S.photos[k].date; if (d.slice(0, 7) === month) o[d] = 1; }); return Object.keys(o).sort(); }
function storyTimer() { clearInterval(S.timer); S.timer = setInterval(function () { storyStep(1); }, 2800); }
function openStory(month, at) {
  var ds = storyDates(month); if (!ds.length) return;
  var i = at ? Math.max(0, ds.indexOf(at)) : -1;
  S.story = { ds: ds, i: i, m: month, min: at ? 0 : -1 }; $('#story').classList.add('open'); renderStory(); storyTimer();
}
function checkRecap() {
  if (!S.role || (iphone && !standalone) || $('#party').classList.contains('open') || $('#intro').classList.contains('open') || S.story || S.wrap) return;
  var prev = monthAdd(today().slice(0, 7), -1), seen = '';
  try { seen = localStorage.getItem('el.recap') || ''; } catch (e) {}
  if (seen >= prev || !storyDates(prev).length) return;
  try { localStorage.setItem('el.recap', prev); } catch (e) {}
  openStory(prev);
}
function storyStep(n) { var st = S.story; if (!st) return; st.i = Math.max(st.min, st.i + n); if (st.i >= st.ds.length) return closeStory(); renderStory(); if (n) storyTimer(); }
function closeStory() { clearInterval(S.timer); S.story = null; $('#story').classList.remove('open'); }
function renderStory() {
  var st = S.story, d = st.ds[st.i];
  if (st.i < 0) {
    var cnt = 0; st.ds.forEach(function (x) { cnt += photosOf(x, 'E').length + photosOf(x, 'L').length; });
    $('#story').innerHTML = '<div class="bars">' + st.ds.map(function () { return '<i></i>'; }).join('') + '</div><div class="sh"><b></b><button class="x xb" data-act="sclose" aria-label="Schließen">' + XI + '</button></div>' +
      '<div class="cover" data-act="snext"><small>Euer Rückblick</small><h2>' + monthName(st.m) + '</h2><p>' + st.ds.length + (st.ds.length === 1 ? ' Tag' : ' Tage') + ' · ' + cnt + (cnt === 1 ? ' Foto' : ' Fotos') + '</p><div class="cv">' +
      st.ds.slice(0, 6).map(function (x) { var p = photo(x, 'E') || photo(x, 'L'); return p ? '<img src="' + p.img + '" alt="">' : ''; }).join('') + '</div><span class="tap">Tippen zum Starten</span></div>';
    return;
  }
  var bars = st.ds.map(function (x, i) { return '<i class="' + (i <= st.i ? 'done' : '') + '"></i>'; }).join('');
  function sp(role) { var p = photo(d, role); return '<div class="sp">' + (p ? '<img src="' + p.img + '">' : '') + '<div class="badge ' + role + '">' + role + '</div>' + (p && p.mood ? '<div class="mood">' + p.mood + '</div>' : '') + '</div>'; }
  var texts = ['E', 'L'].map(function (r) { var p = photo(d, r); return p && p.text ? NAMES[r] + ': ' + esc(p.text) : ''; }).filter(Boolean).join('<br>');
  $('#story').innerHTML = '<div class="bars">' + bars + '</div><div class="sh"><b>' + fmtLong(d) + '</b><button class="x xb" data-act="sclose" aria-label="Schließen">' + XI + '</button></div>' +
    '<div class="pair">' + sp('E') + sp('L') + '<div class="zones"><button data-act="sprev"></button><button data-act="snext"></button></div></div><div class="tp">' + texts + '</div>';
}
function checkParty() {
  if (!S.role || (iphone && !standalone)) return;
  var t = today(), seen = {};
  try { seen = JSON.parse(localStorage.getItem('el.party')) || {}; } catch (e) {}
  var o = specials(t).filter(function (x) { return !seen[t + x.kind]; })[0];
  if (!o || $('#intro').classList.contains('open')) return;
  seen[t + o.kind] = 1; try { localStorage.setItem('el.party', JSON.stringify(seen)); } catch (e) {}
  showParty(o);
}
function showParty(o) {
  var icons = o.kind === 'bday' ? ['🎂', '🎉', '🎈', '✨', '💖'] : ['💖', '💞', '✨', '🥂', '💕'], f = '';
  var cols = ['#e0728a', '#5a84b8', '#c8993a', '#f3b4c2', '#a9c2e6'];
  for (var i = 0; i < 34; i++) {
    var em = i % 3 === 0, st = 'left:' + Math.round(Math.random() * 90) + '%;animation-duration:' + (3.5 + Math.random() * 3).toFixed(1) + 's;animation-delay:-' + (Math.random() * 4).toFixed(1) + 's;';
    f += em ? '<span class="conf" style="' + st + 'font-size:' + Math.round(18 + Math.random() * 14) + 'px">' + icons[i % icons.length] + '</span>'
      : '<span class="conf bit" style="' + st + 'background:' + cols[i % cols.length] + '"></span>';
  }
  var big, h, p;
  if (o.kind === 'bday') {
    big = '🎂';
    h = o.role === S.role ? 'Alles Gute zum Geburtstag, ' + NAMES[o.role] + '!' : NAMES[o.role] + ' hat heute Geburtstag!';
    p = o.role === S.role ? 'Von ' + NAMES[other(o.role)] + ' ♥' : 'Vergiss nicht, zu gratulieren ♥';
  } else {
    big = '<span class="pn">' + o.n + '</span>';
    h = o.kind === 'year' ? (o.n === 1 ? 'Jahr' : 'Jahre') + ' zusammen' : 'Tage zusammen';
    p = o.kind === 'year' ? 'Seit dem ' + parse(SINCE).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) + ' ♥' : 'Und jeder einzelne zählt ♥';
  }
  var el = $('#party');
  el.className = 'party ' + (o.kind === 'bday' ? 'bd ' + o.role : 'love');
  el.innerHTML = f + '<div class="pbody"><div class="pbig">' + big + '</div><h2>' + h + '</h2><p>' + p + '</p><button class="btn" data-act="partyClose">Weiter</button></div>';
  requestAnimationFrame(function () { el.classList.add('open'); });
}
function showIntro() {
  var f = ''; for (var i = 0; i < 26; i++) f += '<span class="flake" style="left:' + Math.round(Math.random() * 100) + '%;font-size:' + Math.round(10 + Math.random() * 16) + 'px;animation-duration:' + Math.round(6 + Math.random() * 8) + 's;animation-delay:-' + Math.round(Math.random() * 10) + 's">❄</span>';
  $('#intro').innerHTML = f + '<div class="heart">🤍</div><h2>Frohe Weihnachten,<br>' + NAMES.E + '</h2><p>Von ' + NAMES.L + ' ♥</p><button class="btn" data-act="introClose">Öffnen</button>';
  $('#intro').classList.add('open');
}

/* ---------- Klicks ---------- */
/* ================= v21: Otter-Gedanken, Countdown, Selfies, Erinnerungen, Stimmungen, Date-Glas, Euer Jahr ================= */
/* --- Paar-Daten im Paar-Dokument (gemeinsam, live) --- */
function cget(path) { var o = S.couple || {}; path.split('.').forEach(function (k) { o = o == null ? undefined : o[k]; }); return o; }
function cset(path, val) {
  S.couple = S.couple || {};
  var ks = path.split('.'), o = S.couple;
  for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
  o[ks[ks.length - 1]] = val;
  if (S.cloud) { var f = {}; f[path] = val; return V.setCouple(S.code, f).catch(function () { toast('Speichern hat nicht geklappt.'); }); }
  saveLocal(); return Promise.resolve();
}
/* --- Scroll sperren, solange ein Fenster offen ist (Hintergrund wandert nicht mit) --- */
S.locks = {};
function lockScroll(src) {
  var first = !Object.keys(S.locks).length; S.locks[src] = 1; if (!first) return;
  S.lockY = window.scrollY; var b = document.body.style;
  b.position = 'fixed'; b.top = -S.lockY + 'px'; b.left = '0'; b.right = '0'; b.width = '100%';
}
function unlockScroll(src) {
  if (!S.locks[src]) return; delete S.locks[src]; if (Object.keys(S.locks).length) return;
  var b = document.body.style, y = S.lockY || 0; b.position = b.top = b.left = b.right = b.width = ''; S.lockY = null; window.scrollTo(0, y);
}
function scrollY0() { return S.lockY != null ? S.lockY : window.scrollY; }
/* --- Tipp-Feedback: kleiner Hüpfer statt Vibration --- */
function popEl(el) { if (!el || reduce || !el.animate) return; el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.4,.5,1)' }); }
function hearts(rc, n, set) {
  if (reduce) return; set = set || ['💗', '💖', '💕', '❤️'];
  for (var i = 0; i < (n || 7); i++) {
    var f = document.createElement('span'); f.className = 'flyh'; f.textContent = set[i % set.length];
    f.style.left = (rc.left + rc.width / 2 - 12) + 'px'; f.style.top = (rc.top + rc.height / 2 - 12) + 'px';
    f.style.setProperty('--x', (Math.random() * 180 - 90) + 'px'); f.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg'); f.style.animationDelay = (i * 55) + 'ms';
    document.body.appendChild(f); setTimeout(function (x) { x.remove(); }.bind(null, f), 1900);
  }
}
/* --- Tages-Log: Stimmung + Anzahl Fotos pro Tag (klein, für Stimmungs-Kalender und „Euer Jahr“) --- */
var MOODC = { '🦦': '#8e6bd8', '🥰': '#e0728a', '😊': '#eeb3c0', '😐': '#c9bfc4', '😔': '#5a84b8', '😴': '#a9c0dc' };
function dkey(d) { return 'd' + d.replace(/-/g, ''); }
function dayEntry(d, r) {
  var ps = photosOf(d, r);
  if (ps.length) return { m: moodPhoto(d, r).mood || '', n: ps.length };
  var l = (cget('log') || {})[dkey(d)]; return l && l[r] ? l[r] : null;
}
/* Eigene Fotos ins Log nachtragen (nur die eigene Rolle, damit sich nichts überschreibt) */
function syncLog() {
  if (!S.role) return;
  var log = cget('log') || {}, seen = {};
  Object.keys(S.photos).forEach(function (k) { var p = S.photos[k]; if (p.role === S.role) seen[p.date] = 1; });
  Object.keys(seen).forEach(function (d) {
    var ps = photosOf(d, S.role), cur = log[dkey(d)] && log[dkey(d)][S.role], want = { m: moodPhoto(d, S.role).mood || '', n: ps.length };
    if (!cur || cur.n < want.n || (cur.m !== want.m && cur.n === want.n)) cset('log.' + dkey(d) + '.' + S.role, want);
  });
}
/* --- „Ich denk an dich“-Otter --- */
function thinkOf(r) { var t = cget('think.' + r); return t && t.d === today() ? t : null; }
function thinkCard() {
  var o = other(S.role), pn = NAMES[o], his = thinkOf(o), mine = thinkOf(S.role);
  var txt = his ? '<b>' + pn + ' denkt an dich</b><span>' + (his.n > 1 ? his.n + '× heute 💭' : 'heute 💭') + '</span>'
    : mine ? '<b>Du denkst an ' + pn + '</b><span>' + mine.n + '× heute</span>'
    : '<b>Ich denk an dich</b><span>an ' + pn + ' schicken</span>';
  return '<button class="think' + (his ? ' got' : '') + '" data-act="thinkSend" aria-label="Ich denk an dich senden"><span class="tbub">' + txt + '</span><span class="tbot"><span class="tot">🦦<em>💗</em></span><span class="tbtn">💭</span></span></button>';
}
function checkThink() {
  if (!S.role || S.thinkShowing || $('#party').classList.contains('open') || S.story || S.wrap) return;
  var his = thinkOf(other(S.role)); if (!his) return;
  var seen = 0; try { seen = +localStorage.getItem('el.think') || 0; } catch (e) {}
  if (his.ts <= seen) return;
  try { localStorage.setItem('el.think', his.ts); } catch (e) {}
  showThink(his);
}
function showThink(his) {
  S.thinkShowing = true;
  var el = document.createElement('div'); el.className = 'thinkov';
  el.innerHTML = '<div class="tov"><div class="tsay">Ich denk an dich! 💭<small>' + NAMES[other(S.role)] + (his.n > 1 ? ' · heute schon ' + his.n + '×' : '') + '</small></div><div class="totter">🦦</div></div>';
  document.body.appendChild(el);
  requestAnimationFrame(function () { el.classList.add('on'); var r = el.querySelector('.totter').getBoundingClientRect(); setTimeout(function () { hearts(r, 9); }, 350); });
  var done = function () { if (!el.isConnected) return; el.classList.remove('on'); setTimeout(function () { el.remove(); S.thinkShowing = false; }, 400); };
  el.addEventListener('click', done); setTimeout(done, 3600);
}
/* --- Countdown bis zur nächsten EmLu-Zeit --- */
function cdText(ms) {
  var t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, s = t % 60;
  return (d ? d + ' T ' : '') + pad(h) + ':' + pad(m) + ':' + pad(s);
}
/* --- Selfie-Reaktion --- */
function makeSelfie(v, w, h, mirror) {
  var S0 = 260, c = document.createElement('canvas'); c.width = c.height = S0;
  var x = c.getContext('2d'), s = Math.min(w, h);
  if (mirror) { x.translate(S0, 0); x.scale(-1, 1); }
  x.drawImage(v, (w - s) / 2, (h - s) / 2, s, s, 0, 0, S0, S0);
  return c.toDataURL('image/jpeg', 0.75);
}
function selfies(p) { var o = p && p.selfies || {}; return ['E', 'L'].filter(function (r) { return o[r] && o[r].img; }).map(function (r) { return { r: r, img: o[r].img, ts: o[r].ts }; }); }
function saveSelfie(id, img) {
  var p = S.photos[id]; if (!p) return;
  p.selfies = p.selfies || {}; p.selfies[S.role] = { img: img, ts: Date.now() }; S.dirty = true; saveLocal();
  render(); showPhoto(p, true);
  var b = $('#lb .sfs'); if (b) { popEl(b); hearts(b.getBoundingClientRect(), 5, ['✨', '💗']); }
  if (S.cloud) V.patchPhoto(S.code, id, { ['selfies.' + S.role]: { img: img, ts: Date.now() } }).catch(function () { toast('Selfie nicht gesendet.'); });
}
/* --- Erinnerungen: „Heute vor einem Jahr / Monat“ --- */
function memDates() {
  var t = new Date(), y = new Date(t.getFullYear() - 1, t.getMonth(), t.getDate()), m = new Date(t.getFullYear(), t.getMonth() - 1, t.getDate());
  var out = [];
  if (y.getDate() === t.getDate()) out.push([ymd(y), 'Heute vor einem Jahr']);
  if (m.getDate() === t.getDate()) out.push([ymd(m), 'Heute vor einem Monat']);
  return out;
}
function memoryCard() {
  S.memLoad = S.memLoad || {};
  var ds = memDates(), pick = null;
  ds.forEach(function (x) {
    if (S.cloud && !S.memLoad[x[0]] && x[0] < ymd(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1))) {
      S.memLoad[x[0]] = 1; var nx = new Date(parse(x[0]).getTime() + 86400000);
      V.loadPhotos(S.code, x[0], ymd(nx)).then(function (l) { if (l.length) { l.forEach(setPhoto); if (S.tab === 'home') render(); } }, function () {});
    }
    if (pick) return;
    var o = other(S.role), r = photosOf(x[0], o).length ? o : photosOf(x[0], S.role).length ? S.role : null;
    if (r) pick = { d: x[0], r: r, label: x[1], p: photosOf(x[0], r)[0] };
  });
  if (!pick) return '';
  var p = pick.p, m = MOODS.filter(function (x) { return x[0] === p.mood; })[0];
  return '<button class="mem" data-act="zoom" data-d="' + pick.d + '" data-r="' + pick.r + '" data-i="0"><span class="pol"><img src="' + p.img + '" alt=""></span><span class="mtx"><b>' + pick.label + '</b><span>' +
    parse(pick.d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ' · ' + NAMES[pick.r] + '</span><i>' + (p.mood || '') + ' ' + (p.text ? '„' + esc(p.text) + '“' : (m ? m[1] : '')) + '</i></span></button>';
}
/* --- Stimmungs-Kalender (Galerie) --- */
function moodDot(d) {
  var e = dayEntry(d, 'E'), l = dayEntry(d, 'L'), ce = e && MOODC[e.m], cl = l && MOODC[l.m];
  if (!ce && !cl) return '';
  if (ce && cl) return 'background:linear-gradient(90deg,' + ce + ' 50%,' + cl + ' 50%)';
  return 'background:' + (ce || cl);
}
function moodCal(month) {
  var y = +month.slice(0, 4), mo = +month.slice(5, 7) - 1, first = new Date(y, mo, 1), off = (first.getDay() + 6) % 7, nd = new Date(y, mo + 1, 0).getDate(), used = {}, cells = '', t = today();
  for (var i = 0; i < off; i++) cells += '<i class="x"></i>';
  for (var d = 1; d <= nd; d++) {
    var ds = month + '-' + pad(d), st = moodDot(ds);
    ['E', 'L'].forEach(function (r) { var x = dayEntry(ds, r); if (x && MOODC[x.m]) used[x.m] = 1; });
    cells += '<' + (st ? 'button data-act="storyAt" data-m="' + month + '" data-d="' + ds + '"' : 'i') + ' class="md' + (ds === t ? ' t' : '') + (ds > t ? ' fut' : '') + '" style="' + st + '"><span>' + d + '</span></' + (st ? 'button' : 'i') + '>';
  }
  var leg = MOODS.filter(function (m) { return used[m[0]]; }).map(function (m) { return '<span><b style="background:' + MOODC[m[0]] + '"></b>' + m[0] + ' ' + m[1] + '</span>'; }).join('');
  return '<div class="card moodc"><div class="mch"><b>Stimmungen</b><span><i class="hd"></i>Emma links · Lukas rechts</span></div><div class="mgrid">' + DOW.map(function (x) { return '<em>' + x[0] + '</em>'; }).join('') + cells + '</div>' +
    (leg ? '<div class="mleg">' + leg + '</div>' : '<p class="mute center" style="margin:8px 0 0;font-size:13px">Sobald ihr Fotos postet, färben sich die Tage.</p>') + '</div>';
}
/* --- Date-Glas --- */
function jarList() { var o = cget('ideas') || {}; return Object.keys(o).filter(function (k) { return o[k] && o[k].t; }).map(function (k) { return Object.assign({ id: k }, o[k]); }).sort(function (a, b) { return a.ts - b.ts; }); }
function jarBanner() {
  var n = jarList().length;
  return '<button class="jarb" data-act="jar"><span class="jmini">' + jarBalls(n, true) + '</span><span class="jbt"><b>Date-Glas</b><small>' +
    (n ? n + (n === 1 ? ' Idee' : ' Ideen') + ' drin · keine Ahnung, was ihr macht?' : 'Sammelt hier eure Date-Ideen') + '</small></span><span class="jgo">' + (n ? '🎲 Ziehen' : '+ Idee') + '</span></button>';
}
function jarBalls(n, mini) {
  if (mini) { var cm = ['#e0728a', '#5a84b8', '#8e6bd8', '#eeb3c0', '#a9c0dc'], hm2 = ''; for (var q = 0; q < Math.min(n, 9); q++) hm2 += '<i style="background:' + cm[q % 5] + ';left:' + (5 + (q % 3) * 11) + 'px;bottom:' + (4 + Math.floor(q / 3) * 10) + 'px"></i>'; return hm2; }
  var cols = ['#e0728a', '#5a84b8', '#8e6bd8', '#eeb3c0', '#a9c0dc'], h = '';
  for (var j = 0; j < Math.min(n, 18); j++) h += '<i style="background:' + cols[j % 5] + ';left:' + (8 + (j % 4) * 24 + (Math.floor(j / 4) % 2) * 11) + 'px;bottom:' + (6 + Math.floor(j / 4) * 20) + 'px"></i>';
  return h;
}
function openJar(keepIdea) {
  var l = jarList();
  openSheet('<h3>🫙 Date-Glas</h3><p class="mute" style="margin:-6px 0 6px">Sammelt hier Ideen. Keine Ahnung, was ihr macht? Glas schütteln.</p>' +
    '<button class="jar" id="jar" data-act="jarShake" aria-label="Schütteln">' + jarBalls(l.length) + '</button>' +
    '<div class="jidea" id="jidea">' + (keepIdea ? jideaHtml(keepIdea) : '') + '</div>' +
    (l.length ? '<button class="btn grad" style="width:100%" data-act="jarShake">Schütteln</button>' : '<p class="jempty">Noch leer. Schreibt eure erste Idee rein 💭</p>') +
    '<div class="jadd"><input id="jIn" maxlength="60" placeholder="Neue Idee, z. B. Bowling 🎳" enterkeyhint="done"><button class="btn main" data-act="jarAdd">+</button></div>' +
    (l.length ? '<details class="jlist"><summary>Alle Ideen (' + l.length + ')</summary>' + l.map(function (i) { return '<div class="ji"><span>' + esc(i.t) + '</span><button data-act="jarDel" data-id="' + i.id + '" aria-label="Entfernen">' + XI + '</button></div>'; }).join('') + '</details>' : '') +
    '<button class="btn ghost" style="width:100%;margin-top:12px" data-act="close">Schließen</button>');
  var inp = $('#jIn'); if (inp) inp.addEventListener('keydown', function (k) { if (k.key === 'Enter') { k.preventDefault(); A.jarAdd(); } });
}
function jideaHtml(i) { return '<b>' + esc(i.t) + '</b><div class="row2"><button class="btn ghost" data-act="jarShake">Andere</button><button class="btn lila" data-act="jarPlan" data-id="' + i.id + '">🦦 Einplanen</button></div>'; }
/* --- Euer Jahr (wie Spotify Wrapped): jedes Jahr am Jahrestag, plus „bisher“ in der Galerie --- */
function yearNo() { var s = parse(SINCE), t = parse(today()), n = t.getFullYear() - s.getFullYear(); if (t < new Date(t.getFullYear(), s.getMonth(), s.getDate())) n--; return Math.max(0, n); }
function yearRange(n) { var s = parse(SINCE); return [ymd(new Date(s.getFullYear() + n - 1, s.getMonth(), s.getDate())), ymd(new Date(s.getFullYear() + n, s.getMonth(), s.getDate()))]; }
function addD(d, n) { var x = parse(d); x.setDate(x.getDate() + n); return ymd(x); }
function yearStats(from, to) {
  var end = to < today() ? to : addD(today(), 1), st = { days: 0, tot: 0, E: 0, L: 0, both: 0, moods: {}, moodE: {}, moodL: {}, months: {}, run: 0, best: 0, first: null, last: null, good: [], dates: [] };
  for (var d = from; d < end; d = addD(d, 1)) {
    st.days++;
    var e = dayEntry(d, 'E'), l = dayEntry(d, 'L');
    [['E', e], ['L', l]].forEach(function (x) { if (!x[1]) return; st[x[0]] += x[1].n || 1; st.tot += x[1].n || 1; st.months[d.slice(0, 7)] = (st.months[d.slice(0, 7)] || 0) + (x[1].n || 1); if (x[1].m) { st.moods[x[1].m] = (st.moods[x[1].m] || 0) + 1; st['mood' + x[0]][x[1].m] = (st['mood' + x[0]][x[1].m] || 0) + 1; } });
    if (e || l) { st.dates.push(d); if (!st.first) st.first = d; st.last = d; if ((e && e.m === '🦦') || (l && l.m === '🦦') || (e && e.m === '🥰') || (l && l.m === '🥰')) st.good.push(d); }
    if (e && l) { st.both++; st.run++; st.best = Math.max(st.best, st.run); } else if (d !== today()) st.run = 0;
  }
  var ms = meets().filter(function (m) { return m.date >= from && m.date < end && m.endTs && m.endTs <= Date.now(); }), hrs = 0, lon = 0, wd = {};
  ms.forEach(function (m) { var x = m.endTs - m.startTs; hrs += x; lon = Math.max(lon, x); var k = (parse(m.date).getDay() + 6) % 7; wd[k] = (wd[k] || 0) + 1; });
  st.meets = ms.length; st.hrs = hrs; st.longest = lon; st.wd = Object.keys(wd).sort(function (a, b) { return wd[b] - wd[a]; })[0];
  st.shared = Object.keys(S.events).map(function (k) { return S.events[k]; }).filter(function (e) { return e.kind !== 'meet' && !e.del && e.src !== 'kal' && e.scope === 'shared' && e.date >= from && e.date < end; }).length;
  st.topMonth = Object.keys(st.months).sort(function (a, b) { return st.months[b] - st.months[a]; })[0];
  return st;
}
function pickDates(st) {
  var want = {}, spread = st.dates.length ? st.dates.filter(function (_, i) { return i % Math.max(1, Math.floor(st.dates.length / 9)) === 0; }).slice(0, 9) : [];
  spread.concat(st.good.slice(-6), st.first ? [st.first] : [], st.last ? [st.last] : []).forEach(function (d) { want[d] = 1; });
  if (st.topMonth) st.dates.filter(function (d) { return d.slice(0, 7) === st.topMonth; }).slice(0, 4).forEach(function (d) { want[d] = 1; });
  return Object.keys(want);
}
function loadDates(ds) {
  if (!S.cloud) return Promise.resolve();
  var need = ds.filter(function (d) { return !photosOf(d, 'E').length && !photosOf(d, 'L').length; });
  var all = Promise.all(need.map(function (d) { return V.loadPhotos(S.code, d, addD(d, 1)).then(function (l) { l.forEach(setPhoto); }, function () {}); }));
  return Promise.race([all, new Promise(function (r) { setTimeout(r, 9000); })]);
}
function img1(d) { var p = photosOf(d, 'E')[0] || photosOf(d, 'L')[0]; return p ? p.img : ''; }
function imgs(ds, n) { var out = []; ds.forEach(function (d) { ['E', 'L'].forEach(function (r) { var p = photosOf(d, r)[0]; if (p && out.length < n) out.push(p.img); }); }); return out; }
function openWrap(n, sofar) {
  var rg = yearRange(n), el = document.createElement('div'); el.className = 'wrap open'; el.id = 'wrap';
  el.innerHTML = '<div class="wload"><span class="wotter">🦦</span><b>Euer Jahr wird gepackt …</b></div>'; document.body.appendChild(el); lockScroll('wrap');
  S.wrap = { n: n, i: 0, sofar: sofar, rg: rg };
  var st0 = yearStats(rg[0], rg[1]);
  loadDates(pickDates(st0)).then(function () { if (!S.wrap) return; S.wrap.st = yearStats(rg[0], rg[1]); S.wrap.slides = wrapSlides(S.wrap); wrapShow(0); });
}
function wrapSlides(w) {
  var st = w.st, n = w.n, fmtD = function (d) { return parse(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); };
  var col = imgs(st.dates.filter(function (_, i) { return i % Math.max(1, Math.floor(st.dates.length / 9)) === 0; }), 9);
  var collage = function (list, cls) { return list.length ? '<div class="wcol ' + (cls || '') + '">' + list.map(function (s) { return '<img src="' + s + '" alt="">'; }).join('') + '</div>' : ''; };
  var topM = st.topMonth ? imgs(st.dates.filter(function (d) { return d.slice(0, 7) === st.topMonth; }), 4) : [];
  var moodTop = Object.keys(st.moods).sort(function (a, b) { return st.moods[b] - st.moods[a]; }), mx = moodTop.length ? st.moods[moodTop[0]] : 1;
  var fav = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0] || '–'; };
  var mlabel = function (e) { var m = MOODS.filter(function (x) { return x[0] === e; })[0]; return m ? m[1] : ''; };
  var WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  var title = w.sofar ? 'Euer Jahr bisher' : (n === 1 ? 'Euer erstes Jahr' : 'Euer ' + n + '. Jahr');
  var s = [];
  s.push(['linear-gradient(160deg,#9d78e0,#4b2d8a)', collage(col, 'bgc') + '<div class="wz"><h3>' + (w.sofar ? 'Jahr ' + n + ' · bis heute' : n + (n === 1 ? ' Jahr' : ' Jahre') + ' E/L') + '</h3><div class="whuge sm">' + title + '</div><p>' + fmtD(w.rg[0]) + ' – ' + (w.sofar ? 'heute' : fmtD(addD(w.rg[1], -1))) + '</p><p class="wtap">Tippen zum Weiterblättern ›</p></div>']);
  s.push(['linear-gradient(160deg,#e98aa0,#b54d70)', '<div class="wz"><h3>Ihr seid jetzt</h3><div class="whuge">' + daysTogether() + '</div><p>Tage zusammen. Das sind ' + (daysTogether() * 24).toLocaleString('de-DE') + ' Stunden. 💞</p></div>']);
  s.push(['linear-gradient(160deg,#5a84b8,#2c3e66)', '<div class="wz"><h3>Ihr habt gepostet</h3><div class="whuge">' + st.tot + '</div><p>' + (st.tot === 1 ? 'Foto' : 'Fotos') + ' in diesem Jahr.</p><div class="wbar"><i class="E" style="flex:' + (st.E || 0.01) + '">Emma ' + st.E + '</i><i class="L" style="flex:' + (st.L || 0.01) + '">Lukas ' + st.L + '</i></div><p>An <b>' + st.both + '</b> ' + (st.both === 1 ? 'Tag' : 'Tagen') + ' wart ihr beide dabei.' + (st.E !== st.L ? ' ' + (st.E > st.L ? 'Emma' : 'Lukas') + ' liegt vorne. 😏' : ' Unentschieden! 🤝') + '</p></div>']);
  if (st.topMonth) s.push(['linear-gradient(160deg,#e98aa0,#b54d70)', '<div class="wz"><h3>Euer Foto-Monat</h3><div class="whuge sm">' + MON[+st.topMonth.slice(5, 7) - 1] + '</div><p>' + st.months[st.topMonth] + (st.months[st.topMonth] === 1 ? ' Foto' : ' Fotos') + ' – so viele wie nie.</p>' + collage(topM, 'grid4') + '</div>']);
  s.push(['linear-gradient(160deg,#9d78e0,#4b2d8a)', '<div class="wz"><h3>EmLu-Zeit 🦦</h3>' + (st.meets ? '<div class="whuge">' + st.meets + '</div><p>' + 'Treffen' + ', zusammen <b>' + Math.round(st.hrs / 3600000) + (Math.round(st.hrs / 3600000) === 1 ? ' Stunde' : ' Stunden') + '</b>.</p><p>Längstes: ' + dur(st.longest) + '.' + (st.wd != null ? '<br>Lieblingstag: ' + WD[st.wd] + '.' : '') + '</p>' : '<div class="whuge sm">Noch keine</div><p>Drückt beim nächsten Treffen auf den Otter-Knopf, dann steht hier nächstes Jahr eure Zahl.</p>') + '</div>']);
  if (moodTop.length) s.push(['linear-gradient(160deg,#5a84b8,#2c3e66)', '<div class="wz"><h3>Eure Lieblings-Stimmung</h3><div class="whuge">' + moodTop[0] + '</div><p>„' + mlabel(moodTop[0]) + '“ – ' + st.moods[moodTop[0]] + '×</p><div class="wmb">' + moodTop.map(function (m) { return '<div><span>' + m + '</span><i style="width:' + Math.max(6, st.moods[m] / mx * 100) + '%;background:' + (MOODC[m] || '#fff') + '"></i><b>' + st.moods[m] + '</b></div>'; }).join('') + '</div><p>Emma meistens ' + fav(st.moodE) + ' · Lukas meistens ' + fav(st.moodL) + '</p></div>']);
  var px = ''; for (var d = w.rg[0]; d < w.rg[1]; d = addD(d, 1)) { var dot = d <= today() ? moodDot(d) : ''; px += '<i style="' + dot + '"></i>'; }
  s.push(['linear-gradient(160deg,#2b2327,#4a3b44)', '<div class="wz"><h3>Euer Jahr in Farben</h3><p>Jedes Kästchen ein Tag, gefärbt nach eurer Stimmung.</p><div class="wpx">' + px + '</div></div>']);
  s.push(['linear-gradient(160deg,#e98aa0,#b54d70)', '<div class="wz"><h3>Längste Serie</h3><div class="whuge">🔥 ' + st.best + '</div><p>' + (st.best === 1 ? 'Tag' : 'Tage') + ' am Stück, an denen ihr beide ein Foto gepostet habt.</p>' + (st.shared ? '<p>Und ihr hattet <b>' + st.shared + '</b> ' + (st.shared === 1 ? 'gemeinsamen Termin' : 'gemeinsame Termine') + ' im Kalender.</p>' : '') + '</div>']);
  if (st.first && st.last && st.first !== st.last) s.push(['linear-gradient(160deg,#5a84b8,#2c3e66)', '<div class="wz"><h3>Vom ersten bis zum neuesten Foto</h3><div class="wtwo"><figure><img src="' + img1(st.first) + '" alt=""><figcaption>' + fmtD(st.first) + '</figcaption></figure><figure><img src="' + img1(st.last) + '" alt=""><figcaption>' + fmtD(st.last) + '</figcaption></figure></div></div>']);
  var good = imgs(st.good.slice(-6), 6);
  if (good.length >= 2) s.push(['linear-gradient(160deg,#9d78e0,#4b2d8a)', '<div class="wz"><h3>Eure Hammer-gut-Momente 🦦</h3>' + collage(good, 'grid6') + '</div>']);
  s.push(['linear-gradient(160deg,#9d78e0,#4b2d8a)', collage(col, 'bgc') + '<div class="wz"><div class="whuge sm">' + (w.sofar ? 'Und es geht weiter 💞' : 'Auf Jahr ' + (n + 1) + ' 💞') + '</div><p>Mach einen Screenshot und schick ihn ' + NAMES[other(S.role)] + '. 🦦</p></div>']);
  return s;
}
function wrapShow(i) {
  var w = S.wrap, el = $('#wrap'); if (!w || !el) return;
  if (i < 0) i = 0;
  if (i >= w.slides.length) return closeWrap();
  w.i = i; el.style.background = w.slides[i][0];
  el.innerHTML = '<div class="bars">' + w.slides.map(function (_, k) { return '<i class="' + (k < i ? 'done' : k === i ? 'run' : '') + '"><b></b></i>'; }).join('') + '</div>' +
    '<button class="x xb" data-act="wclose" aria-label="Schließen">' + XI + '</button><div class="wsl">' + w.slides[i][1] + '</div>';
  clearTimeout(w.t); w.t = setTimeout(function () { wrapShow(w.i + 1); }, 6500);
}
function closeWrap() { if (!S.wrap) return; clearTimeout(S.wrap.t); S.wrap = null; var el = $('#wrap'); if (el) { el.classList.add('out'); setTimeout(function () { el.remove(); }, 300); } unlockScroll('wrap'); }
function checkWrap() {
  var n = yearNo(); if (!n || S.wrap || $('#party').classList.contains('open') || S.story) return;
  var rg = yearRange(n + 1); if (today() >= addD(rg[0], 30)) return;
  var seen = 0; try { seen = +localStorage.getItem('el.wrap') || 0; } catch (e) {}
  if (seen >= n) return;
  try { localStorage.setItem('el.wrap', n); } catch (e) {}
  openWrap(n, false);
}
/* --- Runterziehen zum Aktualisieren --- */
function refreshAll() {
  if (S.cloud && S.code && S.role) start();
  if (S.cloud) { S.mload = {}; S.memLoad = {}; }
  if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update().catch(function () {}); });
  return new Promise(function (r) { setTimeout(r, 1100); });
}

function saveFile(blob, name) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Bild wird gespeichert');
}
function shareOrSave(file, blob, name) {
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(function (e) { if (!e || e.name !== 'AbortError') saveFile(blob, name); });
  saveFile(blob, name);
}
var A = {
  tab: function (t) { if (S.tab === t.dataset.t) return window.scrollTo({ top: 0, behavior: 'smooth' }); S.tab = t.dataset.t; S.anim = 'view'; closeStory(); window.scrollTo(0, 0); render(); },
  filter: function (t) { S.filter = t.dataset.f; render(); },
  sel: function (t) { S.sel = t.dataset.d; S.anim = 'sel'; var d = parse(S.sel); if (d.getMonth() !== S.month.getMonth()) S.month = new Date(d.getFullYear(), d.getMonth(), 1); render(); },
  mprev: function () { S.month = new Date(S.month.getFullYear(), S.month.getMonth() - 1, 1); S.sel = ymd(S.month); S.anim = 'R'; render(); },
  mnext: function () { S.month = new Date(S.month.getFullYear(), S.month.getMonth() + 1, 1); S.sel = ymd(S.month); S.anim = 'L'; render(); },
  add: function () { openEvent(null); },
  allday: function () { $('#eTm').value = ''; $('#eEnd').value = ''; },
  addToday: function () { S.sel = today(); openEvent(null); },
  edit: function (t) { openEvent(S.events[t.dataset.id]); },
  scope: function (t) {
    var tt = $('#eT');
    if (t.dataset.s === 'meet' && !tt.value.trim()) tt.value = 'EmLu-Zeit 🦦';
    else if (t.dataset.s !== 'meet' && tt.value === 'EmLu-Zeit 🦦') tt.value = '';
    var rf = $('#repF'); if (rf) rf.style.display = t.dataset.s === 'meet' ? 'none' : '';
    $('#sheet').dataset.scope = t.dataset.s; Array.prototype.forEach.call($('#scopeSeg').children, function (b) { b.classList.toggle('on', b === t); }); },
  saveEv: saveEvent, del: delEvent, close: closeSheet,
  pick: function () { if (photosOf(today(), S.role).length >= MAXDAY) return toast('Heute sind schon ' + MAXDAY + ' Fotos drin. Morgen geht es weiter.'); openCamera(); },
  camClose: closeCamera, shoot: shoot, camNative: function () { S.camKeep = true; closeCamera(); S.camKeep = false; $('#file').click(); },
  zoom: function (t) {
    var p = photosOf(t.dataset.d, t.dataset.r)[+t.dataset.i || 0]; if (!p) return;
    var from = (t.querySelector('img') || t).getBoundingClientRect();
    $('#lb').scrollTop = 0; showPhoto(p);
    var pic = $('#lb .pic'); if (!pic || reduce || !pic.animate) return;
    var to = pic.getBoundingClientRect(); if (!to.width) return;
    pic.animate([{ transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ',' + (from.height / to.height) + ')', transformOrigin: '0 0', borderRadius: '24px' },
      { transform: 'none', transformOrigin: '0 0', borderRadius: '18px' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' });
  },
  shot: function () { openShot(); },
  stPick: function (t) { if (!S.shot) return; S.shot.sel = t.dataset.k; document.querySelectorAll('#stChips .stc').forEach(function (b) { b.classList.toggle('on', b === t); }); shotShow(); },
  stPhoto: function () { var i = $('#stFile'); if (i) { i.value = ''; i.click(); } },
  stShare: function () {
    if (!S.shot) return; var b = S.shot.files[S.shot.sel]; if (!b) return;
    var name = 'EL-' + daysTogether() + '-Tage-' + S.shot.sel + '.jpg', file;
    try { file = new File([b], name, { type: 'image/jpeg' }); } catch (e) {}
    shareOrSave(file, b, name);
  },
  dl: function (t) {
    var p = S.photos[t.dataset.id]; if (!p) return;
    var name = 'EL-' + p.date + '-' + NAMES[p.role] + '.jpg';
    var bin = atob(p.img.split(',')[1]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    var blob = new Blob([arr], { type: 'image/jpeg' }), file;
    try { file = new File([blob], name, { type: 'image/jpeg' }); } catch (e) {}
    shareOrSave(file, blob, name);
  },
  lbprev: function () { lbStep(-1); }, lbnext: function () { lbStep(1); },
  lbclose: function () {
    var lb = $('#lb'), p = S.photos[S.lbId], pic = $('#lb .pic');
    var done = function () { lb.classList.remove('open', 'closing'); if (pic) pic.style.visibility = ''; S.lbId = null; unlockScroll('lb'); };
    var card = p && pic && !reduce && pic.animate ? document.querySelector('#app .ph[data-d="' + p.date + '"][data-r="' + p.role + '"] img') : null;
    if (!card) return done();
    var to = card.getBoundingClientRect(), from = pic.getBoundingClientRect();
    if (!from.width || to.bottom < 0 || to.top > innerHeight) return done();
    lb.classList.add('closing');
    var a = pic.animate([{ transform: 'none', transformOrigin: '0 0', borderRadius: '22px' }, { transform: 'translate(' + (to.left - from.left) + 'px,' + (to.top - from.top) + 'px) scale(' + (to.width / from.width) + ',' + (to.height / from.height) + ')', transformOrigin: '0 0', borderRadius: '24px' }], { duration: 340, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
    a.onfinish = function () { done(); a.cancel(); };
  },
  react: function (t) {
    var p = S.photos[t.dataset.id]; if (!p) return;
    var cur = p.reactions && p.reactions[S.role], val = cur === t.dataset.e ? '' : t.dataset.e;
    var rc = t.getBoundingClientRect();
    p.reactions = p.reactions || {}; p.reactions[S.role] = val; saveLocal(); showPhoto(p); render();
    if (val && !reduce) burst(val, rc);
    if (S.cloud) V.react(S.code, p.id, S.role, val).catch(function () { toast('Reaktion nicht gesendet.'); });
  },
  mood: function (t) { S.mood = t.dataset.m; Array.prototype.forEach.call($('#moods').children, function (b) { b.classList.toggle('on', b === t); }); },
  post: function () {
    if (!S.draft) return;
    var first = !photosOf(today(), S.role).length;
    if (first && !S.mood) { $('#pErr').textContent = 'Wähle bitte eine Stimmung.'; return; }
    var d = today(), now = Date.now(), p = { id: d + '_' + S.role + '_' + now, date: d, role: S.role, img: S.draft, mood: first ? S.mood : '', text: first ? $('#pT').value.trim() : '', ts: now };
    setPhoto(p); S.si[d + '_' + S.role] = 0; S.draft = null; saveLocal(); closeSheet(); S.anim = 'post'; render(); setTimeout(syncLog, 300);
    if (S.cloud) {
      var prev = S.couple && S.couple.streak && S.couple.streak[S.role], n = localStreak(S.role);
      if (prev && prev.last === d) n = Math.max(n, prev.n);
      else if (prev && prev.last === yesterday()) n = Math.max(n, prev.n + 1);
      V.setCouple(S.code, { ['streak.' + S.role]: { last: d, n: n, best: Math.max(n, prev && prev.best || 0, prev && prev.n || 0) } }).catch(function () {});
    }
    if (S.cloud && !navigator.onLine) toast('Gespeichert. Wird gesendet, sobald du wieder Internet hast.');
    if (S.cloud) V.savePhoto(S.code, p).then(function () { toast('Gepostet'); }, function () { toast('Posten hat nicht geklappt.'); }); else toast('Gepostet');
  },
  story: function (t) { openStory(t.dataset.m); }, storyAt: function (t) { openStory(t.dataset.m, t.dataset.d); }, snext: function () { storyStep(1); }, sprev: function () { storyStep(-1); }, sclose: closeStory,
  introClose: function () { $('#intro').classList.remove('open'); if (!S.introSeen) { S.introSeen = true; saveState(); } toast('Willkommen, ' + NAMES[S.role] + '!'); },
  partyClose: function () { $('#party').classList.remove('open'); setTimeout(checkWrap, 600); },
  ver: function () { S.verTaps = (S.verTaps || 0) + 1; var r = $('#restartBtn'); if (S.verTaps >= 7 && r) { r.style.display = ''; S.verTaps = 0; } },
  restart: async function () {
    var b = $('#restartBtn');
    if (b.dataset.ask !== '1') { b.dataset.ask = '1'; b.textContent = 'Wirklich? Alle Fotos und Termine sind dann weg.'; return; }
    if (S.busy) return; S.busy = true;
    try {
      if (S.unsub) S.unsub(); dropHelper(); S.photos = {}; S.dirty = true; S.events = {}; S.couple = null; S.key = null; S.keySaved = false; S.mload = {}; S.memLoad = {}; S.si = {}; S.gm = ''; S.gd = ''; S.loaded = false; forgetDevice(true);
      S.code = await V.createCouple(S.role); saveState(); if (S.bg) await V.setBg(S.code, S.bg).catch(function () {}); start(); closeSheet(); render(); openInvite(true);
    } catch (e) { toast('Neu starten hat nicht geklappt.'); }
    S.busy = false;
  },
  emlu: function (t) {
    var a = activeMeet(), now = Date.now(), rc = t.getBoundingClientRect();
    if (a) {
      if (t.dataset.ask !== '1') { t.dataset.ask = '1'; t.querySelector('.ego').textContent = 'Sicher?'; setTimeout(function () { if (t.isConnected) { t.dataset.ask = ''; t.querySelector('.ego').textContent = 'Beenden'; } }, 3000); return; }
      var e = Object.assign({}, a, { end: hm(now), endTs: now, ts: now });
      S.events[e.id] = e; saveLocal(); render(); toast('Schön war\'s 💜 ' + dur(now - a.startTs) + ' EmLu-Zeit');
      if (S.cloud) V.saveEvent(S.code, e).catch(function () { toast('Speichern hat nicht geklappt.'); });
      return;
    }
    var ev = { id: 'm' + now, kind: 'meet', scope: 'shared', owner: S.uid, role: S.role, title: 'EmLu-Zeit 🦦', date: today(), time: hm(now), end: '', note: '', startTs: now, endTs: 0, ts: now };
    S.events[ev.id] = ev; saveLocal(); render(); if (!reduce) burst('🦦', rc); toast('EmLu-Zeit läuft 💜 Viel Spaß euch!');
    if (S.cloud) V.saveEvent(S.code, ev).catch(function () { toast('Speichern hat nicht geklappt.'); });
  },
  meets: openMeets,
  gy: function (t) { var y = t.dataset.y, cur = today().slice(0, 7), ms = [cur].concat(pastMonths()).filter(function (m) { return m.slice(0, 4) === y; }); S.gm = ms[0] || S.gm; render(); },
  gm: function (t) { S.gm = t.dataset.m; S.gd = ''; render(); },
  gday: function (t) { S.gd = t.dataset.d; render(); var g = $('#app .gday'); if (g) g.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); },
  bgPick: function () { closeSheet(); $('#bgFile').click(); },
  bgRot: function () {
    var b = S.bgSrc, c = document.createElement('canvas'); c.width = b.height; c.height = b.width;
    var x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(b, 0, 0);
    S.bgSrc = c; S.bgPos = bgDef(c); openBgSheet();
  },
  bgSave: function () {
    var img = makeBg(S.bgSrc, S.bgPos); S.bgSrc = null; closeSheet(); setBgImg(img);
    if (S.cloud) V.setBg(S.code, img).then(function () { toast('Hintergrund gespeichert'); }, function () { toast('Hintergrund konnte nicht hochgeladen werden.'); });
    else toast('Hintergrund gespeichert');
  },
  bgDel: function () { setBgImg(null); closeSheet(); if (S.cloud) V.setBg(S.code, '').catch(function () {}); toast('Hintergrund entfernt'); },
  settings: openSettings, invite: function () { openInvite(false); },
  copy: function () { (navigator.clipboard ? navigator.clipboard.writeText(inviteLink()) : Promise.reject()).then(function () { toast('Link kopiert'); }, function () { toast('Kopieren geht hier nicht – nimm den Code.'); }); },
  share: function () { if (navigator.share) navigator.share({ title: 'E/L Planer', text: 'Komm in unseren Planer:', url: inviteLink() }).catch(function () {}); else A.copy(); },
  swap: function () { S.role = other(S.role); S.uid = S.role; saveState(); closeSheet(); render(); },
  leave: function () {
    var b = $('#leaveBtn');
    if (b.dataset.ask !== '1') { b.dataset.ask = '1'; b.textContent = 'Sicher? Daten bleiben online erhalten.'; return; }
    if (S.unsub) S.unsub();
    dropHelper(); S.mload = {}; S.memLoad = {}; S.si = {}; S.gm = ''; S.gd = ''; S.loaded = false;
    S.role = null; S.code = null; S.key = null; S.keySaved = false; S.photos = {}; S.dirty = true; S.events = {}; S.couple = null; forgetDevice(); if (S.bg) setBgImg(null); saveState();
    if (!S.cloud) { try { localStorage.removeItem(LD); } catch (e) {} }
    closeSheet(); render();
  },
  lrole: function (t) { chooseLocalRole(t.dataset.r); },
  rescue: function () { closeSheet(); setTimeout(openRescue, 0); },
  rescueScreen: function () { S.screen = 'rescue'; render(); },
  recover: recoverPlace,
  copyKey: function () { (navigator.clipboard ? navigator.clipboard.writeText(rescueCode()) : Promise.reject()).then(function () { toast('Notfall-Code kopiert'); }, function () { toast('Kopieren geht hier nicht – mach einen Screenshot.'); }); },
  kal: function () { closeSheet(); setTimeout(openKal, 0); },
  kalOn: function () {
    V.makeHelper(S.code, S.role).then(function (k) { S.helper = k; saveState(); closeSheet(); setTimeout(openKal, 0); },
      function () { toast('Hat nicht geklappt. Sind die neuen Regeln in Firebase drin?'); });
  },
  kalOff: function () {
    var k = S.helper; S.helper = null; saveState(); closeSheet(); toast('Kalender-Helfer ist aus.');
    if (k) V.delHelper(k).catch(function () {});
  },
  kalCopy: function () { (navigator.clipboard ? navigator.clipboard.writeText(kalText()) : Promise.reject()).then(function () { toast('Anleitung kopiert'); }, function () { toast('Kopieren geht hier nicht – mach einen Screenshot.'); }); },
  keyDone: function () { S.keySaved = true; saveState(); closeSheet(); render(); toast('Super, dann bist du abgesichert.'); },
  newplan: function () { S.screen = 'role'; render(); },
  havecode: function () { S.screen = 'code'; render(); },
  back: function () { S.screen = ''; render(); },
  create: function (t) { createCouple(t.dataset.r); },
  join: function () { var v = $('#codeIn').value; if (v.trim()) joinCouple(v); },
  acceptInvite: function () { joinCouple(S.pending); },
  retry: function () { S.fatal = ''; boot(); }
};

Object.assign(A, {
  thinkSend: function (t) {
    var r = S.role, cur = thinkOf(r), rc = t.getBoundingClientRect(), tot = $('#app .think .tot');
    cset('think.' + r, { d: today(), n: (cur ? cur.n : 0) + 1, ts: Date.now() });
    hearts(rc, 7); render(); var nt = $('#app .think .tot'); if (nt) nt.classList.add('wave');
    toast(NAMES[other(r)] + ' sieht gleich deinen Otter 💭');
  },
  selfie: function (t) { S.camMode = t.dataset.id; openCamera(); },
  wrapOpen: function (t) { openWrap(+t.dataset.n, t.dataset.s === '1'); },
  wclose: closeWrap,
  jar: function () { openJar(); },
  jarAdd: function () { var v = ($('#jIn') || {}).value; v = (v || '').trim(); if (!v) return; cset('ideas.i' + Date.now().toString(36), { t: v, by: S.role, ts: Date.now() }); openJar(); toast('Ab ins Glas 🫙'); },
  jarDel: function (t) { cset('ideas.' + t.dataset.id, null); openJar(); },
  jarShake: function () {
    var l = jarList(); if (!l.length) return toast('Das Glas ist noch leer.');
    var j = $('#jar'); if (j) { j.classList.remove('shake'); void j.offsetWidth; j.classList.add('shake'); }
    var last = S.jarLast, pick = l[Math.floor(Math.random() * l.length)];
    if (l.length > 1) while (pick.id === last) pick = l[Math.floor(Math.random() * l.length)];
    S.jarLast = pick.id;
    setTimeout(function () { var b = $('#jidea'); if (!b) return; b.innerHTML = jideaHtml(pick); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }, reduce ? 0 : 650);
  },
  jarPlan: function (t) {
    var i = (cget('ideas') || {})[t.dataset.id]; if (!i) return;
    closeSheet(); S.jarPlan = t.dataset.id; if (S.sel < today()) S.sel = today();
    setTimeout(function () { openEvent(null); var b = $('#scopeSeg [data-s=meet]'); if (b) A.scope(b); $('#eT').value = i.t; }, 0);
  }
});
function dblHeart(id, e) {
  var p = S.photos[id]; if (!p || p.role === S.role) return;
  var h = document.createElement('div'); h.className = 'bigheart'; h.textContent = '❤️'; h.style.left = e.clientX + 'px'; h.style.top = e.clientY + 'px';
  document.body.appendChild(h); setTimeout(function () { h.remove(); }, 1000);
  p.reactions = p.reactions || {};
  if (p.reactions[S.role] !== '❤️') { p.reactions[S.role] = '❤️'; saveLocal(); render(); if (S.lbId === id) showPhoto(p, true); if (S.cloud) V.react(S.code, id, S.role, '❤️').catch(function () { toast('Reaktion nicht gesendet.'); }); }
}
document.addEventListener('click', function (e) {
  if (S.noClick && Date.now() - S.noClick < 400) return;
  if (e.target.id === 'sheet') return softClose();
  var t = e.target.closest('[data-act]');
  if (S.wrap && e.target.closest('#wrap')) { if (t && t.dataset.act === 'wclose') return closeWrap(); if (!S.wrap.slides) return; return wrapShow(S.wrap.i + (e.clientX < innerWidth / 3 ? -1 : 1)); }
  var dt = e.target.closest('[data-dbl]');
  if (dt) {
    var now = Date.now(), id = dt.dataset.dbl;
    if (S.lastTap && S.lastTap.id === id && now - S.lastTap.t < 320) { clearTimeout(S.tapTimer); S.lastTap = null; return dblHeart(id, e); }
    S.lastTap = { id: id, t: now };
    if (t && A[t.dataset.act]) { var act = t.dataset.act, sel = '#app [data-dbl="' + id + '"]'; clearTimeout(S.tapTimer); S.tapTimer = setTimeout(function () { var f = t.isConnected ? t : document.querySelector(sel); if (f) A[act](f); }, 270); }
    return;
  }
  if (t && A[t.dataset.act]) return A[t.dataset.act](t);
  if (e.target.id === 'lb') A.lbclose();
});

/* Gesten: Kalender wischen = Monat wechseln, Blatt nach unten wischen = schließen */
var tx = null;
document.addEventListener('touchstart', function (e) {
  var t = e.touches[0]; tx = { x: t.clientX, y: t.clientY, el: e.target, top: (e.target.closest('.sheet') || {}).scrollTop || 0 };
  tx.pullOk = !S.refreshing && window.scrollY <= 0 && !Object.keys(S.locks).length && !S.wrap && !S.story && !!e.target.closest('#app') && !e.target.closest('.tabs,input,textarea') && !$('#cam').classList.contains('open') && !$('#party').classList.contains('open') && !!$('#pw');
}, { passive: true });
document.addEventListener('touchmove', function (e) {
  if (!tx) return; var t = e.touches[0], dy = t.clientY - tx.y, dx = t.clientX - tx.x;
  if (tx.pullOk && !tx.pull && !tx.drag && dy > 6 && Math.abs(dy) > Math.abs(dx) * 1.4 && window.scrollY <= 0) { tx.pull = $('#pw'); tx.py = t.clientY; tx.pull.style.transition = 'none'; ptrEl().classList.add('on'); }
  if (tx.pull) {
    var pd = Math.min(120, Math.max(0, t.clientY - tx.py) * 0.45), o = ptrEl(); tx.pd = pd;
    tx.pull.style.transform = 'translateY(' + pd + 'px)';
    o.style.transform = 'translate(-50%,' + (pd - 50) + 'px) rotate(' + (pd * 3) + 'deg) scale(' + Math.min(1, .4 + pd / 110) + ')'; o.style.opacity = Math.min(1, pd / 50);
    if (pd >= 64 && !tx.armed) { tx.armed = true; popEl(o.firstChild); }
    if (pd < 64) tx.armed = false;
    return;
  }
  if (!tx.drag) {
    var sh = tx.el.closest('.sheet'), lb = tx.el.closest('.lb.open');
    if (dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.3 && !tx.el.closest('input,textarea,.bgpv')) {
      if (sh && sh.scrollTop <= 0) tx.drag = sh;
      else if (lb && lb.scrollTop <= 0 && !tx.el.closest('.reply')) tx.drag = lb.querySelector('.lbw');
    }
    if (tx.drag) { tx.drag.style.transition = 'none'; tx.y0 = t.clientY; tx.t0 = Date.now(); }
  }
  if (tx.drag) {
    var d = Math.max(0, t.clientY - tx.y0); tx.dd = d;
    tx.drag.style.transform = 'translateY(' + d + 'px)' + (tx.drag.classList.contains('lbw') ? ' scale(' + Math.max(.85, 1 - d / 1500) + ')' : '');
    if (tx.drag.classList.contains('lbw')) $('#lb').style.backgroundColor = 'rgba(18,13,20,' + Math.max(.3, 1 - d / 400) + ')';
  }
}, { passive: true });
document.addEventListener('touchend', function (e) {
  if (tx && tx.pull) {
    var pw = tx.pull, o = ptrEl(), go = (tx.pd || 0) >= 64; tx = null;
    pw.style.transition = 'transform .4s cubic-bezier(.2,.9,.25,1)'; o.style.transition = 'transform .4s cubic-bezier(.2,.9,.25,1), opacity .3s';
    var reset = function () { pw.style.transform = ''; o.style.transform = ''; o.style.opacity = ''; o.classList.remove('spin', 'on'); setTimeout(function () { pw.style.transition = ''; o.style.transition = ''; }, 420); };
    if (!go) return reset();
    S.refreshing = true; pw.style.transform = 'translateY(58px)'; o.style.transform = 'translate(-50%,8px)'; o.style.opacity = 1; o.classList.add('spin');
    refreshAll().then(function () { S.refreshing = false; reset(); render(); toast('Alles aktuell ✓'); });
    return;
  }
  if (tx && tx.drag) {
    var el = tx.drag, d = tx.dd || 0, v = d / Math.max(1, Date.now() - tx.t0), isLb = el.classList.contains('lbw'); tx = null;
    var close = d > 110 || v > 0.6;
    el.style.transition = '';
    if (isLb && close) { A.lbclose(); setTimeout(function () { el.style.transform = ''; $('#lb').style.backgroundColor = ''; }, 320); return; }
    el.style.transform = '';
    if (isLb) $('#lb').style.backgroundColor = '';
    else if (close) softClose();
    return;
  }
  if (!tx) return; var t = e.changedTouches[0], dx = t.clientX - tx.x, dy = t.clientY - tx.y, el = tx.el; tx = null;
  if (el.closest('.grid') && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) return (dx < 0 ? A.mnext : A.mprev)();
  var stw = el.closest('[data-stack]');
  if (stw && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    var key = stw.dataset.stack, n = photosOf(key.slice(0, 10), key.slice(11)).length; if (n < 2) return;
    S.si[key] = ((S.si[key] || 0) + (dx < 0 ? 1 : -1) + n) % n; S.anim = 'stack:' + key + ':' + (dx < 0 ? 'n' : 'p'); S.noClick = Date.now(); render(); return;
  }
  if (el.closest('.lb .picw') && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { S.noClick = Date.now(); lbStep(dx < 0 ? 1 : -1); }
}, { passive: true });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
/* Beim Runterziehen/Fenster-Wischen nichts anderes mitscrollen lassen */
document.addEventListener('touchmove', function (e) { if (tx && (tx.drag || tx.pull)) e.preventDefault(); }, { passive: false });
function ptrEl() { var o = $('#ptr'); if (!o) { o = document.createElement('div'); o.id = 'ptr'; o.innerHTML = '<span>🦦</span>'; document.body.appendChild(o); } return o; }
/* Kleiner Hüpfer auf wichtigen Knöpfen */
document.addEventListener('click', function (e) { var b = e.target.closest('.btn,.emlu,.think,.jarb,.gmo button,.gyr button,.chip,.add,.icon-btn,.plus,.wchip,.jarrow,.rrow button,.moods button,.seg button'); if (b) popEl(b); }, true);
setInterval(tickSince, 1000);
var lastSY = 0;
window.addEventListener('scroll', function () {
  var y = window.scrollY, m = $('#mini'); if (m) m.classList.toggle('show', y > 56);
  if (S.lockY == null) {
    var sm = y > lastSY + 4 && y > 140 ? true : (y < lastSY - 4 || y < 80) ? false : !!S.tabSmall;
    if (sm !== !!S.tabSmall) { S.tabSmall = sm; var tb = document.querySelector('.tabs'); if (tb) tb.classList.toggle('small', sm); }
  }
  lastSY = y;
}, { passive: true });
var lastDay = today();
function newDay() {
  if (document.hidden || today() === lastDay || $('#sheet').classList.contains('open') || $('#cam').classList.contains('open')) return;
  lastDay = today(); S.sel = today(); S.month = new Date(new Date().getFullYear(), new Date().getMonth(), 1); render(); checkParty();
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) tickSince(); newDay(); });
setInterval(newDay, 30000);
if ('serviceWorker' in navigator) {
  var hadSW = !!navigator.serviceWorker.controller, swReloaded = false;
  navigator.serviceWorker.register('sw.js').then(function (r) { document.addEventListener('visibilitychange', function () { if (!document.hidden) r.update().catch(function () {}); }); }, function () {});
  // neue Version übernommen → einmal neu laden, damit sofort der neue Code läuft
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSW && !swReloaded && !S.draft && !$('#sheet').classList.contains('open')) { swReloaded = true; location.reload(); } });
}
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) { window.__EL = { S: S, render: render, jarList: jarList, $: $ }; window.__FL = function (n) { return flameSvg(n, flameSize(n)); }; }
boot();
})();
