"""Baut aus den Quelldateien in src/ die fertige Seite.
Aufruf im Hauptordner:  python3 src/build.py 2026-12-23e
Ergebnis: index.html (aktuelle Version) und v/<Version>/index.html (feste Version)"""
import pathlib, re, sys

src = pathlib.Path(__file__).parent
root = src.parent
version = sys.argv[1]
files = dict(CORE='core.js', NET='net.js', ENGINE='engine.js', OUTLINE='outline.js', I18N='i18n.js', FIGS='figs.js', STYLE='style.css')


def read(name):
    # Die letzte Zeile „if (typeof module …“ wird nur für die Tests in Node gebraucht
    return re.sub(r"(?m)^if \(typeof module !== 'undefined'\).*$\n?", '', (src / name).read_text(encoding='utf-8'))


page = read('template.html')
for key, name in files.items():
    mark = f'/*{key}*/'
    assert page.count(mark) == 1, f'Platzhalter {mark} fehlt oder ist doppelt'
    page = page.replace(mark, read(name))
page = page.replace('/*ICON*/', 'https://gps-art.github.io/gps-art/icon.png').replace('/*VERSION*/', version)

for target in (root / 'index.html', root / 'v' / version / 'index.html'):
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(page, encoding='utf-8')
print(f'Version {version}: {len(page) // 1024} KB')
