# Niki Neo

![Niki Neo im Dunkelmodus: Programm aus Blöcken, Labyrinth mit Spur und Gold](docs/niki-neo-dunkel.png)

**Jetzt ausprobieren: [nikineo.de](https://nikineo.de)**

Niki Neo ist der Roboter Niki aus dem Informatikunterricht als Web-App: Schülerinnen und Schüler bauen Programme aus Blöcken und sehen sofort, wie Niki sie ausführt. Über 60 Level aus den Arbeitsblättern, Labyrinthe und Knobel-Aufgaben führen von ersten Anweisungen bis zu Schleifen, Verzweigungen und eigenen Anweisungen, mit Silber fürs Schaffen und Gold für kurze Lösungen. Die App läuft im Browser am Rechner und auf dem iPad, ohne Anmeldung und ohne Werbung.

Sie ist angelehnt an das Original [niki.net-schulbuch.de](https://niki.net-schulbuch.de); dessen Welt-Dateien lassen sich öffnen und im selben Format wieder sichern. Änderungen je Version stehen in [CHANGELOG.md](CHANGELOG.md).

## Verbesserungen gegenüber dem Original

- **Bedienung:** Blockauswahl mit allen Kategorien untereinander, „immer anzeigen“, Ein- und Ausklappen von Blöcken, Ausführen mit Pause, Schritt, Tempo und „Zum Anfang“ mit Rückfrage und Rückgängig.
- **Kurzschrift:** Programme als Text (z. B. `wh 4 [na gv]`) schreiben und in Blöcke umwandeln; der laufende Befehl und der Befehl am Cursor werden hervorgehoben.
- **Welt-Editor:** Mauern, Zahnräder und Markierungen durch Ziehen setzen und löschen, Vorschau beim Darüberfahren, Spielfeld sperren (bei den Arbeitsblatt-Leveln automatisch), nur ein Ziel.
- **Direkte Steuerung:** Niki mit Knöpfen, Steuerkreuz (iPad) oder Tastatur (W, A, S, D, E, Q) bewegen.
- **Rückmeldung:** Konsole mit Meldungen und Statistik, Animationen und Töne, Ziel und empfohlene Bausteine je Level, Hinweis, ob die vorgesehenen Bausteine benutzt wurden.
- **Level:** Auswahl mit Vorschaubildern und Filter nach Bausteinen, eigene Level und eigene Anweisungen speichern.
- **Spiel gegen die Zeit:** Spielfeld groß mit Steuerung, Countdown und Stoppuhr, persönliche Bestzeit je Level.
- **Gestaltung:** Dunkelmodus mit Scheinwerfer und Schatten, sechs Figuren, für iPad und Maus gebaut.
- **Freiwilliger Benutzer:** Level, Anweisungen und Statistik auf dem eigenen Server, nur mit Vornamen, automatische Löschung nach 6 Monaten. Ohne Anmeldung bleibt alles im Browser.

## Anpassungen für das iPad

Auf Geräten mit Finger-Bedienung (`pointer: coarse`) stellt sich die Oberfläche selbst um, am Rechner bleibt alles wie gewohnt.

- **Kopfleiste:** immer einreihig, nur Symbole ohne Logo; ein langer Druck auf einen Knopf zeigt seinen Namen.
- **Blockspalten:** schmale Kategorienspalte mit Kurznamen (langer Druck zeigt den vollen Namen), unsichtbare Scrollbalken, Wischen mit Schwung, das nach dem Loslassen ausläuft (auch in der Programmfläche).
- **Kontextmenü:** langer Druck auf einen Block oder die Programmfläche öffnet dasselbe Menü wie der Rechtsklick; ein Ring an der Fingerstelle füllt sich, dazu ein leiser Klick.
- **Kurzschrift:** große Lasche zum Ein- und Ausklappen, ohne dass die Tastatur aufspringt.
- **Spielfeld:** Werkzeuge groß genug für den Finger; langer Druck auf ein Feld öffnet ein kleines Menü (Mauer, Zahnrad, Ziel, Markieren, Figur hierher, Löschen), ohne das Werkzeug zu wechseln; langer Druck auf eine Werkzeug-Kachel erklärt sie.
- **Steuerkreuz:** statt der Knopfleiste, am Griff verschiebbar und immer ganz im Bild, auch beim Drehen und im großen Spielfeld; „vor“ gedrückt halten lässt Niki weiterlaufen (nicht im Spiel gegen die Zeit).
- **Levelwahl:** langer Druck auf eine Levelkarte zeigt Ziel und eigene Bestzeit.
- **Ruhe beim Tippen:** kein Seiten-Zoom mit zwei Fingern (der Zoom in der Programmfläche bleibt), keine Textauswahl in Spielfeld und Spalten, Konsole und Eingabefelder bleiben markierbar; Dialoge rutschen über die Bildschirmtastatur.
- **Töne:** werden beim ersten Antippen freigeschaltet (Safari spielt sonst nichts ab). Vibration gibt es auf dem iPad nicht, deshalb Rückmeldung über Bild und Ton.

## Entwickeln

```
npm install
npm run dev     # Entwicklungsserver auf http://localhost:5173
npm run build      # statische Dateien in dist/ (Buildnummer bleibt)
npm run build:neu  # wie build, zählt aber die Buildnummer (buildnummer.txt, Schema yy.name) hoch
```

## Aufbau

- `src/world.ts`: Weltmodell (15 × 15 Felder, Niki mit Position, Richtung, Vorrat)
- `src/worldFile.ts`: Lesen und Schreiben des Original-Dateiformats
- `src/interpreter.ts`: schrittweise Ausführung der Blöcke
- `src/blocks.ts`: Blöcke mit den Blocktypen des Originals, Werkzeugkasten
- `src/view.ts`: Zeichnen der Welt als SVG
- `src/main.ts`: Oberfläche und Bedienung

## Offen

- `richtung` zählt wie im Original im Uhrzeigersinn: 0 Osten, 1 Süden, 2 Westen, 3 Norden (alle vier Richtungen mit dem Original abgeglichen).
- Bibliothek eigener Anweisungen, Speichern im Browser, PWA/Offline.

## Auf einem Webhosting einrichten

Die App ist statisch, dazu kommt ein kleiner PHP-Teil in `api/` für die freiwillige Anmeldung
(Benutzer, eigene Level, Anweisungen, Statistik). Ohne den PHP-Teil läuft alles ohne Anmeldung.

1. Lokal bauen: `npm run build`. Der Ordner `dist/` enthält die App und `dist/api/`.
2. In der Verwaltung des Webhostings prüfen, dass PHP 8.2 oder neuer eingestellt ist.
3. Den Inhalt von `dist/` per FTP in das Verzeichnis der Domain hochladen.
4. Auf dem Server `api/config-example.php` als `api/config.php` kopieren und dort das
   Datenbank-Passwort und eine lange zufällige Zeichenkette bei `salz` eintragen.
   `config.php` gehört nicht ins Git und ist per `api/.htaccess` vor Abruf geschützt.
5. Die Tabellen (`niki_benutzer`, `niki_level`, `niki_sperre`) legt der Server beim ersten Aufruf selbst an.
6. In der Verwaltung des Webhostings einen täglichen Cronjob anlegen, der `api/aufraeumen.php` mit PHP ausführt.
   Den Pfad absolut angeben und PHP als Interpreter wählen, zum Beispiel
   `/usr/bin/php /<absoluter-pfad-zum-webverzeichnis>/api/aufraeumen.php`.
   Er löscht Benutzer, die sich 6 Monate nicht angemeldet haben, samt ihrer Daten.
7. Prüfen: `https://<deine-domain>/api/config.php` muss „Forbidden“ melden.

Lokal mit PHP entwickeln: `php -S localhost:8000 -t public` starten (mit einer `public/api/config.php`
für SQLite, siehe Vorlage) und `NIKI_API=http://localhost:8000 npm run dev`.
