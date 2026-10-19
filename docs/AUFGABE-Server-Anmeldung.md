# Aufgabe: Anmeldung und Speichern auf dem Server

Stand: 19.10.2026. Übergabe aus einem Planungsgespräch. Diese Datei beschreibt, was gebaut werden soll. Entscheidungen, die noch offen sind, stehen am Ende.

## Ziel

Schülerinnen und Schüler melden sich in niki mit einem Benutzernamen an und können auf dem Server speichern:

1. **Eigene Anweisungen** (Blockly-Blöcke `procedures_defnoreturn`) als persönliche Bibliothek, die in jedem Level wieder eingefügt werden kann.
2. **Bis zu 9 eigene Level** (Welt + Programm) im vorhandenen Dateiformat (`schreibeWeltDatei` / `leseWeltDatei` in `src/worldFile.ts`).

Ohne Anmeldung funktioniert niki weiter wie bisher (Öffnen, Sichern als Datei, mitgelieferte Level). Die Anmeldung ist ein Zusatz, keine Pflicht.

## Rahmenbedingungen

- **Hosting:** Hetzner Webhosting M. Dort gibt es **PHP und MySQL, aber kein Node.js**. Der Serverteil wird deshalb in **PHP (8.x) mit PDO** geschrieben. Node.js bleibt nur lokales Werkzeug für `npm run build`.
- Die App bleibt eine statische Vite-App (`base: "./"`). Die PHP-Dateien liegen in einem Ordner `api/` neben der gebauten `index.html` und werden relativ aufgerufen (`./api/...`), damit niki auch in einem Unterordner läuft.
- Datenbank: **MySQL auf dem Server**. Für die lokale Entwicklung SQLite erlauben (PDO-DSN in einer Konfigurationsdatei), das Schema so schreiben, dass es in beiden läuft.
- Zielgeräte: iPad und PC im Browser. Alles muss mit Finger und Maus bedienbar sein, in Hell und Dunkel.
- Oberfläche und Meldungen auf Deutsch, im Ton der bestehenden Meldungen (kurz, freundlich, du-Form für Schüler).

## Konten (Vorschlag, noch zu bestätigen)

- **Die Lehrkraft legt die Konten an**, keine Selbstregistrierung.
- Jedes Konto hat einen **Benutzernamen** (pseudonym, z. B. `9b-07`) und ein **kurzes Passwort bzw. Code**, das die Lehrkraft ausgibt (z. B. auf Kärtchen). Nur Benutzername ohne Passwort wäre unsicher, weil dann jeder unter fremdem Namen speichern oder löschen könnte.
- Konten gehören zu einer **Klasse** (z. B. `9b`).
- Ein **Lehrkraft-Konto** (Rolle `lehrer`) kann:
  - Klassen anlegen,
  - Schülerkonten einzeln oder als Liste anlegen (z. B. „9b, 28 Konten“ → `9b-01` … `9b-28` mit zufälligen Codes), Liste zum Ausdrucken,
  - Codes zurücksetzen, Konten löschen,
  - die gespeicherten Level und Anweisungen der Schüler ansehen und öffnen.

## Datenmodell (Vorschlag)

```
klasse      (id, name, angelegt)
benutzer    (id, name UNIQUE, pw_hash, rolle 'schueler'|'lehrer', klasse_id NULL, angelegt, zuletzt)
anweisung   (id, benutzer_id, name, xml, geaendert)          -- eine eigene Anweisung = ein procedures_defnoreturn-Block als XML
level       (id, benutzer_id, platz 1..9, name, inhalt, geaendert, UNIQUE(benutzer_id, platz))
```

- `level.inhalt` ist genau der Text aus `schreibeWeltDatei` (Blockly-XML + JSON-Welt). So bleibt das Format mit dem Original kompatibel.
- Höchstens 9 Level pro Schüler: über die 9 festen Plätze erzwungen, zusätzlich im Server geprüft.
- Größengrenze pro Eintrag (z. B. 200 KB) im Server prüfen.

## Schnittstelle `api/` (Vorschlag)

Alle Antworten JSON. Anmeldung über PHP-Session-Cookie (`HttpOnly`, `SameSite=Strict`, `Secure` auf dem Server).

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `api/anmelden.php` | Name + Code prüfen, Session starten |
| POST | `api/abmelden.php` | Session beenden |
| GET | `api/ich.php` | Wer ist angemeldet? (für Seitenstart) |
| GET | `api/level.php` | Liste der eigenen 9 Plätze (Name, geändert) |
| GET | `api/level.php?platz=N` | Inhalt eines Levels |
| PUT/POST | `api/level.php?platz=N` | Level speichern/überschreiben |
| DELETE | `api/level.php?platz=N` | Level löschen |
| GET | `api/anweisungen.php` | Eigene Anweisungen (Name + XML) |
| PUT/POST | `api/anweisungen.php` | Anweisung speichern (gleicher Name = überschreiben) |
| DELETE | `api/anweisungen.php?id=N` | Anweisung löschen |
| … | `api/lehrer/*.php` | Klassen, Konten, Einsicht (nur Rolle `lehrer`) |

