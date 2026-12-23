// ===== NET START =====
// Eigener Routenfinder: lädt das Wegenetz (OpenStreetMap, Vektorkacheln von OpenFreeMap, Schema OpenMapTiles) in den Browser
// und fährt die Figur direkt darauf nach – ohne Wegpunkte, also ohne „kurz hin und wieder zurück“.
const Net = (() => {
  const D2R = Math.PI / 180, EXT = 4096, Z = 14, WORLD = EXT * 2 ** Z, CIRC = 40075016.686;
  const lonX = lon => (lon + 180) / 360 * WORLD, latY = lat => (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2 * WORLD;
  const xLon = x => x / WORLD * 360 - 180, yLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) / D2R;

  // ---------- Vektorkachel lesen (nur Ebene „transportation“, nur Linien) ----------
  const TD = new TextDecoder();
  function reader(b) {
    let p = 0;
    const u = () => { let r = 0, s = 1, x; do { x = b[p++]; r += (x & 127) * s; s *= 128; } while (x > 127); return r; };
    const skip = w => { if (w === 0) u(); else if (w === 2) { const n = u(); p += n; } else if (w === 5) p += 4; else if (w === 1) p += 8; else throw new Error('Kachel nicht lesbar'); };
    return { u, skip, get p() { return p; }, set p(v) { p = v; }, sub: () => { const n = u(), s = b.subarray(p, p + n); p += n; return s; } };
  }
  function value(b) {
    const r = reader(b); let v = null;
    while (r.p < b.length) { const t = r.u(), f = t >> 3;
      if (f === 1) v = TD.decode(r.sub()); else if (f === 4 || f === 5) v = r.u(); else if (f === 6) { const n = r.u(); v = n % 2 ? -(n + 1) / 2 : n / 2; } else if (f === 7) v = !!r.u(); else r.skip(t & 7); }
    return v;
  }
  // Ergebnis: Liste {a: Merkmale, l: [[x, y, …] …]} in ganzzahligen Weltkoordinaten (Zoom 14 × 4096)
  function decodeTile(buf, z, tx, ty) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), r = reader(b), out = [], mul = 2 ** (Z - z);
    while (r.p < b.length) {
      const t = r.u(); if (t >> 3 !== 3) { r.skip(t & 7); continue; }
      const L = r.sub(), q = reader(L), keys = [], vals = [], feats = []; let name = '', ext = 4096;
      while (q.p < L.length) { const k = q.u(), f = k >> 3; if (f === 1) { name = TD.decode(q.sub()); if (name !== 'transportation') break; } else if (f === 2) feats.push(q.sub()); else if (f === 3) keys.push(TD.decode(q.sub())); else if (f === 4) vals.push(q.sub()); else if (f === 5) ext = q.u(); else q.skip(k & 7); }
      if (name !== 'transportation') continue;
      const vc = new Array(vals.length), gv = i => vc[i] === undefined ? (vc[i] = value(vals[i])) : vc[i], sc = 4096 / ext;
      for (const F of feats) {
        const w = reader(F); let type = 0, tags = null, geo = null;
        while (w.p < F.length) { const k = w.u(), f = k >> 3; if (f === 2) tags = w.sub(); else if (f === 3) type = w.u(); else if (f === 4) geo = w.sub(); else w.skip(k & 7); }
        if (type !== 2 || !geo) continue;
        const a = {}; if (tags) { const g = reader(tags); while (g.p < tags.length) { const k = keys[g.u()]; a[k] = gv(g.u()); } }
        const g = reader(geo), lines = []; let x = 0, y = 0, cur = null;
        while (g.p < geo.length) { const c = g.u(), id = c & 7, n = c >> 3; if (id === 7) continue;
          for (let i = 0; i < n; i++) { const dx = g.u(), dy = g.u(); x += dx % 2 ? -(dx + 1) / 2 : dx / 2; y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
            if (id === 1) { cur = []; lines.push(cur); } cur.push(x * sc, y * sc); } }
        // auf die eigene Kachel zuschneiden (Nachbarkacheln überlappen sonst)
        const l = []; for (const p of lines) for (const c of clip(p)) l.push(c.map((v, i) => Math.round((v + (i % 2 ? ty : tx) * EXT) * mul)));
        if (l.length) out.push({ a, l });
      }
    }
    return out;
  }
  function clip(p) {
    const out = []; let cur = null;
    for (let i = 2; i < p.length; i += 2) {
      const x1 = p[i - 2], y1 = p[i - 1], x2 = p[i], y2 = p[i + 1], dx = x2 - x1, dy = y2 - y1; let t0 = 0, t1 = 1, ok = true;
      for (const [d, s] of [[-dx, x1], [dx, EXT - x1], [-dy, y1], [dy, EXT - y1]]) {
        if (d === 0) { if (s < 0) { ok = false; break; } continue; }
        const t = s / d; if (d < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
      }
      if (!ok) { cur = null; continue; }
      if (!cur || t0 > 0) { cur = [x1 + t0 * dx, y1 + t0 * dy]; out.push(cur); }
      cur.push(x1 + t1 * dx, y1 + t1 * dy); if (t1 < 1) cur = null;
    }
    return out.filter(q => q.length >= 4);
  }

  // ---------- Welche Wege sind für die Sportart erlaubt, und wie angenehm sind sie? ----------
  // Rückgabe 0 = nicht benutzen, sonst Gewicht (1 = gern, größer = meiden)
  const YES = new Set(['yes', 'designated', 'permissive', 'official', 'destination']), NO = new Set(['no', 'private', 'use_sidepath', 'customers', 'dismount']);
  function weight(a, sport) {
    const c = a.class, s = a.subclass || '', foot = sport === 'laufen' || sport === 'wandern', own = foot ? a.foot : a.bicycle;
    if (!c || c.includes('construction') || ['motorway', 'trunk', 'raceway', 'busway', 'bus_guideway', 'aerialway', 'ferry', 'rail', 'transit', 'pier'].includes(c)) return 0;
    if (a.expressway === 1 || a.expressway === true) return 0;
    if (a.indoor) return 0;
    if (own && NO.has(own)) return 0;
    if (a.access === 'no' || a.access === false) { if (!own || !YES.has(own)) return 0; }
    if (a.service === 'driveway' || a.service === 'parking_aisle' || a.service === 'drive_through' || a.service === 'emergency_access') return 0;
    const road = { primary: 2.6, secondary: 1.9, tertiary: 1.35, minor: 1, service: 1.15, track: 1, path: 1 }[c];
    if (!road) return 0;
    if (c === 'path') {
      if (['platform', 'corridor', 'via_ferrata', 'elevator'].includes(s)) return 0;
      // Schmale Pfade ohne Belag-/Radangabe sind oft alt oder zugewachsen (Auswertung: 86 % der unbefestigten Pfade Naturboden oder schlecht)
      const pav = a.surface === 'paved', rough = !pav && s === 'path';
      if (foot) return s === 'steps' ? 1.5 : s === 'bridleway' ? 1.3 : sport === 'laufen' && rough ? 1.6 : rough && !a.surface ? 1.12 : 1;
      if (s === 'steps') return 0;
      if (s === 'cycleway') return 1;
      if (s === 'footway' || s === 'pedestrian' || s === 'bridleway') return own && YES.has(own) ? 1.05 : 0;
      // highway=path: fürs Rad erlaubt, solange nicht verboten; reine Fußwege nicht
      if (a.foot === 'designated' && !(own && YES.has(own))) return 0;
      if (sport === 'rennrad') return a.surface === 'paved' ? 1.2 : 0;
      if (sport === 'gravel') return a.mtb_scale && parseInt(a.mtb_scale, 10) >= 2 ? 0 : pav ? 1 : own && YES.has(own) ? 1.2 : 3.5;
      return a.mtb_scale && parseInt(a.mtb_scale, 10) >= 4 ? 0 : 1;
    }
    if (c === 'track') { if (sport === 'rennrad') return a.surface === 'paved' ? 1.15 : 0; return a.surface || (own && YES.has(own)) ? 1 : sport === 'gravel' ? 2.2 : sport === 'laufen' ? 1.4 : 1.05; }
    if (sport === 'rennrad') return a.surface === 'unpaved' ? 0 : { primary: 2, secondary: 1.4, tertiary: 1.05 }[c] || 1;
    return road;
  }

  // Wegart für die Anzeige: 0 = Straße/Asphalt, 1 = Wald-/Feldweg, 2 = Pfad oder Weg ohne nähere Angaben
  const kind = a => a.surface === 'paved' || (a.class !== 'track' && a.class !== 'path' && a.surface !== 'unpaved') || a.subclass === 'cycleway' || a.subclass === 'pedestrian' || (a.subclass === 'footway' && a.surface !== 'unpaved') ? 0 : a.class === 'path' && a.subclass === 'path' ? 2 : a.class === 'track' && !a.surface && !YES.has(a.bicycle) ? 2 : 1;

  // ---------- Netz bauen: Linien -> Kreuzungen -> gleichmäßige Stützpunkte ----------
  function build(feats, sport, step) {
    // 1. Teilstücke sammeln
    let n = 0; const W = [], use = [];
    for (const f of feats) { const w = weight(f.a, sport); if (!w) continue; for (const l of f.l) { use.push([f, l, w]); n += l.length / 2 - 1; } }
    const ax = new Int32Array(n), ay = new Int32Array(n), bx = new Int32Array(n), by = new Int32Array(n), lvl = new Int16Array(n), wt = new Float32Array(n), kd = new Uint8Array(n), ow = new Int8Array(n), endA = new Uint8Array(n), endB = new Uint8Array(n);
    const bike = !(sport === 'laufen' || sport === 'wandern'); let k = 0;
    for (const [f, l, w] of use) {
      const a = f.a, knd = kind(a), br = a.brunnel === 'bridge' ? 1 : a.brunnel === 'tunnel' ? -1 : 0, lay = br ? (+a.layer || br) : 0, o = bike ? (+a.oneway || 0) : 0;
      for (let i = 2; i < l.length; i += 2) {
        if (l[i] === l[i - 2] && l[i + 1] === l[i - 1]) continue;
        ax[k] = l[i - 2]; ay[k] = l[i - 1]; bx[k] = l[i]; by[k] = l[i + 1]; lvl[k] = lay; wt[k] = w; kd[k] = knd; ow[k] = o; endA[k] = i === 2 ? 1 : 0; endB[k] = i === l.length - 2 ? 1 : 0; k++;
      }
    }
    n = k; if (!n) return null;
    // 2. Kreuzungen: Kacheln sind leicht vereinfacht, Kreuzungspunkte fehlen daher teils -> geometrisch ergänzen
    const G = 256, cells = new Map(), splits = new Map(), TOL = 2.2;
    const put = (c, i) => { const a = cells.get(c); if (a) a.push(i); else cells.set(c, [i]); };
    for (let i = 0; i < n; i++) {
      const x0 = Math.floor((Math.min(ax[i], bx[i]) - 3) / G), x1 = Math.floor((Math.max(ax[i], bx[i]) + 3) / G), y0 = Math.floor((Math.min(ay[i], by[i]) - 3) / G), y1 = Math.floor((Math.max(ay[i], by[i]) + 3) / G);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) put(x * 1048576 + y, i);
    }
    const addSplit = (i, t, x, y) => { const a = splits.get(i); if (a) a.push([t, x, y]); else splits.set(i, [[t, x, y]]); };
    // Punkt (Ende einer Linie) auf fremdem Teilstück?
    const onSeg = (px, py, j) => { const dx = bx[j] - ax[j], dy = by[j] - ay[j], L2 = dx * dx + dy * dy, t = ((px - ax[j]) * dx + (py - ay[j]) * dy) / L2; if (t <= 0 || t >= 1) return -1; const ex = px - ax[j] - t * dx, ey = py - ay[j] - t * dy; return ex * ex + ey * ey <= TOL * TOL ? t : -1; };
    for (const [c, list] of cells) {
      const cx = Math.floor(c / 1048576), cy = c - cx * 1048576;
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
        const i = list[p], j = list[q];
        const minx = Math.max(Math.min(ax[i], bx[i]), Math.min(ax[j], bx[j])) - 3, maxx = Math.min(Math.max(ax[i], bx[i]), Math.max(ax[j], bx[j])) + 3; if (minx > maxx) continue;
        const miny = Math.max(Math.min(ay[i], by[i]), Math.min(ay[j], by[j])) - 3, maxy = Math.min(Math.max(ay[i], by[i]), Math.max(ay[j], by[j])) + 3; if (miny > maxy) continue;
        // gemeinsamer Endpunkt: schon verbunden
        if ((ax[i] === ax[j] && ay[i] === ay[j]) || (ax[i] === bx[j] && ay[i] === by[j]) || (bx[i] === ax[j] && by[i] === ay[j]) || (bx[i] === bx[j] && by[i] === by[j])) continue;
        let t, done = false; const own = (x, y) => Math.floor(x / G) === cx && Math.floor(y / G) === cy;
        if ((t = onSeg(ax[i], ay[i], j)) >= 0) { done = true; if (own(ax[i], ay[i]) && (lvl[i] === lvl[j] || endA[i])) addSplit(j, t, ax[i], ay[i]); }
        if ((t = onSeg(bx[i], by[i], j)) >= 0) { done = true; if (own(bx[i], by[i]) && (lvl[i] === lvl[j] || endB[i])) addSplit(j, t, bx[i], by[i]); }
        if ((t = onSeg(ax[j], ay[j], i)) >= 0) { done = true; if (own(ax[j], ay[j]) && (lvl[i] === lvl[j] || endA[j])) addSplit(i, t, ax[j], ay[j]); }
        if ((t = onSeg(bx[j], by[j], i)) >= 0) { done = true; if (own(bx[j], by[j]) && (lvl[i] === lvl[j] || endB[j])) addSplit(i, t, bx[j], by[j]); }
        if (done || lvl[i] !== lvl[j]) continue;      // Brücke/Tunnel: keine Verbindung
        const d1x = bx[i] - ax[i], d1y = by[i] - ay[i], d2x = bx[j] - ax[j], d2y = by[j] - ay[j], den = d1x * d2y - d1y * d2x; if (!den) continue;
        const s = ((ax[j] - ax[i]) * d2y - (ay[j] - ay[i]) * d2x) / den, u = ((ax[j] - ax[i]) * d1y - (ay[j] - ay[i]) * d1x) / den;
        if (s <= 0 || s >= 1 || u <= 0 || u >= 1) continue;
        const x = Math.round(ax[i] + s * d1x), y = Math.round(ay[i] + s * d1y); if (own(x, y)) { addSplit(i, s, x, y); addSplit(j, u, x, y); }
      }
    }
    // 3. Knoten und Kanten
    const id = new Map(), vx = [], vy = []; const vert = (x, y) => { const q = x * 134217728 + y; let v = id.get(q); if (v === undefined) { v = vx.length; id.set(q, v); vx.push(x); vy.push(y); } return v; };
    const eu = [], ev = [], ew = [], eo = [], ek = [], seen = new Set();
    const edge = (u, v, w, o, kk) => { if (u === v) return; const q = Math.min(u, v) * 67108864 + Math.max(u, v); if (seen.has(q)) return; seen.add(q); eu.push(u); ev.push(v); ew.push(w); eo.push(o); ek.push(kk || 0); };
    for (let i = 0; i < n; i++) {
      let u = vert(ax[i], ay[i]); const sp = splits.get(i);
      if (sp) { sp.sort((a, b) => a[0] - b[0]); for (const [, x, y] of sp) { const v = vert(x, y); edge(u, v, wt[i], ow[i], kd[i]); u = v; } }
      edge(u, vert(bx[i], by[i]), wt[i], ow[i], kd[i]);
    }
    // 4. Lose Enden an Kachelrändern zusammenführen (Rundung bis ~1 m)
    const V = vx.length, deg = new Int32Array(V); for (let e = 0; e < eu.length; e++) { deg[eu[e]]++; deg[ev[e]]++; }
    { const H = new Map(), key = (x, y) => Math.floor(x / 4) * 134217728 + Math.floor(y / 4);
      for (let v = 0; v < V; v++) { const q = key(vx[v], vy[v]); const a = H.get(q); if (a) a.push(v); else H.set(q, [v]); }
      for (let v = 0; v < V; v++) { if (deg[v] !== 1) continue; let best = -1, bd = 14;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const w of H.get(key(vx[v] + 4 * dx, vy[v] + 4 * dy)) || []) { if (w === v) continue; const d = (vx[w] - vx[v]) ** 2 + (vy[w] - vy[v]) ** 2; if (d < bd) { bd = d; best = w; } }
        if (best >= 0) edge(v, best, 1, 0); } }
    // 5. Größte zusammenhängende Komponente
    const par = new Int32Array(V).map((_, i) => i), find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let e = 0; e < eu.length; e++) { const a = find(eu[e]), b = find(ev[e]); if (a !== b) par[a] = b; }
    const lenC = new Float64Array(V); for (let e = 0; e < eu.length; e++) lenC[find(eu[e])] += Math.hypot(vx[eu[e]] - vx[ev[e]], vy[eu[e]] - vy[ev[e]]);
    let main = 0; for (let v = 0; v < V; v++) if (lenC[v] > lenC[main]) main = v;
    // 6. Ketten zwischen Kreuzungen in Stützpunkte ~step m zerlegen; Zwischengeometrie wird je Teilstück mitgeführt
    const adj = Array.from({ length: V }, () => null); const E = [];
    for (let e = 0; e < eu.length; e++) { if (find(eu[e]) !== main) continue; E.push(e); (adj[eu[e]] || (adj[eu[e]] = [])).push(e); (adj[ev[e]] || (adj[ev[e]] = [])).push(e); }
    const mpu = y => CIRC * Math.cos(yLat(y) * D2R) / WORLD;
    const node = v => { const a = adj[v]; if (a.length !== 2) return true; const e = a[0], f = a[1]; if (ew[e] !== ew[f] || ek[e] !== ek[f]) return true; if (eo[e] || eo[f]) { const oe = ev[e] === v ? eo[e] : -eo[e], of = eu[f] === v ? eo[f] : -eo[f]; if (oe !== of) return true; } return false; };
    const px = [], py = [], pid = new Map(), pt = v => { let p = pid.get(v); if (p === undefined) { p = px.length; pid.set(v, p); px.push(vx[v]); py.push(vy[v]); } return p; };
    const au = [], av = [], al = [], aw = [], ag = [], ak = [];           // Bögen paarweise: 2k hin, 2k+1 zurück; aw = 0 -> verboten (Einbahn)
    const arc = (u, v, len, w, o, g, kk) => { au.push(u, v); av.push(v, u); al.push(len, len); aw.push(o < 0 ? 0 : w, o > 0 ? 0 : w); ag.push(g, null); ak.push(kk); };
    const doneE = new Set();
    const walk = (v0, e0) => {
      const ch = [v0]; let v = v0, e = e0; const o = eu[e0] === v0 ? eo[e0] : -eo[e0];
      for (;;) { doneE.add(e); v = eu[e] === v ? ev[e] : eu[e]; ch.push(v); if (v === v0 || node(v)) break; e = adj[v][0] === e ? adj[v][1] : adj[v][0]; if (doneE.has(e)) break; }
      const cum = [0]; for (let i = 1; i < ch.length; i++) cum.push(cum[i - 1] + Math.hypot(vx[ch[i]] - vx[ch[i - 1]], vy[ch[i]] - vy[ch[i - 1]]) * mpu(vy[ch[i]]));
      const L = cum[cum.length - 1], m = Math.max(ch[0] === v ? 2 : 1, Math.round(L / step)); let u = pt(ch[0]), i = 1, g = [];
      for (let s = 1; s <= m; s++) {
        const T = L * s / m; g = []; while (i < ch.length - 1 && cum[i] < T) { g.push(vx[ch[i]], vy[ch[i]]); i++; }
        let w; if (s === m) w = pt(v); else { const a = ch[i - 1], b = ch[i], f = (T - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); w = px.length; px.push(vx[a] + (vx[b] - vx[a]) * f); py.push(vy[a] + (vy[b] - vy[a]) * f); }
        arc(u, w, Math.max(0.5, L / m), ew[e0], o, g.length ? g : null, ek[e0]); u = w;
      }
    };
    for (let v = 0; v < V; v++) if (adj[v] && node(v)) for (const e of adj[v]) if (!doneE.has(e)) walk(v, e);
    for (const e of E) if (!doneE.has(e)) walk(eu[e], e);          // reine Ringe
    // 7. kompakt ablegen, Meter um den Mittelpunkt
    const P = px.length, A = au.length, off = new Int32Array(P + 1), out = new Int32Array(A); for (let a = 0; a < A; a++) off[au[a] + 1]++; for (let p = 0; p < P; p++) off[p + 1] += off[p]; const fill = off.slice(); for (let a = 0; a < A; a++) out[fill[au[a]]++] = a;
    let km = 0; for (let a = 0; a < A; a += 2) km += al[a];
    return { P, A, wx: Float64Array.from(px), wy: Float64Array.from(py), au: Int32Array.from(au), av: Int32Array.from(av), al: Float32Array.from(al), aw: Float32Array.from(aw), ak: Uint8Array.from(ak), ag, off, out, km: km / 1000 };
  }
  // Koordinaten in Metern relativ zu c (gleiche Projektion wie Core.proj)
  function localize(net, c) {
    const kx = 111320 * Math.cos(c[0] * D2R), ky = 110574, { P, A } = net, X = new Float64Array(P), Y = new Float64Array(P), hx = new Float32Array(A), hy = new Float32Array(A);
    for (let i = 0; i < P; i++) { X[i] = (xLon(net.wx[i]) - c[1]) * kx; Y[i] = (yLat(net.wy[i]) - c[0]) * ky; }
    for (let a = 0; a < A; a++) { const u = net.au[a], v = net.av[a], dx = X[v] - X[u], dy = Y[v] - Y[u], l = Math.hypot(dx, dy) || 1; hx[a] = dx / l; hy[a] = dy / l; }
    // Raster der Punkte (für Fenster um die Figur)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < P; i++) { x0 = Math.min(x0, X[i]); y0 = Math.min(y0, Y[i]); x1 = Math.max(x1, X[i]); y1 = Math.max(y1, Y[i]); }
    net.c = c; net.X = X; net.Y = Y; net.hx = hx; net.hy = hy; net.box = [x0, y0, x1, y1]; return net;
  }
  function nearestPoint(net, x, y) { let b = -1, bd = Infinity; for (let i = 0; i < net.P; i++) { const d = (net.X[i] - x) ** 2 + (net.Y[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } return [b, Math.sqrt(bd)]; }

  // ---------- Vorauswahl: Wie gut liegen Wege parallel zur Figur? ----------
  const BINS = 8;
  function raster(net, cell) {
    const [x0, y0, x1, y1] = net.box, W = Math.ceil((x1 - x0) / cell) + 1, H = Math.ceil((y1 - y0) / cell) + 1, D = [];
    for (let b = 0; b < BINS; b++) D.push(new Float32Array(W * H).fill(1e6));
    for (let a = 0; a < net.A; a += 2) {
      if (net.aw[a] > 2.2 && net.aw[a + 1] > 2.2) continue;       // Hauptstraßen zählen nicht als gute Linie
      const v = net.av[a], u = net.au[a], th = (Math.atan2(net.hy[a], net.hx[a]) / Math.PI + 2) % 1 * BINS, b0 = Math.floor(th) % BINS, fr = th - Math.floor(th);
      const cx = Math.floor(((net.X[u] + net.X[v]) / 2 - x0) / cell), cy = Math.floor(((net.Y[u] + net.Y[v]) / 2 - y0) / cell), i = cy * W + cx;
      D[b0][i] = Math.min(D[b0][i], fr < 0.75 ? 0 : cell); const b1 = (b0 + 1) % BINS; D[b1][i] = Math.min(D[b1][i], fr > 0.25 ? 0 : cell);
    }
    const d1 = cell, d2 = cell * 1.4142;
    for (const d of D) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let m = d[i]; if (x) m = Math.min(m, d[i - 1] + d1); if (y) { m = Math.min(m, d[i - W] + d1); if (x) m = Math.min(m, d[i - W - 1] + d2); if (x < W - 1) m = Math.min(m, d[i - W + 1] + d2); } d[i] = m; }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let m = d[i]; if (x < W - 1) m = Math.min(m, d[i + 1] + d1); if (y < H - 1) { m = Math.min(m, d[i + W] + d1); if (x) m = Math.min(m, d[i + W - 1] + d2); if (x < W - 1) m = Math.min(m, d[i + W + 1] + d2); } d[i] = m; }
    }
    return { D, W, H, x0, y0, cell };
  }
  // mittlere quadratische Abweichung in Einheiten von sig (kleiner = besser)
  function quick(R, S, n, ox, oy, sig) {
    let s = 0; const cap = 7;
    for (let i = 0; i < n; i++) { const cx = (S[3 * i] + ox - R.x0) / R.cell | 0, cy = (S[3 * i + 1] + oy - R.y0) / R.cell | 0; if (cx < 0 || cy < 0 || cx >= R.W || cy >= R.H || S[3 * i] + ox < R.x0 || S[3 * i + 1] + oy < R.y0) { s += cap; continue; } const d = R.D[S[3 * i + 2]][cy * R.W + cx] / sig; s += Math.min(cap, d < 1 ? d * d : 2 * d - 1); }
    return s / n;
  }

  // ---------- Figur auf dem Netz nachfahren ----------
  // Dynamische Programmierung über (Wegstück, Fortschritt auf der Figur). Kosten: Abstand zur Figur (quadratisch, für Route und Figur),
  // gefahrene Länge, Abbiegen, Wenden. Dadurch entstehen möglichst direkte, ruhige Linien nah an der Figur.
  function follow(net, shp, o) {
    const { X, Y, av, al, aw, hx, hy, off, out } = net, N = shp.length - 1, is = 1 / o.sigma, dz = o.dz || 0, R2 = o.R * o.R, al0 = o.alpha, turn = o.turn, ut = o.uturn, beam = o.beam || Infinity;
    if (!net._c || net._c.length !== net.A) { net._c = new Float64Array(net.A); net._st = new Int32Array(net.A); net._rec = new Int32Array(net.A); net._gen = 0; }
    const cost = net._c, st = net._st, recOf = net._rec; let recA = new Int32Array(1 << 16), recP = new Int32Array(1 << 16), recN = 0;
    const rec = (a, p) => { if (recN === recA.length) { const q = new Int32Array(recN * 2); q.set(recA); recA = q; const r = new Int32Array(recN * 2); r.set(recP); recP = r; } recA[recN] = a; recP[recN] = p; return recN++; };
    // Halde
    let hk = new Float64Array(4096), hv = new Int32Array(4096), hn = 0;
    const push = (k, v) => { if (hn === hk.length) { const a = new Float64Array(hn * 2); a.set(hk); hk = a; const b = new Int32Array(hn * 2); b.set(hv); hv = b; } let i = hn++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const v = hv[0], k = hk[--hn], w = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; return v; };
    let prevA = [], prevC = [], prevR = [], endBest = null; const lay = new Int32Array(N + 2);
    const p0 = o.start, endP = o.end;
    for (let j = 0; j <= N; j++) {
      const sx = shp[j][0], sy = shp[j][1], hs = j ? Math.hypot(sx - shp[j - 1][0], sy - shp[j - 1][1]) : 0, g = ++net._gen; hn = 0;
      lay[j] = recN; const kw = 1 + (o.kf || 0) * (shp[j][4] || 0), f = p => { const dx = X[p] - sx, dy = Y[p] - sy, d2 = dx * dx + dy * dy; if (d2 > R2) return -1; const q = Math.sqrt(d2) * is - dz; return kw * (q <= 0 ? 0 : q < 1 ? q * q : 2 * q - 1); };   // ganz nah: frei (ruhige Linie), nah: quadratisch, fern: linear
      const relax = (a, c, par) => { if (st[a] === g && cost[a] <= c) return; st[a] = g; cost[a] = c; recOf[a] = -2 - par; push(c, a); };
      if (j === 0) { for (let q = off[p0]; q < off[p0 + 1]; q++) { const a = out[q]; if (!aw[a]) continue; const d = f(av[a]); if (d >= 0) relax(a, al[a] * (al0 * aw[a] + d), -1); } }
      else for (let q = 0; q < prevA.length; q++) { const a = prevA[q], d = f(av[a]); if (d < 0) continue; relax(a, prevC[q] + hs * d, prevR[q]); }
      const nA = [], nC = [], nR = []; let lim = Infinity;
      while (hn) {
        const k = hk[0], a = pop(); if (st[a] !== g || cost[a] !== k || recOf[a] >= 0) continue; if (k > lim) break;
        if (lim === Infinity) lim = k + beam;
        const r = rec(a, -2 - recOf[a]); recOf[a] = r; nA.push(a); nC.push(k); nR.push(r);
        const v = av[a], rv = a ^ 1;
        for (let q = off[v]; q < off[v + 1]; q++) { const b = out[q]; if (!aw[b]) continue; const w = av[b], d = f(w); if (d < 0) continue;
          const x = (1 - hx[a] * hx[b] - hy[a] * hy[b]) * 0.5, tc = b === rv ? ut : x > 0.8 ? turn * x + (ut - turn) * (x - 0.8) * 5 : turn * x, c = k + tc + al[b] * (al0 * aw[b] + d);
          if (st[b] === g && (recOf[b] >= 0 || cost[b] <= c)) continue; relax(b, c, r); }
      }
      if (!nA.length) return { fail: j / N };
      prevA = nA; prevC = nC; prevR = nR;
      if (j === N) for (let q = 0; q < nA.length; q++) { if (endP != null && av[nA[q]] !== endP) continue; if (!endBest || nC[q] < endBest[0]) endBest = [nC[q], nR[q]]; }
    }
    if (!endBest) return { fail: 1 };
    const arcs = [], near = new Float64Array(2 * N + 2), nd = new Float64Array(N + 1).fill(Infinity); let last = -1, j = N;
    for (let r = endBest[1]; r >= 0; r = recP[r]) { while (r < lay[j]) j--; const a = recA[r], p = av[a], d = (X[p] - shp[j][0]) ** 2 + (Y[p] - shp[j][1]) ** 2; if (d < nd[j]) { nd[j] = d; near[2 * j] = X[p]; near[2 * j + 1] = Y[p]; } if (a !== last) arcs.push(a); last = a; }
    arcs.reverse(); return { cost: endBest[0], arcs, near };
  }
  // Bögen -> Punktliste [lat, lon] mit voller Geometrie
  function geometry(net, arcs) {
    const p = []; const add = (x, y) => { const n = p.length; if (n && p[n - 1][0] === x && p[n - 1][1] === y) return; p.push([x, y]); };
    if (arcs.length) add(net.wx[net.au[arcs[0]]], net.wy[net.au[arcs[0]]]);
    for (const a of arcs) { const g = net.ag[a & ~1]; if (g) { if (a & 1) for (let i = g.length - 2; i >= 0; i -= 2) add(g[i], g[i + 1]); else for (let i = 0; i < g.length; i += 2) add(g[i], g[i + 1]); } add(net.wx[net.av[a]], net.wy[net.av[a]]); }
    return p.map(([x, y]) => [yLat(y), xLon(x)]);
  }
  // Winzige Abstecher glätten: Führt die Route nach höchstens 160 m wieder auf 8 m an sich selbst vorbei (z. B. Querung zwischen
  // Radweg und Fahrbahn über die nächste Einmündung), wird das Stück dazwischen ausgelassen.
  function tidy(ll, c) {
    const kx = 111320 * Math.cos(c[0] * D2R), ky = 110574, q = [], n0 = ll.length; for (let i = 0; i < n0; i++) { if (i) { const a = ll[i - 1], b = ll[i], L = Math.hypot((b[1] - a[1]) * kx, (b[0] - a[0]) * ky), m = Math.floor(L / 10); for (let k = 1; k < m; k++) q.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m, 1]); } q.push([ll[i][0], ll[i][1], 0]); }
    const cum = [0]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot((q[i][1] - q[i - 1][1]) * kx, (q[i][0] - q[i - 1][0]) * ky));
    const out = []; for (let i = 0; i < q.length; i++) { out.push(q[i]); let hit = 0; for (let j = i + 1; j < q.length && cum[j] - cum[i] <= 160; j++) if (cum[j] - cum[i] >= 30 && Math.hypot((q[j][1] - q[i][1]) * kx, (q[j][0] - q[i][0]) * ky) <= 8) hit = j; if (hit) { q[i][2] = 0; q[hit][2] = 0; i = hit - 1; } }
    return out.filter(p => !p[2]).map(p => [p[0], p[1]]);
  }
  // ---------- Suche: Lage, Drehung und Größe der Figur, die am besten zum Wegenetz passt ----------
  const C0 = typeof Core !== 'undefined' ? Core : require('./core.js');
  const lenP = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
  const TUNE = { sigma: 0.0125, alpha: 2.5, turn: 450, uturn: 500, uturnC: 3000, R: 0.07, gap: 160, rt: 18, df: 0.7, up: 1, dz: 0.4, kf: 3, gs: 0.6, dt: 0.8, flex: 0.3, prior: 0.02 };
  // Jede Figur hat dehnbare Zonen (Raster aus x-/y-Knoten). Reihenfolge und Merkmale (Kerbe, Spitzen, Ohren, Beine) bleiben erhalten,
  // aber jede Zone darf in Grenzen länger oder kürzer werden. So passt sich die Figur dem Wegenetz an und bleibt erkennbar.
  const lims = (l, n, d) => Array.from({ length: n }, (_, i) => l && l[i] ? l[i] : [-(d || 0.2), d || 0.2]);     // erlaubte Dehnung je Zone (log)
  function prep(shape) {
    if (shape._g) return shape._g;
    const u = shape.pts, bb = boxOf(u), z = shape.zones || {}, eq = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
    const kx = (z.x || eq(bb[0], bb[2], 3)).slice(), ky = (z.y || eq(bb[1], bb[3], 3)).slice(); kx[0] = bb[0]; kx[kx.length - 1] = bb[2]; ky[0] = bb[1]; ky[ky.length - 1] = bb[3];
    const q = [u[0]]; for (let i = 1; i < u.length; i++) { const [x1, y1] = u[i - 1], [x2, y2] = u[i], t = []; for (const k of kx) if ((k - x1) * (k - x2) < 0) t.push((k - x1) / (x2 - x1)); for (const k of ky) if ((k - y1) * (k - y2) < 0) t.push((k - y1) / (y2 - y1)); t.sort((a, b) => a - b); for (const f of t) q.push([x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]); q.push([x2, y2]); }
    // Merkmale: Stellen, an denen die Figur deutlich abknickt (Kerbe, Spitze, Ohr, Fuß). Sie zählen beim Nachfahren und Bewerten mehrfach.
    const Lq = lenP(q), D = sample(q, Lq / 240), n = D.length - 1, h = 7, ang = D.map((p, i) => { const a = shape.closed ? D[(i - h + n) % n] : D[Math.max(0, i - h)], b = shape.closed ? D[(i + h) % n] : D[Math.min(n, i + h)], ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1], l = Math.hypot(ux, uy) * Math.hypot(vx, vy); return l ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / l))) / D2R : 180; });
    const ft = ang.map((_, i) => { let m = 0; for (let k = -3; k <= 3; k++) { const j = shape.closed ? (i + k + n) % n : Math.max(0, Math.min(n, i + k)); m = Math.max(m, ang[j]); } return Math.max(0, Math.min(1, (m - 45) / 60)); });
    // dichte Punktfolge mit Merkmalsgewicht (Ecken der Vorlage bleiben erhalten)
    const qf = []; { let acc = 0; for (let i = 0; i < q.length; i++) { if (i) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]), m = Math.max(1, Math.ceil(l / (Lq / 240))); for (let k = 1; k < m; k++) { const t = k / m; qf.push([q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t, ft[Math.min(n, Math.round((acc + l * t) / Lq * n))]]); } acc += l; } qf.push([q[i][0], q[i][1], ft[Math.min(n, Math.round(acc / Lq * n))]]); } }
    return shape._g = { q: qf, kx, ky, nx: kx.length - 1, ny: ky.length - 1, lx: lims(z.lx, kx.length - 1, z.lim), ly: lims(z.ly, ky.length - 1, z.lim), up: shape.up == null ? 3 : shape.up };
  }
  const seg = (k, v, i) => Math.max(0, Math.min(k[i + 1] - k[i], v - k[i]));     // Anteil von v in Zone i
  const warp = (k, g, v) => { let s = 0; for (let i = 0; i < g.length; i++) s += seg(k, v, i) * Math.exp(g[i]); return s; };
  // Figur in Metern um ihren Mittelpunkt: rot in Grad (im Uhrzeigersinn), gx/gy = Dehnung je Zone (log), km = Umfang. Punkte: [x, y, Original-x, Original-y]
  function pose(shape, km, rot, gx, gy) {
    const G = prep(shape), zx = gx || new Array(G.nx).fill(0), zy = gy || new Array(G.ny).fill(0), q = G.q.map(([x, y, f]) => [warp(G.kx, zx, x), warp(G.ky, zy, y), x, y, f]), b = boxOf(q), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, k = km * 1000 / lenP(q), t = -(rot || 0) * D2R, cs = Math.cos(t) * k, sn = Math.sin(t) * k;
    return q.map(([x, y, u, w, f]) => [(x - cx) * cs - (y - cy) * sn, (x - cx) * sn + (y - cy) * cs, u, w, f]);
  }
  const boxOf = m => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of m) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function startAt(m, d) { // geschlossene Figur bei Bogenlänge d beginnen lassen
    let acc = 0; for (let i = 1; i < m.length; i++) { const l = Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]); if (acc + l >= d) { const q = mix(m[i - 1], m[i], l ? (d - acc) / l : 0); return [q, ...m.slice(i, m.length - 1), ...m.slice(0, i), q]; } acc += l; } return m.slice(); }
  function sample(m, step) { const out = [m[0]]; let need = step; for (let i = 1; i < m.length; i++) { const L = Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]); while (need <= L) { out.push(mix(m[i - 1], m[i], need / L)); need += step; } need -= L; } const e = m[m.length - 1], l = out[out.length - 1]; if (Math.hypot(e[0] - l[0], e[1] - l[1]) > 1e-6) out.push(e); return out; }
  function fracAt(m, x, y) { let b = Infinity, bf = 0, acc = 0; for (let i = 1; i < m.length; i++) { const ax = m[i - 1][0], ay = m[i - 1][1], dx = m[i][0] - ax, dy = m[i][1] - ay, l2 = dx * dx + dy * dy, l = Math.sqrt(l2), t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2; if (d < b) { b = d; bf = acc + t * l; } acc += l; } return bf / acc; }
  // Wie weit bleibt die Route an der schlechtesten Stelle von der Figur weg (abgeschnittene Spitzen, Beulen)? 96-%-Wert, beide Richtungen
  function miss(pts, m, L) {
    const a = C0.resampleM(m, L / 150), b = C0.resampleM(pts, lenP(pts) / 260), far = (p, q) => { const d = p.map(([x, y]) => { let v = Infinity; for (let i = 1; i < q.length; i++) { const ax = q[i - 1][0], ay = q[i - 1][1], dx = q[i][0] - ax, dy = q[i][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0, e = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2; if (e < v) v = e; } return v; }).sort((x, y) => x - y); return Math.sqrt(d[Math.floor(d.length * 0.96)]); };
    return Math.max(far(a, b), far(b, a));
  }
  // Gestalt: Läuft die Route in dieselbe Richtung wie die Figur? Vergleicht Sehnen über je ~4 % des Umfangs, Merkmale zählen mehrfach.
  function gestalt(shp, near, closed) {
    const n = shp.length - 1, w = Math.max(2, Math.round(n * 0.02)), at = i => closed ? ((i % n) + n) % n : Math.max(0, Math.min(n, i)); let s = 0, ws = 0;
    const step = Math.hypot(shp[1][0] - shp[0][0], shp[1][1] - shp[0][1]) * 2 * w;
    for (let j = 0; j < n; j++) { const a = at(j - w), b = at(j + w), ex = (near[2 * b] - near[2 * a]) - (shp[b][0] - shp[a][0]), ey = (near[2 * b + 1] - near[2 * a + 1]) - (shp[b][1] - shp[a][1]), g = 1 + 2 * (shp[j][4] || 0); s += g * Math.min(1.2, Math.hypot(ex, ey) / step); ws += g; }
    return s / ws;
  }
  // Unnötige Schlenker: Stücke, auf denen mindestens das 2,4-Fache der Luftlinie gefahren wird. Ergebnis: Umweg in Metern
  function detours(pts, L) {
    const d = Math.max(12, L / 1200), R = C0.resampleM(pts, d), N = R.length, W = Math.round(0.055 * L / d); let i = 0, s = 0;
    while (i < N) { let bj = 0, be = 0, bs = 0; for (let j = i + 5; j < N && j < i + W; j++) { const w = (j - i) * d, l = Math.hypot(R[j][0] - R[i][0], R[j][1] - R[i][1]), ex = w - l; if (w > 2.4 * Math.max(l, d) && ex > 6 * d) { const c = ex / Math.sqrt(w); if (c > bs) { bs = c; bj = j; be = ex; } } } if (bj) { s += be; i = bj; } else i++; }
    return s;
  }
  // Lineares Gleichungssystem (symmetrisch, klein)
  function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; const d = A[i][i] || 1e-12; for (let r = i + 1; r < n; r++) { const f = A[r][i] / d; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i] || 1e-12; } return b; }

  // o: { shape, km (Limit), mode, reach (km, nur Umkreis), rotFix, want, budget (ms), onStep, detour }
  function* planG(net, o) {
    const t0 = Date.now(), now = () => Date.now() - t0, budget = o.budget || 8000, T = { ...TUNE, ...(o.tune || {}) }, shape = o.shape, closed = !!shape.closed, B = o.mode === 'B', G = prep(shape), FX = T.flex > 0.01 ? 1 : 0, clamp = (g, l) => g.map((v, i) => Math.max(l[i][0] * FX, Math.min(l[i][1] * FX, v)));
    const [p0] = nearestPoint(net, 0, 0), A0 = [net.X[p0], net.Y[p0]], fixed = o.rotFix != null;
    const R = net._ras || (net._ras = raster(net, Math.max(40, Math.min(250, Math.sqrt((net.box[2] - net.box[0]) * (net.box[3] - net.box[1]) / 1.5e6)))));     // große Gebiete gröber, sonst zu viel Speicher
    const aim = o.km * 0.97; let ratio = o.detour || 1.22;          // Route/Figur, wird mitgelernt
    const flat = a => [clamp(new Array(G.nx).fill(a), G.lx), clamp(new Array(G.ny).fill(-a), G.ly)], maxRot = shape.text ? 36 : G.up >= 5 ? 45 : 180;   // Schrift, Herz und Katze bleiben halbwegs aufrecht, sonst erkennt man sie nicht
    // 1. Vorauswahl über alle Lagen (entfällt, wenn schon Lagen vorgegeben sind)
    const cands = [], rots = []; if (fixed) rots.push(+o.rotFix); else if (shape.text) for (let r = -32; r <= 32; r += 4) rots.push(r); else if (maxRot < 180) for (let r = -44; r <= 44; r += 4) rots.push(r); else for (let r = -180; r < 180; r += 5) rots.push(r);
    const km0 = Math.max(1, aim / ratio), NS = 180, asp = FX ? [0, 0.14, -0.14].filter(e => !e || Math.hypot(...flat(e)[0], ...flat(e)[1]) > 0.12) : [0];
    if (!o.init) for (const e of asp) for (const sc of fixed ? [1, 0.94, 0.88, 0.82] : [1, 0.92]) for (const rot of rots) {
      const [gx, gy] = flat(e), m = pose(shape, km0 * sc, rot, gx, gy), L = lenP(m), S = C0.resampleM(m, L / NS), n = S.length - 1, F = new Float64Array(3 * n), bb = boxOf(m), diag = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]), sig = T.sigma * diag;
      for (let i = 0; i < n; i++) { const th = (Math.atan2(S[i + 1][1] - S[i][1], S[i + 1][0] - S[i][0]) / Math.PI + 2) % 1 * BINS; F[3 * i] = (S[i][0] + S[i + 1][0]) / 2; F[3 * i + 1] = (S[i][1] + S[i + 1][1]) / 2; F[3 * i + 2] = Math.floor(th) % BINS; }
      const up = shape.text ? Math.abs(rot) / 90 * 0.25 : (1 - Math.cos(rot * D2R)) * 0.03 * G.up;   // aufrecht ist besser erkennbar (je Figur verschieden wichtig)
      const test = (ox, oy, f) => { const q = quick(R, F, n, ox, oy, sig) * (1 + up) + (1 - sc) * 0.5 + (e ? 0.04 : 0); cands.push({ q, sc, rot, ox, oy, f, diag, e }); };
      if (!B) { if (closed) for (let i = 0; i < n; i += 2) test(A0[0] - S[i][0], A0[1] - S[i][1], i / n); else test(A0[0] - S[0][0], A0[1] - S[0][1], 0); }
      else { const reach = o.reach * 1000, lim = reach + diag / 2, g = Math.max(250, lim / 14); for (let ox = -lim; ox <= lim; ox += g) for (let oy = -lim; oy <= lim; oy += g) { let md = Infinity; for (let i = 0; i < (closed ? n : 1); i += 4) md = Math.min(md, (S[i][0] + ox) ** 2 + (S[i][1] + oy) ** 2); if (md <= reach * reach) test(ox, oy, 0); } }
    }
    cands.sort((a, b) => a.q - b.q);
    const pick = [], K = o.K || 26; for (const c of cands) { if (pick.length >= K) break; if (pick.some(p => Math.abs(((p.rot - c.rot + 540) % 360) - 180) < 13 && Math.hypot(p.ox - c.ox, p.oy - c.oy) < 0.09 * c.diag)) continue; pick.push(c); }
    // 2. genau nachfahren
    let evals = 0; const evalPose = (v, fine) => {
      evals++; let m = pose(shape, v.km, v.rot, v.gx, v.gy); const L = lenP(m), bb = boxOf(m), diag = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]); let s0 = p0, e0 = p0;
      if (!B) { if (closed) m = startAt(m, ((v.f % 1) + 1) % 1 * L); const [x, y] = m[0]; m = m.map(q => [q[0] - x + A0[0], q[1] - y + A0[1], q[2], q[3], q[4]]); if (!closed) e0 = null; }
      else { m = m.map(q => [q[0] + v.ox, q[1] + v.oy, q[2], q[3], q[4]]); if (closed) { // Einstieg: startnaher Punkt der Figur, an dem auch ein Weg liegt
          const S = sample(m, L / 120); let bi = 0, bv = Infinity; S.forEach((q, i) => { const d = Math.hypot(q[0], q[1]), w = d + 4 * nearRas(R, q); if (w < bv) { bv = w; bi = i; } }); m = startAt(m, bi * L / 120); }
        s0 = nearestPoint(net, m[0][0], m[0][1])[0]; e0 = closed ? s0 : null; }
      const shp = sample(m, L / (fine === true ? Math.min(560, L / 30) : Math.min(fine === 0 ? 190 : 280, Math.max(90, L / 55)))); let r = null;
      const tk = Math.max(0.12, Math.min(2, L / 24000)), R0 = Math.max(T.R * diag, Math.min(320, 0.12 * diag));     // Kosten fürs Abbiegen und Suchbreite wachsen mit der Figur (abgestimmt bei 30 km)
      for (const [k, bm] of fine === 0 ? (o.loose ? [[1, 60], [2, 250]] : [[0.7, 60], [1.3, 250]]) : [[1, 60], [1, 250], [1.8, 250], [3, 400]]) { r = follow(net, shp, { sigma: T.sigma * diag, R: R0 * k, dz: T.dz, kf: T.kf, alpha: T.alpha, turn: T.turn * tk, uturn: (shape.text ? T.uturn : T.uturnC) * tk, start: s0, end: e0, beam: bm * T.sigma * diag }); if (r.fail == null) break; }
      if (r.fail != null || !r.arcs.length) return null;
      let len = 0; const pts = [[net.X[net.au[r.arcs[0]]], net.Y[net.au[r.arcs[0]]]]]; for (const a of r.arcs) { len += net.al[a]; pts.push([net.X[net.av[a]], net.Y[net.av[a]]]); }
      const fd = C0.fidelity(pts, m), rt = len / L, gap = miss(pts, m, L) / diag, gs = gestalt(shp, r.near, closed), dt = Math.max(0, detours(pts, L) - detours(m, L)) / L, g = [...v.gx, ...v.gy]; let df = 0; for (const x of g) df += (x / 0.2) ** 2; df /= g.length; let far = 0; if (B) { const q = pts[0][0] ** 2 + pts[0][1] ** 2; far = 120 * Math.max(0, Math.sqrt(q) / (o.reach * 1000) - 1); }   // Einstieg muss im Umkreis bleiben
      return { v, arcs: r.arcs, pts, shp, near: r.near, shapeM: m, km: len / 1000, shapeKm: L / 1000, ratio: rt, fid: fd.score, fidX: fd.exact, avgM: fd.avgM, p90M: fd.p90M, diag, gap, gs, dt, flex: df,
        q: fd.exact - far - T.gs * 100 * Math.max(0, gs - 0.12) - T.dt * 100 * dt - T.gap * Math.max(0, gap - 0.025) - T.rt * Math.max(0, rt - 1.12) - T.df * df - (shape.text ? Math.abs(v.rot) * 0.06 : (1 - Math.cos(v.rot * D2R)) * G.up * T.up) };
    };
    // Figur an die gefahrene Linie anschmiegen: Lage, Drehung und Dehnung der Zonen per Ausgleichsrechnung neu bestimmen
    const adapt = (r, soft) => {
      const S = r.shp, nx = G.nx, ny = G.ny, n = 3 + nx + ny, th = -(r.v.rot || 0) * D2R, cs = Math.cos(th), sn = Math.sin(th), sig = T.sigma * r.diag, A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
      const zx = r.v.gx, zy = r.v.gy; let q0 = G.q.map(([x, y]) => [warp(G.kx, zx, x), warp(G.ky, zy, y)]); const k0 = r.v.km * 1000 / lenP(q0), ax = zx.map(g => k0 * Math.exp(g)), ay = zy.map(g => k0 * Math.exp(g));
      const loc = (u, w) => { let x = 0, y = 0; for (let i = 0; i < nx; i++) x += seg(G.kx, u, i) * ax[i]; for (let i = 0; i < ny; i++) y += seg(G.ky, w, i) * ay[i]; return [x, y]; };
      const l0 = loc(S[0][2], S[0][3]), tx = S[0][0] - (l0[0] * cs - l0[1] * sn), ty = S[0][1] - (l0[0] * sn + l0[1] * cs), row = new Float64Array(n);
      const add = (w, e) => { for (let i = 0; i < n; i++) { if (!row[i]) continue; b[i] += w * row[i] * e; for (let c = 0; c < n; c++) A[i][c] += w * row[i] * row[c]; } };
      const N = S.length; for (let j = 0; j < N; j++) {
        const p = S[Math.max(0, j - 1)], q = S[Math.min(N - 1, j + 1)], dl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, hx = (q[0] - p[0]) / dl, hy = (q[1] - p[1]) / dl, [u, w] = [S[j][2], S[j][3]], [lx, ly] = loc(u, w), ex = r.near[2 * j] - S[j][0], ey = r.near[2 * j + 1] - S[j][1]; if (!r.near[2 * j] && !r.near[2 * j + 1]) continue;
        const rb = 1 / (1 + (ex * ex + ey * ey) / (9 * sig * sig)), wj = (!B && !closed && j === 0) ? 1e4 : 1;
        for (const [dx, dy, wt] of [[-hy, hx, 1], [hx, hy, 0.15]]) { row[0] = dx; row[1] = dy; row[2] = dx * (-lx * sn - ly * cs) / r.diag + dy * (lx * cs - ly * sn) / r.diag;     // Drehung in Einheiten der Diagonale
          for (let i = 0; i < nx; i++) { const s = seg(G.kx, u, i) * k0; row[3 + i] = s * (dx * cs + dy * sn); } for (let i = 0; i < ny; i++) { const s = seg(G.ky, w, i) * k0; row[3 + nx + i] = s * (-dx * sn + dy * cs); }
          add(wt * rb * wj / (sig * sig), dx * ex + dy * ey); }
      }
      // Neigung zur Ausgangsform: Dehnung nahe 1, Drehung nur in kleinen Schritten
      const pr = N * (soft || T.prior); for (let i = 0; i < nx; i++) { A[3 + i][3 + i] += pr / 0.04; b[3 + i] += pr / 0.04 * (1 - ax[i] / k0); } for (let i = 0; i < ny; i++) { A[3 + nx + i][3 + nx + i] += pr / 0.04; b[3 + nx + i] += pr / 0.04 * (1 - ay[i] / k0); }
      const rmax = maxRot < 180 ? maxRot : 1e9; A[2][2] += N * 0.02 / (0.1 * 0.1) / 100; if (fixed) A[2][2] += 1e12;
      const d = solve(A.map(x => Array.from(x)), Array.from(b)), dth = Math.max(-0.12, Math.min(0.12, d[2] / r.diag));
      const nx1 = ax.map((a, i) => Math.max(0.3, a / k0 + d[3 + i])), ny1 = ay.map((a, i) => Math.max(0.3, a / k0 + d[3 + nx + i])); let gx = nx1.map(Math.log), gy = ny1.map(Math.log); const mean = [...gx, ...gy].reduce((a, c) => a + c, 0) / (nx + ny); gx = clamp(gx.map(g => g - mean), G.lx); gy = clamp(gy.map(g => g - mean), G.ly);
      const rot = Math.max(-rmax, Math.min(rmax, r.v.rot - dth / D2R)), v = { ...r.v, rot, gx, gy };
      // Lage: Mittelpunkt der neuen Figur in der Welt
      const t2 = -rot * D2R, W = G.q.map(([x, y]) => [warp(G.kx, gx, x), warp(G.ky, gy, y)]), bw = boxOf(W), sc = v.km * 1000 / lenP(W), a1 = gx.map(g => sc * Math.exp(g)), b1 = gy.map(g => sc * Math.exp(g));
      let sx = 0, sy = 0; for (let j = 0; j < N; j++) { let x = 0, y = 0; for (let i = 0; i < nx; i++) x += seg(G.kx, S[j][2], i) * a1[i]; for (let i = 0; i < ny; i++) y += seg(G.ky, S[j][3], i) * b1[i]; sx += S[j][0] + d[0] * 0 - (x * Math.cos(t2) - y * Math.sin(t2)); sy += S[j][1] - (x * Math.sin(t2) + y * Math.cos(t2)); }
      // Schwerpunkt der Zuordnung (robust) bestimmt die Verschiebung
      let ex = 0, ey = 0, ws = 0; for (let j = 0; j < N; j++) { const x = r.near[2 * j] - S[j][0], y = r.near[2 * j + 1] - S[j][1], w = 1 / (1 + (x * x + y * y) / (9 * sig * sig)); if (!r.near[2 * j] && !r.near[2 * j + 1]) continue; ex += w * x; ey += w * y; ws += w; }
      const ox = sx / N + ex / (ws || 1), oy = sy / N + ey / (ws || 1), mx = (bw[0] + bw[2]) / 2 * sc, my = (bw[1] + bw[3]) / 2 * sc; v.ox = ox + mx * Math.cos(t2) - my * Math.sin(t2); v.oy = oy + mx * Math.sin(t2) + my * Math.cos(t2);
      if (!B && closed) { const m = pose(shape, v.km, rot, gx, gy); v.f = fracAt(m, A0[0] - v.ox, A0[1] - v.oy); }
      return v;
    };
    // Größe so wählen, dass die Route das Limit gut ausnutzt, aber nicht überschreitet
    const fit = (v, r, fine) => { for (let i = 0; i < 6 && r; i++) { const k = r.km / o.km; if (k <= 1 && k >= 0.9) break; const v2 = { ...v, km: v.km * Math.min(1.5, aim / r.km * (i > 2 && k > 1 ? 0.93 : 1)) }, r2 = evalPose(v2, fine); if (!r2) break; if (r.km > o.km || (r2.km <= o.km && r2.q > r.q - 0.3)) { v = v2; r = r2; } else break; } return r; };
    const over = r => 60 * Math.max(0, r.km / o.km - 1), val = r => r.q - over(r);
    const pool = []; let n = 0;
    if (o.init) for (const v0 of o.init) { let v = { ...v0, f: v0.f || 0 }, r = evalPose(v, false); if (r && r.km > o.km) r = fit(v, r, false); if (r) pool.push(r); o.onStep && o.onStep('search', ++n, o.init.length, pool.reduce((m, x) => Math.max(m, x.fid), 0), r); yield; }
    if (!o.init) for (const c of [...pick, ...pick, ...pick]) { if (n >= pick.length && pool.length >= 2) break; const again = n >= pick.length ? Math.floor(n / pick.length) : 0; if (now() > budget * (pool.length >= 3 ? 0.4 : pool.length ? 0.8 : 2.5)) break; const [gx, gy] = flat(c.e), v = { km: Math.max(1, aim / ratio) * c.sc * [1, 0.8, 0.6][again], rot: c.rot, gx, gy, f: c.f, ox: c.ox, oy: c.oy }; let r = evalPose(v, again ? false : 0); n++;
      if (r) { ratio += (r.ratio - ratio) / Math.min(6, pool.length + 1); if (r.km > o.km) r = fit(v, r, 0); if (T.flex > 0.01 && val(r) > 45) { const x = evalPose(adapt(r), 0); if (x && val(x) > val(r)) r = x; } pool.push(r); }
      o.onStep && o.onStep('search', n, pick.length, pool.reduce((m, x) => Math.max(m, x.fid), 0), r); yield; }
    pool.sort((a, b) => val(b) - val(a));
    // 3. beste Lagen verbessern: Figur anschmiegen, neu nachfahren, wiederholen – mit kleinen Stößen, um aus Sackgassen herauszukommen
    const want = o.want || 2, tops = []; for (const r of pool) { if (tops.length >= Math.max(3, want)) break; if (tops.some(t => Math.abs(((t.v.rot - r.v.rot + 540) % 360) - 180) < 20 && Math.hypot(t.v.ox - r.v.ox, t.v.oy - r.v.oy) < 0.12 * r.diag)) continue; tops.push(r); }
    for (const r of pool) { if (tops.length >= want) break; if (!tops.includes(r) && !tops.some(t => Math.abs(((t.v.rot - r.v.rot + 540) % 360) - 180) < 8 && Math.hypot(t.v.ox - r.v.ox, t.v.oy - r.v.oy) < 0.05 * r.diag)) tops.push(r); }
    let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 1073741823.5 - 1; };
    const done = []; let ti = 0;
    for (let r of tops) {
      ti++; r = evalPose(r.v, false) || r; r = fit(r.v, r, false) || r; const end = budget * ((o.init ? 0.15 : 0.4) + (o.init ? 0.85 : 0.6) * ti / tops.length); let idle = 0, cur = r;
      while (now() < end && idle < 14) {
        yield;
        let x = evalPose(adapt(cur, idle > 2 ? T.prior * (1 + rnd() * 0.7) : 0), false); if (x && x.km > o.km) x = fit(x.v, x, false);
        if (x && val(x) > val(cur) + 0.05) { cur = x; if (val(cur) > val(r)) { r = cur; idle = 0; } continue; }
        if (val(cur) > val(r)) r = cur; idle++; if (now() >= end) break;
        const h = Math.min(1, 0.35 + 0.1 * idle), jig = (g, l) => clamp(g.map(x => x + rnd() * 0.12 * h), l), v = { ...r.v, rot: fixed ? r.v.rot : r.v.rot + rnd() * 6 * h, km: r.v.km * (1 + rnd() * 0.05 * h), gx: jig(r.v.gx, G.lx), gy: jig(r.v.gy, G.ly), f: (r.v.f || 0) + rnd() * 0.02 * h, ox: r.v.ox + rnd() * 0.03 * h * r.diag, oy: r.v.oy + rnd() * 0.03 * h * r.diag }; if (maxRot < 180) v.rot = Math.max(-maxRot, Math.min(maxRot, v.rot));
        const y = evalPose(v, false); if (y) { cur = y.km > o.km ? fit(y.v, y, false) || y : y; if (val(cur) > val(r)) { r = cur; idle = 0; } } else cur = r;
      }
      let g = evalPose(r.v, true); if (g && g.km > o.km) g = fit(r.v, g, true); if (g && g.km <= o.km && val(g) >= val(r) - 1) r = g;
      // Stichweg am Start weglassen: Führt derselbe Weg vom Start zur Runde und am Ende zurück (Gipfel, Sackgasse), beginnt die Route dort, wo sich die Runde schließt.
      if (!B && closed) { const lim = Math.max(80, 0.03 * r.diag), a = r.arcs; let k = 0, len = 0; while (k < a.length / 2 - 2 && a[a.length - 1 - k] === (a[k] ^ 1) && Math.hypot(net.X[net.av[a[k]]] - A0[0], net.Y[net.av[a[k]]] - A0[1]) <= lim) { len += net.al[a[k]]; k++; } if (k) { r.arcs = a.slice(k, a.length - k); r.stem = Math.round(len); } }
      r.route = tidy(geometry(net, r.arcs), net.c); r.km = C0.plenLL(r.route) / 1000; const kl = [0, 0, 0]; for (const a of r.arcs) kl[net.ak[a >> 1]] += net.al[a]; const ks = kl[0] + kl[1] + kl[2]; r.kinds = kl.map(x => x / ks);
      done.push(r); o.onStep && o.onStep('polish', ti, tops.length, Math.max(...done.map(x => x.fid)), r);
    }
    done.sort((a, b) => val(b) - val(a)); if (done.some(r => r.km <= o.km)) for (let i = done.length - 1; i >= 0; i--) if (done[i].km > o.km) done.splice(i, 1);
    // fast gleiche Routen nur einmal zeigen
    const uniq = []; for (const r of done) { const own = new Set(r.arcs.map(a => a >> 1)); if (uniq.some(u => { let same = 0, all = 0; for (const a of u.arcs) { all += net.al[a]; if (own.has(a >> 1)) same += net.al[a]; } return same > 0.8 * all; })) continue; uniq.push(r); }
    return { off: Math.hypot(A0[0], A0[1]), list: uniq.slice(0, want), ms: now(), tested: cands.length, evals };
  }
  const plan = (net, o) => { const g = planG(net, o); let x; do x = g.next(); while (!x.done); return x.value; };
  const nearRas = (R, q) => { const cx = (q[0] - R.x0) / R.cell | 0, cy = (q[1] - R.y0) / R.cell | 0; if (cx < 0 || cy < 0 || cx >= R.W || cy >= R.H) return 1e6; let m = Infinity; for (const d of R.D) m = Math.min(m, d[cy * R.W + cx]); return m; };

  return { tidy, gestalt, decodeTile, weight, build, localize, nearestPoint, raster, quick, follow, geometry, plan, planG, pose, prep, kind, TUNE, lonX, latY, xLon, yLat, Z, EXT, WORLD, BINS };
})();
// ===== NET END =====
if (typeof module !== 'undefined') module.exports = Net;
