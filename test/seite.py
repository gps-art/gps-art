"""Tests der fertigen Seite (index.html) im Browser, mit nachgestellten Karten- und Routing-Diensten.
Voraussetzung:  pip install playwright && playwright install chromium
Aufruf:         python3 test/seite.py          (LEAFLET=<Ordner> für eine lokale Leaflet-Kopie, CHROME=<Pfad> für einen eigenen Browser)"""
import asyncio, json, os, pathlib, time
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).parent.parent
URL = 'https://gps-art.github.io/gps-art/'
CORS = {'access-control-allow-origin': '*'}
DONE = "!document.getElementById('go').classList.contains('run')"
results = []


def check(name, good, info=''):
    results.append(bool(good))
    print('ok  ' if good else 'FEHLER', name, info)


def polyline(points):
    out, la0, lo0 = '', 0, 0
    def enc(v):
        v = ~(v << 1) if v < 0 else v << 1
        s = ''
        while v >= 32:
            s += chr((32 | (v & 31)) + 63); v >>= 5
        return s + chr(v + 63)
    for la, lo in points:
        a, b = round(la * 1e6), round(lo * 1e6)
        out += enc(a - la0) + enc(b - lo0); la0, lo0 = a, b
    return out


class Dienste:
    """Nachgestellte Server. karten: 'ok' oder 'aus'; haengt: Teil einer Adresse, die nie antwortet"""
    def __init__(self, karten='ok', haengt=None):
        self.karten, self.haengt = karten, haengt

    async def handle(self, route):
        u, req = route.request.url, route.request
        if self.haengt and self.haengt in u:
            return await asyncio.sleep(90)
        if u == URL:
            return await route.fulfill(path=ROOT / 'index.html', content_type='text/html')
        if 'leaflet' in u and os.environ.get('LEAFLET'):
            js = u.endswith('.js')
            return await route.fulfill(path=os.path.join(os.environ['LEAFLET'], 'leaflet.js' if js else 'leaflet.css'), content_type='application/javascript' if js else 'text/css')
        if 'openfreemap' in u:
            if self.karten == 'aus':
                return await route.abort()
            if u.endswith('/planet'):
                return await route.fulfill(json={'tiles': ['https://tiles.openfreemap.org/test/{z}/{x}/{y}.pbf']}, headers=CORS)
            f = ROOT / 'test/kacheln' / u.split('/test/')[1]
            return await route.fulfill(path=f, headers=CORS) if f.exists() else await route.fulfill(status=204, headers=CORS)
        if u.endswith('/height'):
            return await route.fulfill(json={'height': [300 + (i % 20) for i in range(200)]}, headers=CORS)
        if u.endswith('/route'):
            p = [(l['lat'], l['lon']) for l in json.loads(req.post_data)['locations']]
            legs = [{'shape': polyline([(a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8) for k in range(9)])} for a, b in zip(p, p[1:])]
            return await route.fulfill(json={'trip': {'legs': legs}}, headers=CORS)
        if 'leaflet' in u:
            return await route.continue_()
        return await route.fulfill(status=404, body='', headers=CORS)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('CHROME'))

        async def seite(dienste=None, breite=1300, hoehe=900, **einstellungen):
            cx = await browser.new_context(viewport={'width': breite, 'height': hoehe}, locale='de-DE')
            await cx.route('**/*', (dienste or Dienste()).handle)
            s = {'start': [49.4280, 8.6880], 'startName': 'Heidelberg', 'lang': 'de', 'v': 10, 'km': 15, **einstellungen}
            await cx.add_init_script(f"if(!localStorage.getItem('gpsart.v1'))localStorage.setItem('gpsart.v1',{json.dumps(json.dumps(s))})")
            pg = await cx.new_page(); pg.fehler = []
            pg.on('pageerror', lambda e: pg.fehler.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(400)
            return pg

        async def zeichnen(pg):
            await pg.click('#go'); await pg.wait_for_function(DONE, timeout=120000); await pg.wait_for_timeout(300)
            return (await pg.inner_text('#res')).replace('\n', ' | ')

        pg = await seite(); text = await zeichnen(pg)
        check('Route wird gezeichnet', 'Route 1' in text and not pg.fehler, text[:60])
        async with pg.expect_download() as d:
            await pg.click('[data-gpx]')
        datei = await d.value
        check('GPX-Datei', (pathlib.Path(await datei.path()).read_text()).count('<trkpt') > 50, datei.suggested_filename)
        await pg.close()

        for sprache in ('de', 'en', 'fr', 'it'):
            for breite in (360, 1300):
                pg = await seite(breite=breite, hoehe=760, lang=sprache, km=6); await zeichnen(pg)
                await pg.evaluate("document.getElementById('more').open=true")
                breit = await pg.evaluate("[...document.querySelectorAll('#panel *')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX==='visible'&&getComputedStyle(e).display!=='inline').map(e=>e.id||e.className||e.tagName)")
                roh = await pg.evaluate("document.body.innerText.match(/\\b(p|f|sum|chk)_\\w+/g)||[]")
                check(f'Sprache {sprache}, {breite} px breit', not breit and not roh and not pg.fehler, f'{breit}{roh}{pg.fehler}')
                await pg.close()

        pg = await seite(Dienste(haengt='/height')); await pg.click('#go')
        await pg.wait_for_function("document.getElementById('prog').textContent.includes('Höhenmeter')", timeout=60000)
        await pg.click('#go'); t = time.time(); await pg.wait_for_function(DONE, timeout=30000)
        check('Abbrechen klappt, wenn ein Server hängt', time.time() - t < 3 and await pg.locator('.card').count() > 0)
        await pg.close()

        pg = await seite(Dienste(karten='aus')); text = await zeichnen(pg)
        check('Reserve über Routing-Server', 'Route 1' in text and 'Routing-Server' in await pg.inner_text('#prog'), text[:50])
        await pg.close()

        pg = await seite(); await pg.click('#go'); await pg.wait_for_timeout(1500); await pg.click('.chip[data-k=stern]')
        await pg.wait_for_function(DONE, timeout=60000)
        check('Hinweis, wenn Einstellungen während der Rechnung geändert wurden', 'geändert' in await pg.inner_text('#prog'))
        await pg.close()

        for km, soll in (('20000', '300'), ('', '3')):
            pg = await seite(); await pg.fill('#kmN', km); await pg.press('#kmN', 'Tab')
            check(f'Länge „{km}“ wird begrenzt', await pg.input_value('#kmN') == soll); await pg.close()

        for kaputt in ({'start': None}, {'start': 'x', 'km': 'abc', 'mode': 'C'}, {'custom': {'pts': []}, 'shape': 'eigene'}):
            pg = await seite(**kaputt); check(f'startet trotz kaputter Einstellungen {list(kaputt)}', not pg.fehler and await pg.locator('.chip').count() == 6, pg.fehler); await pg.close()

        pg = await seite(km=30); laengen = []
        for sport in ('mtb', 'rennrad', 'laufen', 'wandern', 'gravel'):
            await pg.click(f'#sports [data-k={sport}]'); laengen.append(await pg.input_value('#kmN'))
        check('Richtwert je Sportart', laengen == ['30', '50', '10', '15', '30'], laengen)
        await pg.click('#sports [data-k=laufen]'); await pg.fill('#kmN', '7'); await pg.press('#kmN', 'Tab'); await pg.click('#sports [data-k=rennrad]')
        rad = await pg.input_value('#kmN'); await pg.reload(); await pg.wait_for_timeout(400); await pg.click('#sports [data-k=laufen]')
        check('Eigene Länge wird je Sportart gemerkt', [rad, await pg.input_value('#kmN')] == ['50', '7'] and not pg.fehler, pg.fehler); await pg.close()

        pg = await seite(); await pg.click('#fitBtn')
        await pg.wait_for_function("!document.getElementById('fitBtn').classList.contains('run')", timeout=60000)
        check('Figur-Check', 'Am besten' in await pg.inner_text('#fitNote') and await pg.locator('.fitb').count() == 4); await pg.close()
        await browser.close()
    print(f'{sum(results)} von {len(results)} in Ordnung')
    raise SystemExit(0 if all(results) else 1)


asyncio.run(main())
