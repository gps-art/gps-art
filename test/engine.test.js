// Tests der Routensuche auf echten Wegen rund um Heidelberg. Aufruf:  node --test test/engine.test.jsengine.test.js
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
global.Core = require('../src/core.js'); global.Net = require('../src/net.js');
const Engine = require('../src/engine.js'), DIR = path.join(__dirname, 'kacheln');
const HANDSCHUHSHEIM = [49.4280, 8.6880], ALTSTADT = [49.4105, 8.7030], KOENIGSTUHL = [49.3985, 8.7260];

// Kartendienst nachgestellt: zählt gleichzeitige Abrufe, kann einzelne Kacheln ausfallen lassen
const net = { now: 0, max: 0, calls: 0, down: new Set() };
global.fetch = async (url, o = {}) => {
  net.calls++; net.max = Math.max(net.max, ++net.now);
  try {
    await new Promise((yes, no) => { const h = setTimeout(yes, 5); o.signal && o.signal.addEventListener('abort', () => { clearTimeout(h); no(new Error('abgebrochen')); }); });
    if (url.endsWith('/planet')) return { ok: true, status: 200, json: async () => ({ tiles: ['{z}/{x}/{y}.pbf'] }) };
    if (net.down.has(url)) return { ok: false, status: 500 };
    const f = path.join(DIR, url); if (!fs.existsSync(f)) return { ok: true, status: 204 };
    const b = fs.readFileSync(f); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
  } finally { net.now--; }
};
const route = (o, alive) => Engine.route({ shape: Core.SHAPES.herz, start: HANDSCHUHSHEIM, sport: 'gravel', km: 20, mode: 'A', reach: 3, rotFix: null, want: 2, budget: 2500, ...o }, () => {}, alive || (() => true));
const meters = (a, b) => Core.plenLL([a, b]), ends = r => [r.route[0], r.route[r.route.length - 1]];
const tile = (p, dy) => { const n = 2 ** 14; return `14/${Math.floor((p[1] + 180) / 360 * n)}/${Math.floor(Net.latY(p[0]) / Net.WORLD * n) + dy}.pbf`; };

test('nach einem Netzausfall wird das lückenhafte Wegenetz nicht weiterverwendet', async () => {
  net.down.add(tile(KOENIGSTUHL, 1)); await route({ start: KOENIGSTUHL, km: 12 }).catch(() => {});
  net.down.clear(); const n = net.calls; await route({ start: KOENIGSTUHL, km: 12 }); ok.equal(net.calls - n, 1);
});
for (const [name, km] of [['herz', 30], ['stern', 30], ['katze', 30], ['dino', 30], ['herz', 5], ['dino', 3]])
  test(`${name}, ${km} km: erkennbar, geschlossen, nicht zu lang`, async () => {
    for (const r of await route({ shape: Core.SHAPES[name], km })) { ok.ok(r.km <= km + 0.05, `${r.km} km`); ok.ok(meters(...ends(r)) < 1); }
    const [best] = await route({ shape: Core.SHAPES[name], km }); ok.ok(best.fid >= 65, `Formtreue ${best.fid}`);
  });
for (const [sport, { km }] of Object.entries(Core.SPORTS))
  test(`Richtwert ${sport}, ${km} km: brauchbare Route`, async () => { const [r] = await route({ sport, km, shape: Core.SHAPES.stern }); ok.ok(r.fid >= 65 && r.km >= km * 0.6 && r.km <= km + 0.05, `${r.fid} %, ${r.km.toFixed(1)} km`); });
test('Herz und Katze bleiben halbwegs aufrecht', async () => {
  for (const k of ['herz', 'katze']) for (const r of await route({ shape: Core.SHAPES[k], start: ALTSTADT })) ok.ok(Math.abs(r.rot) <= 45.01, `${k} ${r.rot}°`);
});
test('Einstieg liegt im Umkreis, auch bei offenem Text', async () => {
  for (const shape of [Core.SHAPES.stern, Core.textShape('HI', false)]) for (const reach of [0.5, 2]) for (const r of await route({ shape, mode: 'B', reach })) ok.ok(r.entryKm <= reach * 1.06, `${r.entryKm} km bei Umkreis ${reach}`);
});
test('Rennrad fährt nur auf befestigten Wegen', async () => { const [r] = await route({ sport: 'rennrad', shape: Core.SHAPES.stern }); ok.ok(r.kinds[1] + r.kinds[2] < 0.01); });
test('nie mehr als 4 Abrufe gleichzeitig, auch nach Abbruch und Neustart', async () => {
  net.max = 0; for (let i = 0; i < 4; i++) { let on = true; const p = route({ start: [49.44, 8.66 + i / 100], km: 30 }, () => on).catch(() => {}); await new Promise(r => setTimeout(r, 25)); on = false; Engine.abort(); if (i === 3) await p; }
  await route({ start: [49.445, 8.70], km: 30 }); ok.ok(net.max <= 4, `${net.max}`);
});
test('Routing-Server: höchstens eine Anfrage pro Sekunde, auch über mehrere Clients', async () => {
  const times = [], f = async () => { times.push(Date.now()); return { ok: true, status: 200, json: async () => ({ height: [1, 9] }) }; };
  await Promise.all([1, 2, 3].map(() => Core.client('https://test', 1000, f).heights([[49, 8], [49.01, 8]]))); ok.ok(Math.min(times[1] - times[0], times[2] - times[1]) >= 990);
});
test('fehlende Höhendaten sind nicht 0 m', () => { ok.equal(Core.gain([null, null]), null); ok.equal(Core.gain([100, 110, 105, 120]), 25); });
test('Text: Umlaute, Akzente und Herz-Emoji werden verstanden', () => { for (const s of ['ÄÖÜß', 'Hé', '❤️']) ok.ok(Core.textShape(s, true).pts.length > 4, s); ok.equal(Core.textShape(' ', true), null); });
test('alle vier Sprachen haben dieselben Texte', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/i18n.js'), 'utf8').replace(/^if \(typeof module.*$/m, ''), I = new Function('localStorage', 'navigator', src + ';return I18N')({ getItem: () => null }, { language: 'de' });
  for (const l of Object.keys(I)) ok.deepEqual(Object.keys(I[l]).sort(), Object.keys(I.de).sort(), l);
});
