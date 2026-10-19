# Niki

Lernprogramm „Niki der Roboter“ als Web-App. Programme werden mit Blöcken (Blockly) gebaut. Welt-Dateien des Originals (`.xml`, Blockly-Programm plus JSON-Welt) lassen sich öffnen und im selben Format wieder sichern.

## Entwickeln

```
npm install
npm run dev     # Entwicklungsserver auf http://localhost:5173
npm test        # Tests
npm run build   # statische Dateien in dist/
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
