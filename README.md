# GPS-Art Planer

Web-App, die Figuren, Emojis und Text als fahrbare Rad-, Lauf- oder Wanderstrecke auf echte Wege legt. Die Route lässt sich als GPX für Strava, Komoot oder Garmin herunterladen.

**App öffnen:** https://gps-art.github.io/gps-art/ · **Frühere Versionen:** [v/README.md](v/README.md)

## So funktioniert die Suche

1. Die App lädt das Wegenetz rund um den Startpunkt (Vektorkacheln von OpenFreeMap) und baut daraus im Browser ein Netz der Wege, die für die Sportart erlaubt sind.
2. Sie prüft Tausende Lagen, Drehungen und Proportionen der Figur und wählt die besten aus.
3. Die Figur wird direkt auf dem Netz nachgefahren. Kerben, Spitzen und Ecken zählen dabei mehrfach, Umwege und Wenden kosten extra.
4. Figur und Route werden abwechselnd aneinander angepasst, bis nichts mehr besser wird.
5. Sind die Kartendaten nicht nutzbar, übernehmen die Routing-Server Valhalla und BRouter.

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `index.html` | fertige Seite, wird aus `src/` gebaut – nicht von Hand ändern |
| `src/core.js` | Figuren, Schrift, Bewertung, GPX, Routing-Server |
| `src/net.js` | Wegenetz bauen und Figur nachfahren |
| `src/engine.js` | Kacheln laden und Ablauf im Hintergrund |
| `src/template.html`, `src/style.css` | Oberfläche |
| `src/i18n.js` | Texte in Deutsch, Englisch, Französisch, Italienisch |
| `src/outline.js`, `src/figs.js` | Umriss aus Bildern, Ladeanimation |
| `test/` | Tests und Beispiel-Kacheln aus Heidelberg |
| `v/` | feste Versionen |

## Bauen und testen

```
python3 src/build.py 2026-12-23f        # baut index.html und v/2026-12-23f/
node --test test/engine.test.js         # Routensuche (ca. 1 Minute)
python3 test/seite.py                   # Oberfläche im Browser (braucht Playwright)
```

## Daten und Dienste

- Wegenetz: [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/), Daten von [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL). Das gilt auch für die Beispiel-Kacheln in `test/kacheln/`.
- Karte: OpenStreetMap, CyclOSM, OpenTopoMap. Höhen und Reserve-Routing: Valhalla (FOSSGIS), BRouter. Ortssuche: Nominatim, Photon.
- Die Dienste sind kostenlos und gemeinschaftlich betrieben. Die App hält deshalb höchstens 4 Kachel-Abrufe gleichzeitig und höchstens 1 Routing-Anfrage pro Sekunde ein.

Route vor der Fahrt prüfen: Sperrungen und Privatwege kennt die Karte nicht immer.
