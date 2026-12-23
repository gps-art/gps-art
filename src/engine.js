// ===== ENGINE START =====
// Ablauf im Hintergrund (Web Worker, notfalls im Hauptfaden): Kacheln laden -> Netz bauen -> Routen suchen
const Engine = (() => {
  const D2R = Math.PI / 180, SRC = 'https://tiles.openfreemap.org/planet';
  const PAR = 4, CAP = { A: 150, B: 230 }, CAP2 = 260;        // Regeln von OpenFreeMap: höchstens 4 Abrufe gleichzeitig, 3.000 Kacheln / 50 MB je Ladevorgang
  const cache = new Map(), nets = new Map(); let tpl = null;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // Alle Abrufe laufen durch eine gemeinsame Schranke (auch über Abbruch und Neustart hinweg nie mehr als PAR gleichzeitig) und lassen sich abbrechen
  let busy = 0; const queue = [], open = new Set();
  async function get(url, ms, read) {
    while (busy >= PAR) await new Promise(r => queue.push(r)); busy++;
    const c = new AbortController(), h = setTimeout(() => c.abort(), ms || 15000); open.add(c);
    try { const r = await fetch(url, { signal: c.signal }); return { status: r.status, ok: r.ok, data: r.ok && r.status !== 204 ? await r[read || 'arrayBuffer']() : null }; }
    finally { clearTimeout(h); open.delete(c); busy--; const n = queue.shift(); if (n) n(); }
  }
  const abort = () => { for (const c of open) c.abort(); };
  async function template() {
    if (tpl) return tpl; let err;
    for (let i = 0; i < 2; i++) { try { const r = await get(SRC, 10000, 'json'); if (!r.ok) throw new Error('HTTP ' + r.status); const j = r.data || {}; if (!j.tiles || !j.tiles[0]) throw new Error('TileJSON'); return tpl = j.tiles[0]; } catch (e) { err = e; await wait(700); } }
    throw err;
  }
  async function unzip(buf) { const b = new Uint8Array(buf); if (b[0] !== 0x1f || b[1] !== 0x8b) return b; const s = new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))); return new Uint8Array(await s.arrayBuffer()); }
  const tileW = (z, lat) => 40075016.686 * Math.cos(lat * D2R) / 2 ** z;
  // Kacheln, die ein Kreis (Meter) bzw. ein Korridor um Linien berührt; nächstgelegene zuerst
  function tilesDisc(z, c, rad, cap) {
    const n = 2 ** z, fx = (c[1] + 180) / 360 * n, fy = Net.latY(c[0]) / Net.WORLD * n, w = tileW(z, c[0]), k = Math.ceil(rad / w) + 1, out = [];
    for (let x = Math.floor(fx) - k; x <= Math.floor(fx) + k; x++) for (let y = Math.floor(fy) - k; y <= Math.floor(fy) + k; y++) { const dx = Math.max(x - fx, 0, fx - x - 1), dy = Math.max(y - fy, 0, fy - y - 1), d = Math.hypot(dx, dy) * w; if (d <= rad && y >= 0 && y < n) out.push([d, (x + n) % n, y]); }
    out.sort((a, b) => a[0] - b[0]); return { list: out.slice(0, cap).map(t => [z, t[1], t[2]]), total: out.length };
  }
  function tilesAlong(z, lines, margin, cap) {
    const n = 2 ** z, seen = new Set(), out = [];
    for (const { ll } of lines) { const add = [], w = tileW(z, ll[0][0]), m = margin / w;
      for (let i = 1; i < ll.length; i++) { const L = Core.plenLL([ll[i - 1], ll[i]]), s = Math.max(1, Math.ceil(L / 400)); for (let j = 0; j <= s; j++) { const la = ll[i - 1][0] + (ll[i][0] - ll[i - 1][0]) * j / s, lo = ll[i - 1][1] + (ll[i][1] - ll[i - 1][1]) * j / s, fx = (lo + 180) / 360 * n, fy = Net.latY(la) / Net.WORLD * n;
          for (let x = Math.floor(fx - m); x <= Math.floor(fx + m); x++) for (let y = Math.floor(fy - m); y <= Math.floor(fy + m); y++) { const k = x + '/' + y; if (!seen.has(k)) { seen.add(k); add.push([z, x, y]); } } } }
      if (out.length && out.length + add.length > cap) break; out.push(...add); }
    return out;
  }
  async function load(tiles, on, alive) {
    const url = await template(), need = tiles.filter(t => !cache.has(t.join('/'))); let done = 0, bad = 0, q = 0; on && on(0, need.length);
    const one = async () => { while (q < need.length) { if (!alive()) throw new Error('stop'); const t = need[q++], k = t.join('/'); let ok = false;
        for (let i = 0; i < 3 && !ok; i++) { if (!alive()) throw new Error('stop'); try { const r = await get(url.replace('{z}', t[0]).replace('{x}', t[1]).replace('{y}', t[2])); if (r.status === 204 || r.status === 404) { cache.set(k, []); ok = true; break; } if (!r.ok) throw new Error('HTTP ' + r.status); const b = await unzip(r.data); cache.set(k, b.length ? Net.decodeTile(b, t[0], t[1], t[2]) : []); ok = true; } catch (e) { if (i < 2) await wait(500 * (i + 1)); } }
        if (!ok) { bad++; if (bad > 4 && bad > need.length * 0.08) throw new Error('Kartendaten nicht erreichbar'); } done++; on && on(done, need.length); } };
    await Promise.all(Array.from({ length: Math.min(PAR, need.length) }, one));
    const f = [], own = new Set(); for (const t of tiles) { const k = t.join('/'); own.add(k); for (const x of cache.get(k) || []) f.push(x); }
    for (const k of [...cache.keys()]) { if (cache.size <= 900) break; if (!own.has(k)) cache.delete(k); }      // erst zusammenstellen, dann aufräumen
    f.bad = bad; return f;
  }
  const stepFor = km => Math.max(24, Math.min(70, km * 2));
  function makeNet(feats, sport, km, c, key) { const old = nets.get(key); if (old) { Net.localize(old, c); return old; } const n = Net.build(feats, sport, stepFor(km)); if (!n || n.km < 15) throw new Error('Wegenetz zu dünn'); Net.localize(n, c); if (!feats.bad) nets.set(key, n); while (nets.size > 3) nets.delete(nets.keys().next().value); return n; }
  // größte Ausdehnung der Figur in Metern, wenn die Route km lang werden darf
  function extent(shape, km) { const m = Net.pose(shape, km * 0.97 / 1.12, 0); let a = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of m) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; return Math.hypot(a[2] - a[0], a[3] - a[1]); }
  async function run(gen, alive) { let t = Date.now(); for (;;) { const x = gen.next(); if (x.done) return x.value; if (Date.now() - t > 40) { await new Promise(r => setTimeout(r, 0)); t = Date.now(); if (!alive()) throw new Error('stop'); } } }
  // Netz für ein Gebiet: kleine Figuren direkt fein, große zuerst grob
  async function area(o, on, alive) {
    const zf = o.sport === 'rennrad' ? 13 : 14, ext = Math.max(...o.shapes.map(s => extent(s, o.km))), rad = (o.mode === 'B' ? o.reach * 1000 + ext : ext) * 0.96, cap = CAP[o.mode] || CAP.A, d = tilesDisc(zf, o.start, rad, cap), big = d.total > cap * 1.45;
    if (!big) { const f = await load(d.list, on, alive); return { big, net: makeNet(f, o.sport, o.km, o.start, ['f', o.sport, stepFor(o.km), o.start, d.list.length].join()) }; }
    let z = zf - 1; while (z > 11 && tilesDisc(z, o.start, rad, 1e9).total > CAP.A * 0.85) z--; const g = tilesDisc(z, o.start, rad, CAP.A), f = await load(g.list, on, alive);
    return { big, zf, net: makeNet(f, o.sport, o.km, o.start, ['g', z, o.sport, stepFor(o.km), o.start, g.list.length].join()) };
  }
  // o: { shape, start, sport, km, mode, reach, rotFix, want, budget, flex }
  async function route(o, post, alive) {
    const P = Core.proj(o.start), out = r => { const shapeLL = r.shapeM.map(P.ll), e = r.route[0]; return { engine: 'netz', route: r.route, shapeLL, km: r.km, hm: null, fid: r.fid, avgM: r.avgM, p90M: r.p90M, rot: r.v.rot, kinds: r.kinds, stem: r.stem || 0, flex: r.flex, shapeKm: r.shapeKm, routeShapeKm: r.km, entry: o.mode === 'B' ? e : null, entryKm: o.mode === 'B' ? Core.plenLL([o.start, e]) / 1000 : null, v: { rot: r.v.rot } }; };
    const tl = (d, n) => post({ s: 'tiles', d, n }); let a = await area({ ...o, shapes: [o.shape] }, tl, alive);
    const ghost = r => r && r.pts.filter((_, i) => i % 3 === 0).map(P.ll), base = { shape: o.shape, km: o.km, mode: o.mode, reach: o.reach, rotFix: o.rotFix, tune: o.flex === false ? { flex: 0.001 } : {} };
    const st = (s, i, n, f, r) => post({ s, i, n, f, ll: s === 'search' ? ghost(r) : null });
    let list; const off = o.mode === 'B' ? 0 : Math.round(Net.nearestPoint(a.net, 0, 0)[1]);
    if (!a.big) list = (await run(Net.planG(a.net, { ...base, want: o.want, budget: o.budget, onStep: st }), alive)).list;
    else {
      const c = (await run(Net.planG(a.net, { ...base, loose: true, want: 3, budget: o.budget * 0.5, onStep: st }), alive)).list; if (!c.length) throw new Error('Keine Route');
      const lines = c.map(r => ({ ll: r.shapeM.map(P.ll) })), mar = Math.max(900, 0.05 * c[0].diag); let zf = a.zf; while (zf > 11 && tilesAlong(zf, lines.slice(0, 1), mar, 1e9).length > CAP2) zf--;     // sehr lange Runden: gröbere Kacheln statt Hunderter feiner
      const tiles = tilesAlong(zf, lines, mar, CAP2), f = await load(tiles, tl, alive), net = Net.localize(Net.build(f, o.sport, stepFor(o.km)), o.start);
      // nur Lagen, deren Umgebung vollständig geladen ist
      const have = new Set(tiles.map(t => t[1] + '/' + t[2])), n = 2 ** zf, inside = r => r.shapeM.map(P.ll).every(q => have.has(Math.floor((q[1] + 180) / 360 * n) + '/' + Math.floor(Net.latY(q[0]) / Net.WORLD * n)));
      list = (await run(Net.planG(net, { ...base, init: c.filter(inside).map(r => r.v), want: Math.min(o.want, 2), budget: o.budget * 0.6, onStep: (s, i, n, f, r) => post({ s: 'polish', i, n, f }) }), alive)).list; if (!list.length) list = c;
    }
    // Ergebnisse, die ihr Versprechen nicht halten, gar nicht erst anbieten: viel zu kurz, nicht erkennbar, Einstieg außerhalb des Umkreises
    list = list.filter(r => r.km >= 0.35 * o.km && r.fid >= 40 && (o.mode !== 'B' || Core.plenLL([o.start, r.route[0]]) <= o.reach * 1000 * 1.05));
    if (!list.length) throw new Error('Keine Route'); return list.map(r => ({ ...out(r), off }));
  }
  // Figur-Check: jede Vorlage kurz auf dem geladenen Netz ausprobieren
  async function check(o, post, alive) {
    const a = await area(o, (d, n) => post({ s: 'tiles', d, n }), alive), scores = {}; let i = 0;
    for (const k of o.keys) { post({ s: 'check', k, i: ++i, n: o.keys.length }); const r = (await run(Net.planG(a.net, { shape: o.shapes[i - 1], km: o.km, mode: o.mode, reach: o.reach, rotFix: o.rotFix, tune: o.flex === false ? { flex: 0.001 } : {}, want: 1, K: 12, budget: o.budget }), alive)).list[0]; if (r) scores[k] = r.fid; }
    return scores;
  }
  return { route, check, abort, tilesDisc, tilesAlong, extent, SRC };
})();
// ===== ENGINE END =====
if (typeof module !== 'undefined') module.exports = Engine;
