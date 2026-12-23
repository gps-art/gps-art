// ===== OUTLINE START =====
const Outline = (() => {
  // mask: Uint8Array w*h (1 = Figur). Behält nur die größte zusammenhängende Fläche (8er-Nachbarschaft)
  function largest(mask, w, h) {
    const lab = new Int32Array(w * h), q = new Int32Array(w * h); let best = 0, bestN = 0, id = 0;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i] || lab[i]) continue;
      id++; let qh = 0, qt = 0, n = 0; q[qt++] = i; lab[i] = id;
      while (qh < qt) {
        const p = q[qh++], x = p % w, y = (p / w) | 0; n++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const k = Y * w + X; if (mask[k] && !lab[k]) { lab[k] = id; q[qt++] = k; }
        }
      }
      if (n > bestN) { bestN = n; best = id; }
    }
    const out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) out[i] = lab[i] === best ? 1 : 0;
    return { mask: out, count: bestN };
  }
  // Moore-Nachbar-Konturverfolgung (im Uhrzeigersinn, Bildkoordinaten)
  function trace(m, w, h) {
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
    let sx = -1, sy = -1;
    outer: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { sx = x; sy = y; break outer; }
    if (sx < 0) return [];
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    const pts = [[sx, sy]]; let x = sx, y = sy, d = 0, firstDir = -1;
    for (let it = 0; it < 8 * w * h; it++) {
      let found = -1;
      for (let k = 0; k < 8; k++) { const i = (d + 6 + k) % 8; if (at(x + D[i][0], y + D[i][1])) { found = i; break; } }
      if (found < 0) break; // Einzelpixel
      if (x === sx && y === sy) { if (firstDir === found && pts.length > 2) break; if (firstDir < 0) firstDir = found; }
      x += D[found][0]; y += D[found][1]; d = found; pts.push([x, y]);
    }
    if (pts.length > 1 && pts[pts.length - 1][0] === sx && pts[pts.length - 1][1] === sy) pts.pop();
    return pts;
  }
  function smooth(p, k) {
    const n = p.length; if (n < 5 || k < 1) return p.slice();
    return p.map((_, i) => { let sx = 0, sy = 0; for (let j = -k; j <= k; j++) { const q = p[(i + j + n) % n]; sx += q[0]; sy += q[1]; } return [sx / (2 * k + 1), sy / (2 * k + 1)]; });
  }
  function dp(p, eps) { // offene Linie
    if (p.length < 3) return p.slice();
    const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let md = -1, mi = -1; const [ax, ay] = p[a], [bx, by] = p[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * (p[i][0] - ax) - dx * (p[i][1] - ay)) / L; if (d > md) { md = d; mi = i; } }
      if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return p.filter((_, i) => keep[i]);
  }
  // geschlossene Kontur auf etwa target Punkte vereinfachen
  function simplifyClosed(p, target) {
    if (p.length <= target) return p.concat([p[0]]);
    // am weitesten entfernten Punkt vom Start teilen
    let far = 0, fd = -1; for (let i = 0; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > fd) { fd = d; far = i; } }
    const run = eps => { const a = dp(p.slice(0, far + 1), eps), b = dp(p.slice(far).concat([p[0]]), eps); return a.concat(b.slice(1)); };
    let lo = 0.05, hi = 50, best = run(hi);
    for (let i = 0; i < 25; i++) { const mid = (lo + hi) / 2, r = run(mid); if (r.length > target + 1) lo = mid; else { hi = mid; best = r; } }
    return best;
  }
  // Komplett: Maske -> Punkte (y nach oben), null wenn nichts gefunden
  function fromMask(mask, w, h, detail) {
    const L = largest(mask, w, h); if (L.count < 30) return null;
    let c = trace(L.mask, w, h); if (c.length < 8) return null;
    c = smooth(c, 2);
    const pts = simplifyClosed(c, detail || 60);
    return { pts: pts.map(([x, y]) => [x, h - y]), area: L.count };
  }
  // RGBA-Pixel -> Maske. mode: 'auto' | 'alpha' | 'dark' ; thr 0..255
  function maskFromRGBA(data, w, h, thr, invert, mode) {
    let hasAlpha = false; for (let i = 3; i < data.length; i += 4) if (data[i] < 200) { hasAlpha = true; break; }
    const useAlpha = mode === 'alpha' || (mode !== 'dark' && hasAlpha);
    const m = new Uint8Array(w * h);
    for (let i = 0, p = 0; p < w * h; p++, i += 4) {
      const a = data[i + 3]; let on;
      if (useAlpha) on = a > 128; else { const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; on = a > 128 && lum < thr; }
      m[p] = (on ? 1 : 0) ^ (invert ? 1 : 0);
    }
    // Rand frei halten (sonst schließt der Bildrand mit ein)
    for (let x = 0; x < w; x++) { m[x] = 0; m[(h - 1) * w + x] = 0; } for (let y = 0; y < h; y++) { m[y * w] = 0; m[y * w + w - 1] = 0; }
    return { mask: m, usedAlpha: useAlpha };
  }
  return { largest, trace, smooth, simplifyClosed, fromMask, maskFromRGBA };
})();
// ===== OUTLINE END =====
if (typeof module !== 'undefined') module.exports = Outline;
