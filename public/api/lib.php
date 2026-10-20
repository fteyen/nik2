<?php
// Gemeinsame Hilfen für das Niki-Neo-Backend: Datenbank, Antworten, Sitzung, Sperren.
declare(strict_types=1);

const SECHS_MONATE = 183 * 24 * 3600;
const MAX_LEVEL = 9;             // eigene Level pro Benutzer
const MAX_ANWEISUNGEN = 9;       // gespeicherte eigene Anweisungen pro Benutzer
const MAX_GROESSE = 200_000;     // Bytes pro Level bzw. für alle eigenen Anweisungen
const SPERRSTUFEN = [10, 30, 300]; // Sekunden nach je 3 Fehlversuchen

function konfiguration(): array
{
    static $k = null;
    if ($k === null) {
        $datei = __DIR__ . '/config.php';
        if (!is_file($datei)) antworte(['ok' => false, 'fehler' => 'Der Server ist noch nicht eingerichtet (config.php fehlt).'], 503);
        $k = require $datei;
    }
    return $k;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $k = konfiguration();
        try {
            $pdo = new PDO($k['dsn'], $k['benutzer'] ?? null, $k['passwort'] ?? null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            antworte(['ok' => false, 'fehler' => 'Die Datenbank ist gerade nicht erreichbar.'], 503);
        }
        richteEin($pdo);
    }
    return $pdo;
}

/** Legt die Tabellen an, falls es sie noch nicht gibt (MariaDB und SQLite). Zeiten als Unix-Sekunden. */
function richteEin(PDO $pdo): void
{
    $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    $id = $sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED AUTO_INCREMENT PRIMARY KEY';
    $text = $sqlite ? 'TEXT' : 'MEDIUMTEXT';
    $zusatz = $sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_benutzer (
        id $id,
        name VARCHAR(12) NOT NULL UNIQUE,
        vorname VARCHAR(40) NOT NULL,
        angelegt BIGINT NOT NULL,
        zuletzt BIGINT NOT NULL,
        statistik $text NOT NULL,
        anweisungen $text NOT NULL
    )$zusatz");
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_level (
        id $id,
        benutzer_id INT NOT NULL,
        name VARCHAR(80) NOT NULL,
        inhalt $text NOT NULL,
        geaendert BIGINT NOT NULL,
        UNIQUE (benutzer_id, name)
    )$zusatz");
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_anweisungen (
        id $id,
        benutzer_id INT NOT NULL,
        name VARCHAR(80) NOT NULL,
        inhalt $text NOT NULL,
        geaendert BIGINT NOT NULL,
        UNIQUE (benutzer_id, name)
    )$zusatz");
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_zuletzt (
        benutzer_id INT NOT NULL PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        pfad VARCHAR(120) NOT NULL,
        inhalt $text NOT NULL,
        geaendert BIGINT NOT NULL
    )$zusatz");
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_sperre (
        schluessel VARCHAR(80) NOT NULL PRIMARY KEY,
        fehler INT NOT NULL,
        stufe INT NOT NULL,
        bis BIGINT NOT NULL,
        zuletzt BIGINT NOT NULL
    )$zusatz");
}

function antworte(array $daten, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($daten, JSON_UNESCAPED_UNICODE);
    exit;
}

/** JSON-Anfrage lesen. Nur POST mit eigenem Kopf, damit fremde Seiten nichts auslösen können. */
function anfrage(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || ($_SERVER['HTTP_X_NIKI'] ?? '') !== '1') {
        antworte(['ok' => false, 'fehler' => 'Ungültige Anfrage.'], 400);
    }
    $roh = file_get_contents('php://input', false, null, 0, 2 * MAX_GROESSE + 10_000);
    $daten = json_decode($roh ?: '', true);
    if (!is_array($daten)) antworte(['ok' => false, 'fehler' => 'Ungültige Anfrage.'], 400);
    return $daten;
}

