// Animierte Lade-Figuren: Rad mit Fahrer (Pedale drehen), Läufer, Wanderer mit Rucksack.
// Jede Figur: svg (viewBox 0 0 48 40, schaut nach rechts) + pose(root, t) – t in Sekunden.
const FIG = (() => {
  const D = Math.PI / 180, f1 = n => n.toFixed(1);
  const pt = (p) => f1(p[0]) + ' ' + f1(p[1]);
  const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  const bump = (x, c, w) => { const d = wrap(x - c); return Math.abs(d) >= w ? 0 : Math.cos(d / w * Math.PI / 2); };
  // Gelenk aus Winkel (0 = senkrecht nach unten, positiv = nach vorn)
  const seg = (p, len, a) => [p[0] + len * Math.sin(a), p[1] + len * Math.cos(a)];
  // Knie per Zwei-Gelenk-Kinematik, Knie zeigt nach vorn
  const knee = (H, F, L1, L2) => {
    let dx = F[0] - H[0], dy = F[1] - H[1], d = Math.hypot(dx, dy);
    const dm = Math.min(L1 + L2 - 0.01, Math.max(Math.abs(L1 - L2) + 0.01, d));
    const a = (L1 * L1 - L2 * L2 + dm * dm) / (2 * dm), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    dx /= d; dy /= d;
    return [H[0] + a * dx + h * dy, H[1] + a * dy - h * dx];
  };
  const q = (root, s) => root.querySelector(s);
  const ink = 'class="i"', acc = 'class="a"';

  // ---------- Rad mit Fahrer ----------
  const BB = [22, 28], CR = 4.6, HIP = [18.6, 14.3];
  const spokes = (cx, cy) => `<path d="M${cx} ${cy - 8}V${cy + 8}M${cx - 6.9} ${cy - 4}L${cx + 6.9} ${cy + 4}M${cx - 6.9} ${cy + 4}L${cx + 6.9} ${cy - 4}" class="sp"/>`;
  const bikeSvg = (bar) => `
    <path class="gnd" d="M5 38.4H43"/>
    <g opacity=".38"><path class="legF i" /><path class="crF i"/></g>
    <g class="wR">${spokes(11, 29)}</g><circle cx="11" cy="29" r="8.4" ${ink}/>
    <g class="wF">${spokes(37, 29)}</g><circle cx="37" cy="29" r="8.4" ${ink}/>
    <path d="M11 29L22 28L19 16.5ZM19 16.5H32.4M22 28L33.2 19.6M32.2 14.6L33.2 19.6L37 29" ${acc}/>
    ${bar}
    <path d="M15.6 15.2H21.2M18.9 16.5L18.6 15.2" ${ink}/>
    <circle cx="22" cy="28" r="2.4" class="i ring"/>
    <path class="crN i"/>
    <path class="legN i"/>
    <path d="M18.6 14.3L27.4 8.4" ${ink}/>
    <path class="arm i"/>
    <circle cx="30.6" cy="5.2" r="2.9" class="head"/>
    <path d="M27.6 4.6a3.1 3.1 0 0 1 6.1-.6Z" class="helm"/>`;
  const BARS = {
    drop: '<path d="M32.2 14.6L34.6 13.6q2.4-.3 2.2 2.1q-.2 1.7-1.8 1.7" class="i"/>',
    flat: '<path d="M32.2 14.6L35.6 13" class="i"/><path d="M34.6 13.4l2.2-.5" class="i"/>',
  };
  const bikePose = (root, t, rps) => {
    const th = t * rps * 2 * Math.PI;            // Kurbelwinkel (im Uhrzeigersinn = vorwärts)
    const P = a => [BB[0] + CR * Math.cos(a), BB[1] + CR * Math.sin(a)];
    const pN = P(th), pF = P(th + Math.PI);
    const pedal = p => `M${f1(p[0] - 1.7)} ${f1(p[1])}H${f1(p[0] + 1.7)}`;
    q(root, '.crN').setAttribute('d', `M${pt(BB)}L${pt(pN)}${pedal(pN)}`);
    q(root, '.crF').setAttribute('d', `M${pt(BB)}L${pt(pF)}${pedal(pF)}`);
    const leg = p => { const F = [p[0], p[1] - 1.1], K = knee(HIP, F, 9.4, 9.6); return `M${pt(HIP)}L${pt(K)}L${pt(F)}l2 .2`; };
    q(root, '.legN').setAttribute('d', leg(pN));
    q(root, '.legF').setAttribute('d', leg(pF));
    const w = th * 1.4 / D;                      // Laufräder drehen mit
    q(root, '.wR').setAttribute('transform', `rotate(${f1(w)} 11 29)`);
    q(root, '.wF').setAttribute('transform', `rotate(${f1(w)} 37 29)`);
    q(root, '.arm').setAttribute('d', `M27.4 8.4L31.2 ${f1(11.2 + 0.25 * Math.sin(th * 2))}L34.6 13.4`);
  };

  // ---------- Läufer / Wanderer ----------
  const personSvg = (pack) => `
    <path class="gnd" d="M5 38.4H43"/>
    <g opacity=".38"><path class="armF i"/><path class="legF i"/></g>
    ${pack ? '<g class="pack"><rect x="-6.4" y="-1" width="5.6" height="9.4" rx="2" class="a fillA"/><path d="M-5.6 2.6H-1.6" class="i thin"/></g>' : ''}
    <path class="legN i"/>
    <path class="body i"/>
    <circle class="head"/>
    ${pack ? '<path class="hat"/>' : ''}
    <path class="armN i"/>`;
  const personPose = (root, t, o) => {
    const ph = t * o.cad * 2 * Math.PI;
    const bob = o.run ? 0.9 * Math.cos(2 * ph) : -0.7 * Math.cos(2 * ph);
    const H = [o.hx, o.hy + bob];
    const S = seg(H, o.torso, Math.PI - o.lean);                 // Schulter (nach oben, leicht vorgeneigt)
    const legPath = p => {
      const th = o.swing * D * Math.sin(p);
      const k = (o.kStance + o.kSwing * bump(p, o.kc, o.kw) + o.kMid * Math.max(0, -Math.cos(p))) * D;
      const K = seg(H, o.thigh, th), A = seg(K, o.shin, th - k);
      const sa = th - k, toe = [A[0] + o.foot * Math.cos(sa), A[1] - o.foot * Math.sin(sa)];
      return `M${pt(H)}L${pt(K)}L${pt(A)}L${pt(toe)}`;
    };
    q(root, '.legN').setAttribute('d', legPath(ph));
    q(root, '.legF').setAttribute('d', legPath(ph + Math.PI));
    const armPath = p => {
      const u = -o.armSwing * D * Math.sin(p), E = seg(S, o.upper, u), Hd = seg(E, o.fore, u + o.elbow * D);
      return `M${pt(S)}L${pt(E)}L${pt(Hd)}`;
    };
    q(root, '.armN').setAttribute('d', armPath(ph + Math.PI));
    q(root, '.armF').setAttribute('d', armPath(ph));
    q(root, '.body').setAttribute('d', `M${pt(H)}L${pt(S)}`);
    const N = seg(S, o.neck, Math.PI - o.lean * 1.3), c = q(root, '.head');
    c.setAttribute('cx', f1(N[0])); c.setAttribute('cy', f1(N[1])); c.setAttribute('r', o.headR);
    const pk = q(root, '.pack');
    if (pk) pk.setAttribute('transform', `translate(${pt(S)}) rotate(${f1(o.lean / D)})`);
    const hat = q(root, '.hat');
    if (hat) hat.setAttribute('d', `M${f1(N[0] - 4.4)} ${f1(N[1] - 1.1)}H${f1(N[0] + 4.6)}M${f1(N[0] - 2.6)} ${f1(N[1] - 1.1)}q.4-3.4 2.6-3.4t2.6 3.4`);
  };
  const RUN = { run: true, cad: 1.15, hx: 22.5, hy: 21.6, torso: 9.6, lean: 12 * D, neck: 4.6, headR: 3.1, thigh: 8.2, shin: 8.3, foot: 2.6,
    swing: 34, kStance: 14, kSwing: 64, kc: -0.35, kw: 1.25, kMid: 16, armSwing: 34, upper: 5.6, fore: 5, elbow: 95 };
  const HIKE = { run: false, cad: 0.75, hx: 23.5, hy: 21, torso: 9.8, lean: 7 * D, neck: 4.5, headR: 3, thigh: 8.3, shin: 8.4, foot: 2.6,
    swing: 23, kStance: 4, kSwing: 48, kc: -0.85, kw: 0.95, kMid: 8, armSwing: 22, upper: 5.6, fore: 5, elbow: 18 };

  const DEF = {
    gravel:  { svg: bikeSvg(BARS.drop), pose: (r, t) => bikePose(r, t, 0.85), px: 52 },
    mtb:     { svg: bikeSvg(BARS.flat), pose: (r, t) => bikePose(r, t, 0.8),  px: 46 },
    rennrad: { svg: bikeSvg(BARS.drop), pose: (r, t) => bikePose(r, t, 0.95), px: 62 },
    laufen:  { svg: personSvg(false),   pose: (r, t) => personPose(r, t, RUN),  px: 36 },
    wandern: { svg: personSvg(true),    pose: (r, t) => personPose(r, t, HIKE), px: 24 },
  };
  const get = k => DEF[k] || DEF.gravel;
  return { get, html: k => `<svg viewBox="0 0 48 40" aria-hidden="true">${get(k).svg}</svg>` };
})();
if (typeof module !== 'undefined') module.exports = FIG;