Sicherheit:
- Passwörter mit `password_hash` / `password_verify`.
- Nur vorbereitete Anweisungen (PDO prepared statements).
- Jede Abfrage auf `benutzer_id` der Session beschränken; Lehrer-Endpunkte prüfen die Rolle.
- Einfache Bremse gegen Durchprobieren von Codes (z. B. nach 5 Fehlversuchen kurze Sperre).
- `api/config.php` mit Zugangsdaten **nicht** ins Repository (Vorlage `config.example.php`), per `.htaccess` vor direktem Abruf schützen. SQLite-Datei (lokal) außerhalb des ausgelieferten Ordners oder per `.htaccess` gesperrt.
- Ein Einrichtungsskript (`api/einrichten.php` oder SQL-Datei), das die Tabellen anlegt und das erste Lehrkraft-Konto erzeugt und sich danach selbst sperrt.

## Änderungen in der App

- **Anmelden-Knopf** in der oberen Leiste (neben Öffnen/Sichern). Angemeldet: Benutzername sichtbar, Abmelden im Menü.
- **Öffnen-Menü** (`oeffnen` in `main.ts`, bisher „mitgelieferte Level“ und „vom Rechner“) um „Meine Level“ erweitern: 9 Plätze, belegte mit Namen.
- **Sichern** (`sichern` in `main.ts`, bisher Download): Wenn angemeldet, Auswahl „auf einem meiner 9 Plätze speichern“ oder „als Datei herunterladen“. Überschreiben nachfragen.
- **Eigene Anweisungen:** Bei einem `procedures_defnoreturn`-Block eine Möglichkeit „in meine Anweisungen übernehmen“; in der Toolbox eine Kategorie „Meine Anweisungen“, aus der gespeicherte Anweisungen ins Programm gezogen werden können. Namenskonflikte mit vorhandenen Anweisungen im Arbeitsbereich abfangen.
- Gesperrte AB-Level (`setzeSperre`) bleiben gesperrt; ein daraus gespeichertes eigenes Level ist ein eigenes Level und nicht gesperrt (bitte kurz prüfen, ob das gewünscht ist).
- Fehlermeldungen bei fehlender Verbindung freundlich über `melde(...)`, die Arbeit darf dabei nie verloren gehen (im Zweifel Download anbieten).
- **Lehrerbereich:** eigene einfache Seite (z. B. `lehrer.html` als zweiter Vite-Einstieg) für Klassen, Konten, Codeliste zum Drucken und Einsicht in Schülerlevel.

## Entwicklung und Tests

- Lokal: `php -S localhost:8000` für `api/` und in `vite.config.ts` einen Proxy `/api` → `http://localhost:8000` für `npm run dev`. `.claude/launch.json` ggf. um den PHP-Server ergänzen.
- Build so einrichten, dass `api/` (ohne `config.php`) mit nach `dist/` kopiert wird (z. B. über `public/api/` oder ein kleines Kopierskript).
- Vitest-Tests für die neuen Client-Funktionen (Speichern/Laden mit gemocktem `fetch`), dazu ein einfacher Test der PHP-Endpunkte (Skript oder PHPUnit, je nachdem was ohne großen Aufwand geht).
- README-Abschnitt „Auf dem Webhosting einrichten“: Datenbank bei Hetzner anlegen, `config.php` ausfüllen, Inhalt von `dist/` per FTP hochladen, Einrichtungsskript einmal aufrufen.

## Datenschutz (für die Lehrkraft, nicht zu programmieren)

- Nur Pseudonyme als Benutzernamen, keine echten Namen speichern.
- Bei Hetzner den Auftragsverarbeitungsvertrag (AV-Vertrag) im Kundenkonto abschließen (accounts.hetzner.com → account/dpa).
- Schulleitung bzw. Datenschutzbeauftragte der Schule vorher informieren.
- Möglichkeit, eine ganze Klasse samt Daten zum Schuljahresende zu löschen, im Lehrerbereich vorsehen.

## Offene Fragen an die Lehrkraft

1. Konten durch Lehrkraft anlegen (empfohlen) oder Selbstregistrierung?
2. Code/Passwort pro Schüler, oder reicht ein gemeinsamer Klassencode plus Benutzername?
3. Sollen Schüler Level von Mitschülern sehen/öffnen können (z. B. „Level der Klasse“), oder nur die Lehrkraft?
4. Soll die Lehrkraft eigene Level für eine Klasse freigeben können (als zusätzliche Aufgaben)?
