// ===== CORE START =====
const Core = (() => {
  // ---------- Formen (Einheitskoordinaten, y nach oben) ----------
  const heart = (() => { const a = []; for (let i = 0; i <= 72; i++) { const t = Math.PI + 2 * Math.PI * i / 72; a.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]); } for (const p of a) if (p[1] > 0) p[1] -= 3 * Math.exp(-((p[0] / 4.5) ** 2)) * Math.min(1, p[1] / 4); return a; })();
  const star = (() => { const a = []; for (let i = 0; i <= 10; i++) { const r = i % 2 ? 0.42 : 1, w = Math.PI / 2 + i * Math.PI / 5; a.push([r * Math.cos(w), r * Math.sin(w)]); } return a; })();
  // Katzenkopf: klare Silhouette mit zwei Ohren – bleibt auch bei Abweichungen gut erkennbar
  const cat = [[0,-1],[0.5,-0.9],[0.85,-0.6],[1.0,-0.15],[0.98,0.3],[0.85,0.62],[0.95,1.35],[0.45,0.88],[0,0.95],[-0.45,0.88],[-0.95,1.35],[-0.85,0.62],[-0.98,0.3],[-1.0,-0.15],[-0.85,-0.6],[-0.5,-0.9],[0,-1]];
  const dino = [[0,1.5],[2,2.6],[4,3.6],[6,4.2],[7.5,4],[8.8,5.5],[9.6,6.8],[10.6,7],[11.2,6.6],[10.4,6.2],[9.8,6],[8.6,3.6],[8.2,2.6],[8.2,0],[7.4,0],[7.3,1.8],[5,1.8],[4.9,0],[4.1,0],[4,2],[2.5,1.9],[0,1.5]];

  const SHAPES = {
    herz:   { name: 'Herz',  pts: heart,  smooth: true,  closed: true, up: 8, zones: { x: [-16, 0, 16], y: [-17, -6, 2, 12], lx: [[-0.3, 0.05], [-0.3, 0.05]], ly: [[-0.05, 0.3], [-0.1, 0.3], [0, 0.25]] } },
    stern:  { name: 'Stern', pts: star,   smooth: false, closed: true, zones: { x: [-1, -0.32, 0.32, 1], y: [-0.81, -0.36, 0.32, 1], lim: 0.2 }, up: 0 },
    katze:  { name: 'Katze', pts: cat,    smooth: false, closed: true, zones: { x: [-1, -0.45, 0.45, 1], y: [-1, 0, 0.88, 1.35], lx: [[-0.2, 0.2], [-0.2, 0.2], [-0.2, 0.2]], ly: [[-0.2, 0.2], [-0.2, 0.2], [0, 0.3]] }, up: 8 },
    dino:   { name: 'Dino',  pts: dino,   smooth: false, closed: true, zones: { x: [0, 4, 8.2, 11.2], y: [0, 1.85, 4.2, 7], lim: 0.3 }, up: 2 },
  };

  // Einstrich-Blockschrift: Raster 2 breit, 3 hoch, Zurückfahren erlaubt
  const FONT = {
    A:[[0,0],[0,3],[2,3],[2,1.5],[0,1.5],[2,1.5],[2,0]], B:[[0,0],[0,3],[1.5,3],[2,2.25],[1.5,1.5],[0,1.5],[1.5,1.5],[2,0.75],[1.5,0],[0,0]],
    C:[[0,0],[0,3],[2,3],[0,3],[0,0],[2,0]], D:[[0,0],[0,3],[1.3,3],[2,2.2],[2,0.8],[1.3,0],[0,0]],
    E:[[0,0],[0,3],[2,3],[0,3],[0,1.5],[1.5,1.5],[0,1.5],[0,0],[2,0]], F:[[0,0],[0,3],[2,3],[0,3],[0,1.5],[1.5,1.5],[0,1.5],[0,0]],
    G:[[0,0],[0,3],[2,3],[0,3],[0,0],[2,0],[2,1.5],[1,1.5],[2,1.5],[2,0]], H:[[0,0],[0,3],[0,1.5],[2,1.5],[2,3],[2,0]],
    I:[[1,0],[1,3],[1,0]], J:[[0,0],[0,1],[0,0],[2,0],[2,3],[2,0]],
    K:[[0,0],[0,3],[0,1.5],[2,3],[0,1.5],[2,0]], L:[[0,0],[0,3],[0,0],[2,0]], M:[[0,0],[0,3],[1,1.5],[2,3],[2,0]],
    N:[[0,0],[0,3],[2,0],[2,3],[2,0]], O:[[0,0],[0,3],[2,3],[2,0],[0,0],[2,0]], P:[[0,0],[0,3],[2,3],[2,1.5],[0,1.5],[0,0]],
    Q:[[0,0],[0,3],[2,3],[2,0],[0,0],[2,0],[1.2,0.8],[2,0]], R:[[0,0],[0,3],[2,3],[2,1.5],[0,1.5],[2,0]],
    S:[[0,0],[2,0],[2,1.5],[0,1.5],[0,3],[2,3],[0,3],[0,1.5],[2,1.5],[2,0]], T:[[0,0],[1,0],[1,3],[0,3],[2,3],[1,3],[1,0],[2,0]],
    U:[[0,0],[0,3],[0,0],[2,0],[2,3],[2,0]], V:[[1,0],[0,3],[1,0],[2,3],[1,0],[2,0]], W:[[0.5,0],[0,3],[0.5,0],[1,1.5],[1.5,0],[2,3],[1.5,0],[2,0]],
    X:[[0,0],[2,3],[1,1.5],[0,3],[2,0]], Y:[[1,0],[1,1.5],[0,3],[1,1.5],[2,3],[1,1.5],[1,0],[2,0]], Z:[[0,0],[2,3],[0,3],[2,3],[0,0],[2,0]],
    0:[[0,0],[0,3],[2,3],[2,0],[0,0],[2,0]], 1:[[1,0],[1,3],[0.4,2.4],[1,3],[1,0],[2,0]], 2:[[0,0],[0,1.5],[2,1.5],[2,3],[0,3],[2,3],[2,1.5],[0,1.5],[0,0],[2,0]],
    3:[[0,0],[2,0],[2,1.5],[0.6,1.5],[2,1.5],[2,3],[0,3],[2,3],[2,0]], 4:[[1.5,0],[1.5,3],[0,1],[2,1],[1.5,1],[1.5,0],[2,0]],
    5:[[0,0],[2,0],[2,1.5],[0,1.5],[0,3],[2,3],[0,3],[0,1.5],[2,1.5],[2,0]], 6:[[0,0],[0,3],[2,3],[0,3],[0,0],[2,0],[2,1.5],[0,1.5],[0,0],[2,0]], 7:[[1,0],[2,3],[0,3],[2,3],[1,0],[2,0]],
    8:[[0,0],[0,3],[2,3],[2,0],[0,0],[0,1.5],[2,1.5],[2,0]], 9:[[0,0],[2,0],[2,3],[0,3],[0,1.5],[2,1.5],[2,0]],
    '♥':[[1,0],[0,2],[0,2.7],[0.5,3],[1,2.5],[1.5,3],[2,2.7],[2,2],[1,0],[2,0]]
  };
  // Optischer Zeichenabstand: Für jedes Zeichenpaar wird der Abstand so gewählt, dass die einander zugewandten Seiten
  // nirgends zu eng (GMIN) und im Mittel weit genug (GAVG) auseinanderliegen. Zwei senkrechte Striche nebeneinander
  // (H|I, N|N) bekommen mehr Platz, offene Seiten (L, T, 7, V) rücken enger zusammen. Ziel: gute Lesbarkeit.
  const PROF_Y = []; for (let y = 0.3; y <= 3.001; y += 0.1) PROF_Y.push(y);
  const profCache = new Map();
  function glyphProfile(g) {
    if (profCache.has(g)) return profCache.get(g);
    const left = [], right = [];
    for (const y of PROF_Y) {
      const xs = [];
      for (let i = 1; i < g.length; i++) {
        const [x1, y1] = g[i - 1], [x2, y2] = g[i];
        if (Math.abs(y2 - y1) < 1e-9) { if (Math.abs(y - y1) <= 0.05) xs.push(x1, x2); }
        else if (y >= Math.min(y1, y2) - 1e-9 && y <= Math.max(y1, y2) + 1e-9) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
      }
      left.push(xs.length ? Math.min(...xs) : null); right.push(xs.length ? Math.max(...xs) : null);
    }
    const p = { left, right }; profCache.set(g, p); return p;
  }
  const GMIN = 1.3, GAVG = 1.8, GCAP = 3;
  function pairAdvance(A, B) {
    const pa = glyphProfile(A), pb = glyphProfile(B);
    // Grundlinie nie rückwärts fahren: das nächste Zeichen beginnt hinter dem Ende des vorigen
    const a0 = Math.max(1.5, A[A.length - 1][0] + 0.6 - B[0][0]);
    for (let a = a0; a < 8; a += 0.05) {
      let mn = Infinity, sum = 0;
      for (let k = 0; k < PROF_Y.length; k++) {
        const r = pa.right[k], l = pb.left[k];
        const d = r == null || l == null ? GCAP : Math.min(GCAP, a + l - r);
        if (d < mn) mn = d; sum += d;
      }
      if (mn >= GMIN && sum / PROF_Y.length >= GAVG) return a;
    }
    return 8;
  }
  function textShape(str, loop) {
    const s = str.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').replace(/[\u2764\u2661\u{1F493}-\u{1F49F}\u{1F9E1}\u{1F5A4}]\uFE0F?/gu, '♥').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const pts = [], kx = []; let x = 0, prev = null, gapExtra = 0;
    for (const ch of s) {
      if (ch === ' ') { if (prev) gapExtra += 2.4; continue; }   // Wortabstand
      const g = FONT[ch]; if (!g) continue;
      if (prev) x += pairAdvance(prev, g) + gapExtra;
      for (const [gx, gy] of g) pts.push([x + gx, gy]); { const q = g.map(p => x + p[0]); kx.push(Math.min(...q), Math.max(...q)); }
      prev = g; gapExtra = 0;
    }
    if (pts.length < 2) return null;
    if (loop) { const end = pts[pts.length - 1]; pts.push([end[0], -0.9], [0, -0.9], [0, 0]); }
    const knots = kx.filter((v, i) => i === 0 || v > kx[i - 1] + 0.2);
    return { name: 'Text „' + str + '“', pts, smooth: false, closed: !!loop, text: true, zones: { x: knots.length > 1 ? knots : undefined, y: loop ? [-0.9, 0, 1.5, 3] : [0, 1.5, 3], lim: 0.26 } };
  }

  // ---------- Geometrie ----------
  const D2R = Math.PI / 180;
  function proj(c) { const kx = 111320 * Math.cos(c[0] * D2R), ky = 110574; return { xy: p => [(p[1] - c[1]) * kx, (p[0] - c[0]) * ky], ll: q => [c[0] + q[1] / ky, c[1] + q[0] / kx] }; }
  const hyp = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  function plen(p) { let s = 0; for (let i = 1; i < p.length; i++) s += hyp(p[i - 1], p[i]); return s; }
  function resample(p, step) {
    if (p.length < 2) return p.slice();
    const out = [p[0]]; let need = step;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], L = hyp(a, b);
      while (need <= L) { const t = need / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); need += step; }
      need -= L;
    }
    const last = p[p.length - 1]; if (hyp(out[out.length - 1], last) > 1e-6) out.push(last);
    return out;
  }
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function polyDist(p, poly) { let m = Infinity; for (let i = 1; i < poly.length; i++) { const d = segDist(p, poly[i - 1], poly[i]); if (d < m) m = d; } return m; }
  function bbox(p) { let a = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of p) { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } return a; }
  // Geschlossene Form so umsortieren, dass sie beim Anteil f des Umfangs beginnt
  function startAt(p, f) {
    if (!f) return p.slice();
    const total = plen(p), target = (f % 1) * total; let acc = 0;
    for (let i = 1; i < p.length; i++) {
      const L = hyp(p[i - 1], p[i]);
      if (acc + L >= target) {
        const t = L ? (target - acc) / L : 0, q = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
        return [q, ...p.slice(i, p.length - 1), ...p.slice(0, i), q];
      }
      acc += L;
    }
    return p.slice();
  }
  function nearestFrac(p, q) {
    let best = Infinity, bf = 0, acc = 0; const total = plen(p);
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], L = hyp(a, b), dx = b[0] - a[0], dy = b[1] - a[1];
      let t = L ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (L * L) : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
      if (d < best) { best = d; bf = (acc + t * L) / total; }
      acc += L;
    }
    return bf;
  }

  // Form in Meter um den Startpunkt platzieren
  // opt: {shape, start:[lat,lon], shapeKm, rot, f, mode:'A'|'B', dir, dist}
  function place(opt) {
    const s = opt.shape; let u = s.pts;
    const L = plen(u), mpu = opt.shapeKm * 1000 / L;
    const bb = bbox(u), cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    const r = -(opt.rot || 0) * D2R, cs = Math.cos(r), sn = Math.sin(r);
    let m = u.map(([x, y]) => { const X = (x - cx) * mpu, Y = (y - cy) * mpu; return [X * cs - Y * sn, X * sn + Y * cs]; });
    if (s.closed && opt.mode !== 'B') m = startAt(m, opt.f || 0);
    let off;
    if (opt.mode === 'B') {
      // Figur im Umkreis: ihr dem Start zugewandter Rand liegt opt.dist km vom Start entfernt
      const a = (opt.dir || 0) * D2R, e = [Math.sin(a), Math.cos(a)];
      const minP = Math.min(...m.map(([x, y]) => x * e[0] + y * e[1])), d = opt.dist * 1000 - minP;
      off = [e[0] * d, e[1] * d];
      m = m.map(([x, y]) => [x + off[0], y + off[1]]);
      for (let it = 0; it < 2; it++) {   // nachjustieren, damit der nächste Punkt wirklich opt.dist entfernt ist
        const k = opt.dist * 1000 - Math.min(...m.map(([x, y]) => Math.hypot(x, y)));
        m = m.map(([x, y]) => [x + e[0] * k, y + e[1] * k]); off = [off[0] + e[0] * k, off[1] + e[1] * k];
      }
      if (s.closed) m = startAt(m, nearestFrac(m, [0, 0]));
    } else {
      off = [-m[0][0], -m[0][1]];
      m = m.map(([x, y]) => [x + off[0], y + off[1]]);
    }
    const P = proj(opt.start);
    return { meters: m, ll: m.map(P.ll), proj: P };
  }

  // Wegpunkte aus der platzierten Form
  function waypoints(m, smooth, P) {
    const total = plen(m), S = Math.max(P.minS, Math.min(1400, total / P.div));
    let w = [];
    if (smooth) w = resample(m, S);
    else {
      for (let i = 1; i < m.length; i++) {
        const a = m[i - 1], b = m[i], L = hyp(a, b), n = Math.max(1, Math.ceil(L / S));
        for (let k = 0; k < n; k++) w.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
      w.push(m[m.length - 1]);
    }
    const out = [w[0]];
    for (let i = 1; i < w.length; i++) if (hyp(out[out.length - 1], w[i]) > 30 || i === w.length - 1) out.push(w[i]);
    return out;
  }

  // Formtreue: mittlerer Abstand Route<->Form, bezogen auf die Formgröße
  function fidelity(routeM, shapeM) {
    const bb = bbox(shapeM), diag = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]);
    const rl = plen(routeM), sl = plen(shapeM);
    const rs = resample(routeM, Math.max(30, rl / 900)), ss = resample(shapeM, Math.max(30, sl / 600));
    const rr = resample(routeM, Math.max(15, rl / 2500));
    const a1 = rs.map(p => polyDist(p, shapeM)), a2 = ss.map(p => polyDist(p, rr));
    const mean = a => a.reduce((s, x) => s + x, 0) / a.length, p90 = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * 0.9))]; };
    const avg = (mean(a1) + mean(a2)) / 2;
    // gewohnte Skala (wie bis 2026-12-13): mittlere Abweichung bezogen auf 9 % der Figurdiagonale; Ausreißer als Zusatzangabe
    return { score: Math.max(0, Math.round(100 * (1 - avg / (0.09 * diag)))), exact: Math.max(0, 100 * (1 - avg / (0.09 * diag))), avgM: Math.round(avg), p90M: Math.round(Math.max(p90(a1), p90(a2))) };
  }

  function gain(h) {
    let g = 0, ref = null;
    for (const v of h) { if (v == null) continue; if (ref == null) { ref = v; continue; } if (v - ref > 3) { g += v - ref; ref = v; } else if (ref - v > 3) ref = v; }
    return ref == null ? null : Math.round(g);      // keine Höhendaten ist nicht dasselbe wie 0 m
  }

  // Polyline (Valhalla: Präzision 6)
  function decode(str, prec = 6) {
    const f = 10 ** prec, out = []; let i = 0, lat = 0, lon = 0;
    while (i < str.length) {
      for (const k of [0, 1]) {
        let sh = 0, res = 0, b; do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << sh; sh += 5; } while (b >= 32);
        const d = res & 1 ? ~(res >> 1) : res >> 1; if (k === 0) lat += d; else lon += d;
      }
      out.push([lat / f, lon / f]);
    }
    return out;
  }
  function encode(pts, prec = 6) {
    const f = 10 ** prec; let s = '', pl = 0, pn = 0;
    const enc = v => { v = v < 0 ? ~(v << 1) : v << 1; let r = ''; while (v >= 32) { r += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return r + String.fromCharCode(v + 63); };
    for (const [la, lo] of pts) { const a = Math.round(la * f), b = Math.round(lo * f); s += enc(a - pl) + enc(b - pn); pl = a; pn = b; }
    return s;
  }

  // Sportarten: Umwegfaktor für den Reserveweg und übliche Länge als Richtwert (km)
  const SPORTS = {
    gravel:  { name: 'Gravel',   detour: 1.5,  km: 30 },
    mtb:     { name: 'MTB',      detour: 1.55, km: 30 },
    rennrad: { name: 'Rennrad',  detour: 1.4,  km: 50 },
    laufen:  { name: 'Laufen',   detour: 1.4,  km: 10 },
    wandern: { name: 'Wandern',  detour: 1.4,  km: 15 },
  };
  // Profile für GPS-Art: möglichst direkte Wege statt „bequemer“ Umwege.
  // shortest = reine Distanz (Zugangsregeln gelten weiter); Höhen werden nur beim Ranking bewertet.
  function costing(sport) {
    switch (sport) {
      case 'mtb': return ['bicycle', { bicycle_type: 'Mountain', shortest: true, use_roads: 0.5, avoid_bad_surfaces: 0, use_hills: 1 }];
      case 'rennrad': return ['bicycle', { bicycle_type: 'Road', use_roads: 0.8, avoid_bad_surfaces: 0.9, use_hills: 0.7 }];
      case 'laufen': return ['pedestrian', { shortest: true, walking_speed: 10, use_tracks: 1, use_hills: 1, use_living_streets: 1 }];
      case 'wandern': return ['pedestrian', { shortest: true, use_tracks: 1, use_hills: 1, use_living_streets: 1 }];
      default: return ['bicycle', { bicycle_type: 'Cross', shortest: true, use_roads: 0.5, avoid_bad_surfaces: 0, use_hills: 1 }];
    }
  }

  // Varianten: Drehung, Größe, Ankerpunkt (A) bzw. Richtung/Abstand (B)
  // Kandidaten für die automatische Suche. fixedRot: null = automatisch, sonst feste Drehung in Grad
  function variants(n, shape, mode, fixedRot) {
    const fixed = fixedRot != null && fixedRot !== '' && !isNaN(+fixedRot);
    const out = [], dirs = [0, 180, 90, 270, 45, 225, 135, 315];
    if (shape.text) {
      const R = [0, 12, -12, 0, 24, -24, 6, -6, 0, 18, -18, 0], SC = [1, 1, 1, .85, 1, 1, .92, .92, 1.12, .9, .9, .75];
      for (let i = 0; i < n; i++) out.push({ rot: fixed ? +fixedRot : R[i % 12], f: 0, sc: fixed ? [1, .9, 1.1, .8, 1.2, .95, 1.05, .85, 1.15, .75, 1, .9][i % 12] : SC[i % 12] });
    } else {
      const R = shape.up >= 5 ? [0, 20, -20, 40, -40, 10, -10, 30, -30, 0, 20, -20, 40, -40, 10, -10] : [0, 90, 180, -90, 45, -135, 135, -45, 30, -150, 150, -30, 60, -120, 120, -60];
      const F = [0, .5, .25, .75];
      for (let i = 0; i < n; i++) {
        const rot = fixed ? +fixedRot : R[i % 16], f = shape.closed ? F[(fixed ? i : Math.floor(i / 4) + i) % 4] : 0;
        out.push({ rot, f, sc: i < 16 ? 1 : (i % 2 ? .88 : 1.1) });
      }
    }
    if (mode === 'B') out.forEach((v, i) => { v.dir = dirs[i % 8]; v.distF = [0.35, 0.9, 0.65][i % 3]; });
    return out;
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Ein Takt je Server, auch über mehrere Clients und gleichzeitige Aufrufe hinweg (Regel der Betreiber: höchstens 1 Anfrage pro Sekunde)
  // Anfragen mit Zeitlimit; „Abbrechen“ beendet auch laufende (sonst hängt die App, wenn ein Server nicht antwortet)
  let ctl = new AbortController(); const cancel = () => { ctl.abort(); ctl = new AbortController(); };
  async function timed(url, o) { const c = new AbortController(), h = setTimeout(() => c.abort(), 20000), s = ctl.signal, f = () => c.abort(); s.addEventListener('abort', f); try { const r = await fetch(url, { ...o, signal: c.signal }), body = await r.text(); return { ok: r.ok, status: r.status, text: async () => body, json: async () => JSON.parse(body) }; } finally { clearTimeout(h); s.removeEventListener('abort', f); } }
  const slot = new Map();
  async function turn(base, pause) { const now = Date.now(), t = Math.max(now, slot.get(base) || 0); slot.set(base, t + pause); if (t > now) await sleep(t - now); }

  // Routing-Client (Valhalla)
  function client(base, pause, fetchFn) {
    const F = fetchFn || timed;
    async function call(path, body) {
      await turn(base, pause);
      const r = await F(base.replace(/\/$/, '') + path, { method: 'POST', body: JSON.stringify(body) });
      let j; try { j = await r.json(); } catch { throw new Error('Server antwortet nicht (HTTP ' + r.status + ')'); }
      if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status));
      return j;
    }
    async function route(locs, cost) {
      const [c, o] = cost, j = await call('/route', { locations: locs.map(p => ({ lat: +p[0].toFixed(6), lon: +p[1].toFixed(6), type: 'break' })), costing: c, costing_options: { [c]: o }, units: 'kilometers', directions_type: 'none' });
      let pts = []; for (const leg of j.trip.legs) { const d = decode(leg.shape, 6); if (pts.length) d.shift(); pts = pts.concat(d); }
      return pts;
    }
    async function heights(pts) {
      const step = Math.max(40, plenLL(pts) / 3000);
      const j = await call('/height', { encoded_polyline: encode(pts, 6), resample_distance: Math.round(step), range: false });
      return j.height || [];
    }
    return { engine: 'valhalla', route, heights };
  }

  // ---------- BRouter (zweiter Routing-Dienst, z. B. brouter.de) ----------
  // Ein Aufruf nimmt viele Wegpunkte auf einmal.
  // Profile wie auf brouter.de angeboten; Parameter: Höhe und Radrouten nicht bevorzugen -> direktere Wege entlang der Figur
  function brProfile(sport) {
    switch (sport) {
      case 'rennrad': return ['fastbike', { consider_elevation: 0 }];
      case 'laufen': case 'wandern': return ['shortest', {}];
      default: return ['trekking', { consider_elevation: 0, ignore_cycleroutes: 1 }];
    }
  }
  function brClient(base, pause, sport, fetchFn) {
    const F = fetchFn || timed;
    const [prof, par] = brProfile(sport);
    async function route(locs) {
      await turn(base, pause);
      const q = 'lonlats=' + locs.map(p => p[1].toFixed(6) + ',' + p[0].toFixed(6)).join('%7C') + '&profile=' + prof + '&alternativeidx=0&format=geojson' +
        Object.entries(par).map(([k, v]) => '&profile:' + k + '=' + v).join('');
      let r; try { r = await F(base.replace(/\/$/, '') + '/brouter?' + q); } catch (e) { throw new Error('BRouter nicht erreichbar'); }
      const txt = await r.text();
      if (!r.ok) throw new Error('BRouter: ' + ((txt || '').trim().split('\n')[0] || 'HTTP ' + r.status).slice(0, 160));
      let j; try { j = JSON.parse(txt); } catch { throw new Error('BRouter: unerwartete Antwort'); }
      const co = j.features && j.features[0] && j.features[0].geometry && j.features[0].geometry.coordinates;
      if (!co || co.length < 2) throw new Error('BRouter: keine Route gefunden');
      return co.map(([lon, lat]) => [lat, lon]);
    }
    return { engine: 'brouter', chunk: 60, route };
  }
  function plenLL(pts) { if (pts.length < 2) return 0; const P = proj(pts[0]); return plen(pts.map(P.xy)); }

  // ---------- Sackgassen (Hin-und-zurück-Stichwege) entfernen ----------
  // r: Route in Metern, s: Form in Metern. Gibt Liste der zu behaltenden Indizes + Anzahl entfernter Stiche zurück.
  function removeSpurs(r, s, o = {}) {
    const tol = o.tol || 18, maxSpur = o.maxSpur || 4000, minTip = o.minTip || 35;
    const stS = Math.max(20, plen(s) / 700), shapeS = resample(s, stS);
    // scharfe Umkehrstellen der Figur (Richtungswechsel >= 120° über ca. ±60 m)
    const bbS = bbox(s), diagS = Math.hypot(bbS[2] - bbS[0], bbS[3] - bbS[1]);
    const band = o.band || Math.max(45, 0.02 * diagS), band2 = Math.max(60, 0.03 * diagS), tipR = o.tipR || Math.max(80, 0.03 * diagS), figL = plen(s);
    const tips = []; { const k = Math.max(2, Math.round(60 / stS));
      for (let t = 0; t < shapeS.length; t++) {
        const a = shapeS[Math.max(0, t - k)], b = shapeS[t], cc = shapeS[Math.min(shapeS.length - 1, t + k)];
        const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [cc[0] - b[0], cc[1] - b[1]], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
        if (!l1 || !l2) { if (t === 0 || t === shapeS.length - 1) tips.push(b); continue; }   // offene Enden (Text) zählen als Spitze
        const ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2)))) * 180 / Math.PI;
        if (ang >= 120) tips.push(b);
      } }
    let idx = r.map((_, i) => i), removed = 0; const keptKeys = new Set();
    for (let iter = 0; iter < 60; iter++) {
      const p = idx.map(i => r[i]), n = p.length; if (n < 5) break;
      const cum = new Float64Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + hyp(p[i - 1], p[i]);
      // Raster für schnelle Nachbarsuche
      const G = 25, grid = new Map(), key = (x, y) => Math.floor(x / G) + ',' + Math.floor(y / G);
      p.forEach((q, i) => { const k = key(q[0], q[1]); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
      // nächster Routenpunkt je Formpunkt (für Qualitätsprüfung)
      let found = null;
      for (let j = 2; j < n && !found; j++) {
        const gx = Math.floor(p[j][0] / G), gy = Math.floor(p[j][1] / G); let bestI = -1;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          for (const i of grid.get((gx + dx) + ',' + (gy + dy)) || []) {
            if (i >= j - 1 || cum[j] - cum[i] > maxSpur || cum[j] - cum[i] < 2 * minTip) continue;
            if (hyp(p[i], p[j]) > tol) continue;
            if (bestI < 0 || i < bestI) bestI = i;
          }
        }
        if (bestI < 0) continue;
        let i = bestI, jj = j;
        // Stich bis zur Abzweigung ausdehnen
        for (let g = 0; g < 5000; g++) {
          const T = tol + 7, c = [];
          if (i > 0 && jj < n - 1) c.push([hyp(p[i - 1], p[jj + 1]), -1, 1]);
          if (i > 0) c.push([hyp(p[i - 1], p[jj]), -1, 0]);
          if (jj < n - 1) c.push([hyp(p[i], p[jj + 1]), 0, 1]);
          const ok = c.filter(x => x[0] < T).sort((a, b) => a[0] - b[0]);
          if (!ok.length || cum[jj + ok[0][2]] - cum[i + ok[0][1]] > maxSpur) break;
          i += ok[0][1]; jj += ok[0][2];
        }
        const j2 = jj;
        // Spitze = weitester Punkt von p[i]
        let m = i, md = 0; for (let k = i + 1; k < j2; k++) { const d = hyp(p[i], p[k]); if (d > md) { md = d; m = k; } }
        if (md < minTip) { j = Math.max(j, j2); continue; }
        // Hin- und Rückweg müssen deckungsgleich sein
        const out = p.slice(i, m + 1), back = p.slice(m, j2 + 1);
        const smp = resample(out, 15); let near = 0; for (const q of smp) if (polyDist(q, back) < tol + 7) near++;
        if (near / smp.length < 0.9 && cum[j2] - cum[i] > (o.maxLoop || 1500)) { j = Math.max(j, j2); continue; }
        const kk = idx[i] + '-' + idx[j2]; if (keptKeys.has(kk)) { j = Math.max(j, j2); continue; }
        // Behalten nur, wenn der Stich eine Spitze der Figur zeichnet (Sternspitze, Fuß, Buchstabenstrich):
        // Seine Spitze liegt an einer Stelle, an der die Figur selbst scharf umkehrt, und er läuft dabei an der Figur entlang.
        // Alle anderen Abstecher („kurz auf die Figur und zurück“) werden entfernt – lieber gerade fahren.
        // Runde (kein deckungsgleicher Rückweg, z. B. ein „O“): behalten, wenn sie an der Figur entlangläuft.
        // Hin und zurück: nur, wenn er an der Figur ENTLANG läuft (nicht quer auf sie zu) und an einer Spitze endet
        // bzw. die Figur diesen Strich selbst zweimal fährt – oder wenn er ein großes Stück der Figur zeichnet.
        const isOutBack = near / smp.length >= 0.9, tipOk = tips.some(q => hyp(q, p[m]) < tipR);
        const chk = resample(isOutBack ? out : p.slice(i, j2 + 1), 15);
        let near2 = 0, par = 0, twice = 0;
        for (let k = 0; k < chk.length; k++) {
          const q = chk[k]; let bt = 0, bd = Infinity;
          for (let t = 0; t < shapeS.length; t++) { const dd = hyp(q, shapeS[t]); if (dd < bd) { bd = dd; bt = t; } }
          if (bd >= band2) continue;
          near2++;
          // Richtung von Stich und Figur vergleichen (ungerichtet, < 50°)
          const q2 = chk[Math.min(chk.length - 1, k + 1)], q1 = chk[Math.max(0, k - 1)], f2 = shapeS[Math.min(shapeS.length - 1, bt + 2)], f1 = shapeS[Math.max(0, bt - 2)];
          const u = [q2[0] - q1[0], q2[1] - q1[1]], w = [f2[0] - f1[0], f2[1] - f1[1]], lu = Math.hypot(...u), lw = Math.hypot(...w);
          if (lu && lw && Math.abs(u[0] * w[0] + u[1] * w[1]) / (lu * lw) > 0.64) par++;
          // läuft die Figur hier selbst zweimal entlang (Hin-und-zurück-Strich, z. B. bei Buchstaben)?
          let groups = 0, last = -1e9; for (let t = 0; t < shapeS.length; t++) if (hyp(q, shapeS[t]) < band) { if (t - last > 2 * band / stS + 1) groups++; last = t; }
          if (groups >= 2) twice++;
        }
        const n2 = chk.length || 1, along = par / n2, nearF = near2 / n2, retrace = twice / n2 >= 0.5;
        const big = (cum[m] - cum[i]) >= Math.max(600, 0.05 * figL);
        const keep = isOutBack ? (((tipOk || retrace) && along >= 0.5) || (big && nearF >= 0.35)) : nearF >= 0.5;
        if (o.debug) o.debug.push({ len: Math.round(cum[j2] - cum[i]), isOutBack, tipOk, retrace, big, along: +along.toFixed(2), nearF: +nearF.toFixed(2), keep });
        if (keep) { keptKeys.add(kk); j = Math.max(j, j2); continue; }
        found = [i, j2];
      }
      if (!found) break;
      idx = idx.slice(0, found[0] + 1).concat(idx.slice(found[1] + 1)); removed++;
    }
    return { keep: idx, removed };
  }

  // Wegpunkte in Abschnitte mit max. n Punkten (1 Punkt Überlappung)
  function chunks(w, n) { const out = []; for (let i = 0; i < w.length - 1; i += n - 1) out.push(w.slice(i, i + n)); return out; }

  // Reserveweg: eine Lage der Figur über Wegpunkte von einem Routing-Server verbinden lassen
  async function runVariant(cl, cfg, v, detour) {
    // Bei „Figur im Umkreis“ gilt die Länge nur für die Figur; der Weg zum Einstieg ist nicht Teil der Route
    const pl = place({ shape: cfg.shape, start: cfg.start, shapeKm: Math.max(1, cfg.km * 0.88 / detour) * v.sc, rot: v.rot, f: v.f, mode: cfg.mode, dir: v.dir, dist: cfg.approachKm * (v.distF || 0) });
    // grob = schnelle Vorauswahl mit wenigen Wegpunkten
    const wLL = waypoints(pl.meters, cfg.shape.smooth, cfg.coarse ? { div: 16, minS: 450 } : { div: 32, minS: 220 }).map(pl.proj.ll), cost = costing(cfg.sport);
    let route = [];
    for (const part of chunks(wLL, cl.chunk || cfg.chunk)) { const seg = await cl.route(part, cost); if (route.length) seg.shift(); route = route.concat(seg); }
    if (route.length > 4) route = removeSpurs(route.map(pl.proj.xy), pl.meters).keep.map(i => route[i]);
    let full = route, entry = null, entryKm = null;
    if (cfg.mode === 'B') {
      // Einstieg = Routenpunkt am nächsten zum Start; geschlossene Runden beginnen dort
      const S0 = pl.proj.xy(cfg.start), q = route.map(pl.proj.xy), away = p => Math.hypot(p[0] - S0[0], p[1] - S0[1]);
      let bi = 0; q.forEach((p, i) => { if (away(p) < away(q[bi])) bi = i; });
      if (hyp(q[0], q[q.length - 1]) < 150 && bi > 0 && bi < route.length - 1) full = route.slice(bi).concat(route.slice(1, bi + 1));
      entry = full[0]; entryKm = away(pl.proj.xy(entry)) / 1000;
    }
    const fid = fidelity(route.map(pl.proj.xy), pl.meters);
    return { engine: cl.engine, v, route: full, entry, entryKm, shapeLL: pl.ll, km: plenLL(full) / 1000, hm: null, fid: fid.score, avgM: fid.avgM, p90M: fid.p90M, shapeKm: plen(pl.meters) / 1000, routeShapeKm: plenLL(route) / 1000 };
  }

  async function addHeights(cl, r) { try { r.hm = gain(await cl.heights(r.route)); } catch (e) { r.hm = null; } return r; }

  function rank(list, cfg) {
    for (const r of list) { r.tooLong = r.km > cfg.km + 0.05; r.tooHigh = r.hm != null && r.hm > cfg.hm; r.ok = !r.tooLong && !r.tooHigh; }
    return list.slice().sort((a, b) => (b.ok - a.ok) || (b.fid - a.fid));
  }

  function gpx(name, pts) {
    const esc = s => s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
    return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="GPS-Art Planer" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + esc(name) + '</name></metadata>\n<trk><name>' + esc(name) + '</name><trkseg>\n' +
      pts.map(p => '<trkpt lat="' + p[0].toFixed(6) + '" lon="' + p[1].toFixed(6) + '"/>').join('\n') + '\n</trkseg></trk>\n</gpx>\n';
  }

  return { cancel, resampleM: resample, addHeights, SHAPES, SPORTS, textShape, place, fidelity, gain, costing, variants, client, brClient, runVariant, removeSpurs, rank, gpx, plen, plenLL, proj };
})();
// ===== CORE END =====
if (typeof module !== 'undefined') module.exports = Core;