function starteSitzung(): void
{
    $https = ($_SERVER['HTTPS'] ?? '') !== '' && ($_SERVER['HTTPS'] ?? '') !== 'off';
    session_name('niki');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
}

function angemeldet(): ?array
{
    $id = $_SESSION['benutzer'] ?? null;
    if (!is_int($id)) return null;
    $s = db()->prepare('SELECT * FROM niki_benutzer WHERE id = ?');
    $s->execute([$id]);
    $b = $s->fetch();
    return $b ?: null;
}

function brauchtAnmeldung(): array
{
    $b = angemeldet();
    if (!$b) antworte(['ok' => false, 'fehler' => 'Du bist nicht angemeldet.', 'abgemeldet' => true], 401);
    return $b;
}

/** Benutzername aus dem Vornamen: erste 3 Buchstaben klein (Umlaute umschreiben, x auffüllen) + 6 Ziffern. */
function namensanfang(string $vorname): string
{
    $s = mb_strtolower(trim($vorname), 'UTF-8');
    $s = strtr($s, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
    $s = preg_replace('/[^a-z]/', '', $s) ?? '';
    return str_pad(substr($s, 0, 3), 3, 'x');
}

function sauberVorname(string $vorname): string
{
    $v = trim(preg_replace('/\s+/u', ' ', $vorname) ?? '');
    return mb_substr($v, 0, 40, 'UTF-8');
}

function gleicherVorname(string $a, string $b): bool
{
    return mb_strtolower(sauberVorname($a), 'UTF-8') === mb_strtolower(sauberVorname($b), 'UTF-8');
}

// ---------- Sperren gegen Durchprobieren ----------

/** Restsekunden einer Sperre für diesen Schlüssel, 0 wenn frei. */
function gesperrt(string $schluessel): int
{
    $s = db()->prepare('SELECT bis FROM niki_sperre WHERE schluessel = ?');
    $s->execute([$schluessel]);
    $bis = (int) ($s->fetchColumn() ?: 0);
    return max(0, $bis - time());
}

/** Fehlversuch zählen. Gerät: nach je 3 Fehlern 10 s, 30 s, dann 5 min. IP: grobe Bremse für viele Geräte. */
function zaehleFehler(string $schluessel, int $grenze, array $stufen): int
{
    $pdo = db();
    $s = $pdo->prepare('SELECT fehler, stufe FROM niki_sperre WHERE schluessel = ?');
    $s->execute([$schluessel]);
    $z = $s->fetch() ?: ['fehler' => 0, 'stufe' => 0];
    $fehler = (int) $z['fehler'] + 1;
    $stufe = (int) $z['stufe'];
    $bis = 0;
    if ($fehler >= $grenze) {
        $bis = time() + $stufen[min($stufe, count($stufen) - 1)];
        $stufe++;
        $fehler = 0;
    }
    $pdo->prepare('DELETE FROM niki_sperre WHERE schluessel = ?')->execute([$schluessel]);
    $pdo->prepare('INSERT INTO niki_sperre (schluessel, fehler, stufe, bis, zuletzt) VALUES (?, ?, ?, ?, ?)')
        ->execute([$schluessel, $fehler, $stufe, $bis, time()]);
    return max(0, $bis - time());
}

function loescheSperre(string $schluessel): void
{
    db()->prepare('DELETE FROM niki_sperre WHERE schluessel = ?')->execute([$schluessel]);
}

function ipSchluessel(): string
{
    $salz = (string) (konfiguration()['salz'] ?? '');
    return 'ip:' . substr(hash('sha256', $salz . ($_SERVER['REMOTE_ADDR'] ?? '')), 0, 32);
}

function geraetSchluessel(mixed $geraet): string
{
    $g = is_string($geraet) && preg_match('/^[a-z0-9]{8,40}$/', $geraet) ? $geraet : 'unbekannt';
    return 'geraet:' . $g;
}

// ---------- Statistik ----------

const STATISTIK_LEER = ['level' => [], 'sekunden' => 0, 'bloecke' => 0, 'zahnraeder' => 0, 'meter' => 0, 'bestzeiten' => [], 'lesezeichen' => []];

function leseStatistik(?string $json): array
{
    $s = json_decode($json ?? '', true);
    return is_array($s) ? entferneGewicht(array_merge(STATISTIK_LEER, $s)) : STATISTIK_LEER;
}

/** Das Lesezeichen „Gewicht“ (Schlüssel s) wurde abgeschafft: aus allen Lesezeichen entfernen, leere Einträge löschen. */
function entferneGewicht(array $s): array
{
    if (!is_array($s['lesezeichen'] ?? null)) return $s;
    foreach ($s['lesezeichen'] as $level => $e) {
        if (!is_array($e)) continue;
        unset($e['s']);
        if ($e) $s['lesezeichen'][$level] = $e;
        else unset($s['lesezeichen'][$level]);
    }
    return $s;
}

/** Zuwachs addieren (begrenzt, damit niemand Fantasiewerte einträgt); geschaffte Level vereinigen. */
function addiereStatistik(array $alt, mixed $neu): array
{
    if (!is_array($neu)) return $alt;
    // Bestzeiten (ms je Level): nur übernehmen, wenn schneller als die gespeicherte
    if (isset($neu['bestzeiten']) && is_array($neu['bestzeiten'])) {
        $beste = is_array($alt['bestzeiten'] ?? null) ? $alt['bestzeiten'] : [];
        foreach ($neu['bestzeiten'] as $level => $ms) {
            if (!is_string($level) || strlen($level) > 120 || !is_int($ms) || $ms < 500 || $ms > 86_400_000) continue;
            if (!isset($beste[$level]) || $ms < (int) $beste[$level]) $beste[$level] = $ms;
        }
        $alt['bestzeiten'] = array_slice($beste, 0, 500, true);
    }
    // Lesezeichen je Level: geschafft/Merken übernehmen, Gold ersetzt Silber (nie umgekehrt), Gold-Grenze 1–500
    if (isset($neu['lesezeichen']) && is_array($neu['lesezeichen'])) {
        $lz = is_array($alt['lesezeichen'] ?? null) ? $alt['lesezeichen'] : [];
        foreach ($neu['lesezeichen'] as $level => $z) {
            if (!is_string($level) || strlen($level) > 120 || !is_array($z)) continue;
            $e = is_array($lz[$level] ?? null) ? $lz[$level] : [];
            unset($e['s']); // Lesezeichen „Gewicht“ gibt es nicht mehr
            foreach (['g', 'l'] as $k) if (isset($z[$k]) && is_bool($z[$k])) { if ($z[$k]) $e[$k] = true; else unset($e[$k]); }
            $p = $z['p'] ?? null;
            if ($p === 'gold' || ($p === 'silber' && ($e['p'] ?? '') !== 'gold')) $e['p'] = $p;
            if (isset($z['grenze']) && is_int($z['grenze']) && $z['grenze'] >= 1 && $z['grenze'] <= 500) $e['grenze'] = $z['grenze'];
            if ($e) $lz[$level] = $e; else unset($lz[$level]);
        }
        $alt['lesezeichen'] = array_slice($lz, 0, 1000, true);
    }
    $grenzen = ['sekunden' => 86_400, 'bloecke' => 100_000, 'zahnraeder' => 100_000, 'meter' => 1_000_000];
    foreach ($grenzen as $feld => $max) {
        $wert = $neu[$feld] ?? 0;
        if (is_int($wert) || is_float($wert)) $alt[$feld] = (int) $alt[$feld] + max(0, min($max, (int) $wert));
    }
    if (isset($neu['level']) && is_array($neu['level'])) {
        $namen = array_filter($neu['level'], fn($n) => is_string($n) && strlen($n) <= 120);
        $alt['level'] = array_values(array_unique(array_merge($alt['level'], $namen)));
        $alt['level'] = array_slice($alt['level'], 0, 1000);
    }
    return $alt;
}
