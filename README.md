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

- Zuordnung der Richtungswerte (`richtung` 0–3) zum Original ist noch nicht geprüft; angenommen ist 0 = Osten, gegen den Uhrzeigersinn weiter.
- Bibliothek eigener Anweisungen, Speichern im Browser, PWA/Offline.
