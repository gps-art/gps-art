# Feste Versionen des GPS-Art Planers

Jede Version hier bleibt unverändert, auch wenn die Hauptseite weiterentwickelt wird.

| Version | Link | Stand |
|---|---|---|
| 2026-12-23f | https://gps-art.github.io/gps-art/v/2026-12-23f/ | Richtwerte je Sportart: Gravel und MTB 30 km, Rennrad 50 km, Laufen 10 km, Wandern 15 km; eine eigene Länge wird je Sportart gemerkt |
| 2026-12-23e | https://gps-art.github.io/gps-art/v/2026-12-23e/ | Ruhigeres Design: Orange nur noch für Route, Auswahl und Hauptknopf, besser lesbare Schrift, Wegarten mit Farblegende, neue Regler. Nicht mehr benutzter Code entfernt. Quelldateien und Tests liegen jetzt im Repository |
| 2026-12-23d | https://gps-art.github.io/gps-art/v/2026-12-23d/ | Fehlerkorrekturen nach Code-Prüfung: kurze Strecken (3–6 km) funktionieren wieder, Abbrechen klappt auch bei hängendem Server, Kilometergrenze und Umkreis werden strikt eingehalten, Netzlücken nach Verbindungsabbruch behoben, Abfragegrenzen der Kartendienste eingehalten, Hinweise bei schlecht passender Figur und geänderten Einstellungen |
| 2026-12-23c | https://gps-art.github.io/gps-art/v/2026-12-23c/ | Wie 2026-12-23b; ein Stichweg am Start (Gipfel, Sackgasse) wird nicht mehr hin und zurück gefahren, die Route beginnt am Abzweig zur Runde |
| 2026-12-23b | https://gps-art.github.io/gps-art/v/2026-12-23b/ | Merkmale der Figuren geschützt: Kerbe, Spitzen, Ohren und Ecken zählen mehrfach. Herz mit tieferer Kerbe, darf schmaler/länger, aber nicht mehr flacher werden; Herz und Katze bleiben halbwegs aufrecht. Unnötige Schlenker werden bei der Auswahl abgewertet |
| 2026-12-23a | https://gps-art.github.io/gps-art/v/2026-12-23a/ | Neuer Routenfinder im Browser: lädt das Wegenetz (OpenFreeMap/OpenStreetMap) und fährt die Figur direkt darauf nach, ohne Wegpunkte. Figuren dürfen Proportionen leicht anpassen, Wege ohne Angaben werden gemieden, Wegarten je Route sichtbar. Bereich „Technik“ entfernt; Valhalla/BRouter nur noch als Reserve |
| 2026-12-17o | https://gps-art.github.io/gps-art/v/2026-12-17o/ | Figur-Check: „Passende Figur für meinen Startpunkt finden“ – schätzt Herz, Stern, Katze und Dino am Startpunkt grob ab (12 Anfragen, ca. 30 s) und markiert den Tipp |
| 2026-12-17n | https://gps-art.github.io/gps-art/v/2026-12-17n/ | Figur „Kreis“ durch „Katze“ ersetzt (Katzenkopf mit Ohren, gut erkennbar) |
| 2026-12-17m | https://gps-art.github.io/gps-art/v/2026-12-17m/ | Suchtiefe einmalig auf „Schnell“ zurückgesetzt (gleiche Route im Test, 65 statt 90 Sekunden) |
| 2026-12-17l | https://gps-art.github.io/gps-art/v/2026-12-17l/ | Schrift: Abstand je Zeichenpaar (optisch: zwei senkrechte Striche nebeneinander bekommen mehr Platz, offene Seiten rücken zusammen); „I“ als einfacher Strich |
| 2026-12-17k | https://gps-art.github.io/gps-art/v/2026-12-17k/ | Schrift und Zahlen: größerer Zeichenabstand (1,6 statt 0,9) und Wortabstand – besser lesbar |
| 2026-12-17j | https://gps-art.github.io/gps-art/v/2026-12-17j/ | Abstecher-Regel: Hin-und-zurück-Stiche bleiben nur, wenn sie an der Figur entlang eine echte Spitze zeichnen (Sternspitze, Fuß, Buchstabenstrich); alle anderen werden entfernt – geradere Routen |
| 2026-12-17i | https://gps-art.github.io/gps-art/v/2026-12-17i/ | BRouter (brouter.de) als zweiter Routing-Dienst: Automatik vergleicht Valhalla und BRouter bei den besten Lagen und nimmt die formtreuere Route; wählbar auch „Nur Valhalla“ / „Nur BRouter“ |
| 2026-12-17h | https://gps-art.github.io/gps-art/v/2026-12-17h/ | Formtreue hat Vorrang: kürzere Routen werden nicht mehr abgewertet; Vergrößern nur, wenn die Form dadurch besser wird |
| 2026-12-17g | https://gps-art.github.io/gps-art/v/2026-12-17g/ | „Mit Anfahrt“ ersetzt durch „Figur im Umkreis“: Figur darf bis X km vom Start liegen, Route enthält nur die Figur (Runde ab Einstieg); Luftlinie zum Einstieg auf der Karte, Weg zum Einstieg optional als eigene GPX |
| 2026-12-17f | https://gps-art.github.io/gps-art/v/2026-12-17f/ | Neue Ladeanimation: Rad mit Fahrer (Pedale und Laufräder drehen), Läufer, Wanderer mit Rucksack; deutlich langsameres Tempo je Sportart |
| 2026-12-17e | https://gps-art.github.io/gps-art/v/2026-12-17e/ | Ladeanzeige: Sport-Symbol fährt die Musterfigur ab, Leuchtstreifen im Knopf, mitlaufende Zeit in der Statusanzeige |
| 2026-12-17c | https://gps-art.github.io/gps-art/v/2026-12-17c/ | „Mit Anfahrt“: Längengrenze gilt für die Figur, Anfahrt kommt obendrauf (Anzeige „Gesamt (Figur x km)“) |
| 2026-12-17b | https://gps-art.github.io/gps-art/v/2026-12-17b/ | Genauigkeit-Schalter entfernt (Wegpunkt-Dichte wie bis 13.12.), Automatik vergleicht klassische Wegpunkte, Umkreis-Wegpunkte und Kartenabgleich; „Mit Anfahrt“ einmalig zurückgesetzt |
| 2026-12-17a | https://gps-art.github.io/gps-art/v/2026-12-17a/ | Standard: 2 Routen (schneller); Auswahl 2/3/4/6 unter „Weitere Optionen“ |
| 2026-12-15f | https://gps-art.github.io/gps-art/v/2026-12-15f/ | Sprachen: Deutsch, English, Français, Italiano (automatische Erkennung, Auswahl oben im Panel) |
| 2026-12-15e | https://gps-art.github.io/gps-art/v/2026-12-15e/ | Formtreue wieder auf gewohnter Skala, Methode „Automatisch“ (beste von Kartenabgleich/Wegpunkten), Genauigkeit Glatt/Ausgewogen/Genau, Suchtiefe, deutlich weniger Server-Anfragen |
| 2026-12-15c | https://gps-art.github.io/gps-art/v/2026-12-15c/ | Kartenabgleich in Etappen (setzt nach Lücken wie Seen neu an), Rest der Figur per Wegpunkte ergänzt, viel zu kurze Routen werden verworfen |
| 2026-12-15b | https://gps-art.github.io/gps-art/v/2026-12-15b/ | ⚠ Fehler: bei lückenhaftem Abgleich teils nur 2–3 km lange Routen. Sonst: Neue Oberfläche (Vollbild-Karte, Panel/Bottom-Sheet, Live-Suche), Kartenabgleich repariert (Radius ≤ 95 m), Wegpunkte mit Umkreis ohne Wenden, strengere Sackgassen-Regel, Formtreue mit Ausreißern, Feinsuche ±15° |
| 2026-12-13c | https://gps-art.github.io/gps-art/v/2026-12-13c/ | Eigene Figuren (Bild/Emoji), automatische Ausrichtung, Kartenabgleich, Sackgassen/Schlenker entfernen, direkte Wege |

Aktuelle Entwicklungsversion: https://gps-art.github.io/gps-art/
