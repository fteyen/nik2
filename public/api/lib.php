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
    $pdo->exec("CREATE TABLE IF NOT EXISTS niki_freigaben (
        name VARCHAR(40) NOT NULL PRIMARY KEY,
        wert VARCHAR(40) NOT NULL
    )$zusatz");
}

// ---------- Freigaben aus der Werkstatt (gelten für alle Benutzer) ----------

/** Name => [Standard, erlaubte Werte, Titel, Erklärung]. Die App kennt dieselben Namen (src/freigaben.ts). */
const FREIGABEN = [
    'zeitspiel' => ['an', ['an', 'aus'], 'Spiel gegen die Zeit', 'Stoppuhr im großen Spielfeld, z. B. aus für Prüfungsstunden.'],
    'hochladen' => ['an', ['an', 'aus'], 'Eigene Level hochladen', 'Angemeldete dürfen Level online speichern (höchstens 9 je Benutzer).'],
    'anmeldung' => ['an', ['an', 'aus'], 'Neue Benutzer anlegen', 'Aus: Anmelden geht weiter, nur neue Benutzernamen sind gesperrt.'],
    'tipps' => ['an', ['an', 'aus'], 'Tipps in der Konsole', 'Ein zufälliger Tipp beim Start.'],
    'kurzschrift' => ['an', ['an', 'aus'], 'Kurzschrift', 'Aus: nur Blöcke, die Kurzschrift ist ausgeblendet.'],
    // die Ordner haben je ein eigenes Häkchen (ordnerNamen, Schlüssel „ordner:Name“)
    'stufen' => ['an', ['an', 'aus'], 'Ränge und Feier', 'Kranz am Avatar, Rang im Menü und der Zahnrad-Regen.'],
    'urkunde' => ['lehrling', ['immer', 'lehrling', 'geselle', 'meister', 'aus'], 'Urkunde', 'Ab welchem Rang die Urkunde unter Benutzer → Statistik erscheint (Werte intern noch lehrling/geselle/meister).'],
];

/** Ordner der mitgelieferten Level, die die Werkstatt sperren kann (Beispiele sind immer frei). */
function ordnerNamen(): array
{
    $index = json_decode((string) @file_get_contents(__DIR__ . '/../levels/index.json'), true);
    $namen = [];
    foreach (is_array($index['gruppen'] ?? null) ? $index['gruppen'] : [] as $g) {
        $n = (string) ($g['name'] ?? '');
        if ($n !== '' && $n !== 'Beispiele') $namen[] = $n;
    }
    return $namen;
}

/** Alle Freigaben, ungültige oder fehlende Einträge mit dem Standard; dazu „gesperrt“: die gesperrten Ordner. */
function freigaben(): array
{
    $gespeichert = [];
    try {
        foreach (db()->query('SELECT name, wert FROM niki_freigaben')->fetchAll() as $z) $gespeichert[(string) $z['name']] = (string) $z['wert'];
    } catch (Throwable) {
        $gespeichert = [];
    }
    $f = [];
    foreach (FREIGABEN as $name => [$standard, $werte]) {
        $f[$name] = in_array($gespeichert[$name] ?? '', $werte, true) ? $gespeichert[$name] : $standard;
    }
    $f['gesperrt'] = array_values(array_filter(ordnerNamen(), fn ($n) => ($gespeichert['ordner:' . $n] ?? '') === 'aus'));
    return $f;
}

/** Speichert die Freigaben; Werte, die dem Standard entsprechen, werden gelöscht. $freieOrdner: Namen der angehakten Ordner. */
function speichereFreigaben(array $neu, ?array $freieOrdner = null): void
{
    $pdo = db();
    foreach (ordnerNamen() as $n) {
        $k = 'ordner:' . $n;
        $pdo->prepare('DELETE FROM niki_freigaben WHERE name = ?')->execute([$k]);
        if ($freieOrdner !== null && !in_array($n, $freieOrdner, true)) $pdo->prepare('INSERT INTO niki_freigaben (name, wert) VALUES (?, ?)')->execute([$k, 'aus']);
    }
    foreach (FREIGABEN as $name => [$standard, $werte]) {
        $wert = (string) ($neu[$name] ?? $standard);
        if (!in_array($wert, $werte, true)) continue;
        $pdo->prepare('DELETE FROM niki_freigaben WHERE name = ?')->execute([$name]);
        if ($wert !== $standard) $pdo->prepare('INSERT INTO niki_freigaben (name, wert) VALUES (?, ?)')->execute([$name, $wert]);
    }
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

/** Benutzername aus dem Vornamen: erste 3 Buchstaben klein (Umlaute und Akzente umschreiben, x auffüllen) + 6 Ziffern. */
function namensanfang(string $vorname): string
{
    $s = preg_replace('/[^a-z]/', '', umschreiben(trim($vorname))) ?? '';
    $a = str_pad(substr($s, 0, 3), 3, 'x');
    // unpassende Anfänge bekommen einen Ersatz
    $ersatz = namensliste()['anfaenge'][$a] ?? null;
    return is_string($ersatz) && preg_match('/^[a-z]{3}$/', $ersatz) ? $ersatz : $a;
}

/** Klein, ä→ae usw., Akzente weg (Zoé → zoe), wie umschreiben() in src/namen.ts. */
function umschreiben(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    $s = strtr($s, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
    if (class_exists('Normalizer')) {
        $n = Normalizer::normalize($s, Normalizer::FORM_D);
        if (is_string($n)) $s = preg_replace('/\p{M}/u', '', $n) ?? $s;
    } else {
        $s = strtr($s, [
            'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'å' => 'a', 'ā' => 'a', 'ç' => 'c', 'č' => 'c', 'ć' => 'c', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e',
            'ē' => 'e', 'ğ' => 'g', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'ı' => 'i', 'ñ' => 'n', 'ń' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o',
            'ø' => 'o', 'ō' => 'o', 'ř' => 'r', 'š' => 's', 'ś' => 's', 'ş' => 's', 'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ū' => 'u', 'ý' => 'y', 'ÿ' => 'y', 'ž' => 'z', 'ź' => 'z', 'ż' => 'z',
        ]);
    }
    return $s;
}

/** Steuer- und unsichtbare Zeichen entfernen (z. B. U+200B, Richtungszeichen). */
function ohneUnsichtbare(string $s): string
{
    return preg_replace('/\p{C}/u', '', $s) ?? '';
}

/** Vorname: nur Buchstaben, Leerzeichen, Bindestrich, Apostroph, 2–30 Zeichen; unpassende Wörter werden ersetzt,
 *  jeder Namensteil beginnt groß (wie pruefeVorname in src/namen.ts). null = ungültig. */
function sauberVorname(string $vorname, bool $zaehlen = true): ?string
{
    // bei mehreren Namen (Vor- und Nachname) nur der erste; Namen mit Bindestrich bleiben ganz
    $v = preg_split('/\s+/u', trim(ohneUnsichtbare($vorname)))[0] ?? '';
    if (!preg_match('/^\p{L}[\p{L}\p{M} \'-]{1,29}$/u', $v)) return null;
    $ersetzt = ersetzeWoerter($v);
    if ($zaehlen && $ersetzt !== $v) zaehleWerkstatt('ersetzt');
    return grossAnfang($ersetzt);
}

function grossAnfang(string $v): string
{
    $v = mb_strtolower($v, 'UTF-8');
    return preg_replace_callback('/(^|[ -])(\p{L})/u', fn ($m) => $m[1] . mb_strtoupper($m[2], 'UTF-8'), $v) ?? $v;
}

function gleicherVorname(string $eingabe, string $gespeichert): bool
{
    $neu = sauberVorname($eingabe, false);
    $alt = trim(preg_replace('/\s+/u', ' ', $eingabe) ?? '');
    $g = mb_strtolower($gespeichert, 'UTF-8');
    return ($neu !== null && mb_strtolower($neu, 'UTF-8') === $g) || mb_strtolower($alt, 'UTF-8') === $g;
}

/** Name eines eigenen Levels bzw. gespeicherter Anweisungen: ohne unsichtbare Zeichen, unpassende Wörter ersetzt. */
function sauberName(string $name): string
{
    $v = trim(preg_replace('/\s+/u', ' ', ohneUnsichtbare($name)) ?? '');
    $ersetzt = ersetzeWoerter($v);
    if ($ersetzt !== $v) zaehleWerkstatt('ersetzt');
    return $ersetzt;
}

// ---------- Namensliste (nur auf dem Server; im Git liegt nur die Beispiel-Liste) ----------

function namensliste(): array
{
    static $liste = null;
    if ($liste !== null) return $liste;
    foreach (['namensliste.json', 'namensliste-beispiel.json'] as $datei) {
        $roh = @file_get_contents(__DIR__ . '/' . $datei);
        $j = is_string($roh) ? json_decode($roh, true) : null;
        if (is_array($j) && is_array($j['woerter'] ?? null) && is_array($j['ersatz'] ?? null) && $j['ersatz']) {
            $woerter = [];
            foreach ($j['woerter'] as $e) {
                if (!is_string($e) || $e === '') continue;
                $art = ($e[0] === '=' || $e[0] === '^') ? $e[0] : '';
                $roh = $art ? substr($e, 1) : $e;
                $w = vergleichsform($roh);
                if ($w !== '') $woerter[] = [$art, $w, ohneDoppel($w), $roh];
            }
            $liste = [
                'woerter' => $woerter,
                'ersatz' => array_values(array_filter($j['ersatz'], 'is_string')),
                'fest' => is_array($j['fest'] ?? null) ? $j['fest'] : [],
                'erlaubt' => array_map('vergleichsform', array_filter(is_array($j['erlaubt'] ?? null) ? $j['erlaubt'] : [], 'is_string')),
                'anfaenge' => is_array($j['anfaenge'] ?? null) ? $j['anfaenge'] : [],
            ];
            return $liste;
        }
    }
    return $liste = ['woerter' => [], 'ersatz' => ['Sonne'], 'fest' => [], 'erlaubt' => [], 'anfaenge' => []];
}

/** Vergleichsform: umgeschrieben, Ersatzzeichen (0→o, 1→i, 3→e, 4→a, 5→s, 7→t), Lautgleiches, nur Buchstaben. */
function vergleichsform(string $s): string
{
    $s = strtr(umschreiben($s), ['0' => 'o', '1' => 'i', '!' => 'i', '|' => 'i', '3' => 'e', '4' => 'a', '@' => 'a', '5' => 's', '$' => 's', '7' => 't']);
    $s = preg_replace('/chs|cks|ks/', 'x', $s) ?? $s;
    $s = strtr($s, ['ck' => 'k', 'ph' => 'f', 'y' => 'i']);
    return preg_replace('/[^a-z]/', '', $s) ?? '';
}

function ohneDoppel(string $s): string
{
    return preg_replace('/(.)\1+/', '$1', $s) ?? $s;
}

/** Getroffenes Listenwort (ohne =/^) oder null. */
function namensTreffer(string $text): ?string
{
    $l = namensliste();
    $f = vergleichsform($text);
    if ($f === '' || in_array($f, $l['erlaubt'], true)) return null;
    $formen = [$f, ohneDoppel($f)];
    foreach ($l['woerter'] as [$art, $w, $wd, $roh]) {
        foreach ($formen as $x) {
            foreach ([$w, $wd] as $y) {
                if ($art === '=' ? $x === $y : ($art === '^' ? str_starts_with($x, $y) : str_contains($x, $y))) return $roh;
            }
        }
    }
    return null;
}

/** Festes Ersatzwort, sonst ein freundliches Wort mit demselben Anfangsbuchstaben, das möglichst ähnlich klingt
 *  (längster gleicher Anfang, dann ähnliche Länge); wie ersatzFuer in src/namen.ts. Gleiches Wort, gleicher Ersatz. */
function ersatzWort(string $roh, string $eingabe = ''): string
{
    $l = namensliste();
    if (is_string($l['fest'][$roh] ?? null)) return $l['fest'][$roh];
    // ähnlich klingen soll es wie das, was eingegeben wurde
    $ziel = vergleichsform($eingabe !== '' ? $eingabe : $roh);
    if ($ziel === '') $ziel = vergleichsform($roh);
    $bestes = '';
    $wert = -1;
    foreach ($l['ersatz'] as $w) {
        $f = vergleichsform($w);
        if ($f === '' || $ziel === '' || $f[0] !== $ziel[0]) continue;
        $gleich = 0;
        while ($gleich < strlen($f) && $gleich < strlen($ziel) && $f[$gleich] === $ziel[$gleich]) $gleich++;
        $p = $gleich * 100 - abs(strlen($f) - strlen($ziel));
        if ($p > $wert) { $wert = $p; $bestes = $w; }
    }
    if ($bestes !== '') return $bestes;
    // kein Wort mit diesem Anfangsbuchstaben: aus dem Wort berechnet
    $h = 0;
    foreach (mb_str_split($roh, 1, 'UTF-8') as $z) $h = ($h * 31 + mb_ord($z, 'UTF-8')) % 1_000_003;
    return $l['ersatz'][$h % count($l['ersatz'])];
}

/** Ersetzt unpassende Wörter durch freundliche; getrennt geschriebene Wörter werden auch zusammen geprüft. */
function ersetzeWoerter(string $text): string
{
    $teile = preg_split('/([\s\-_]+)/u', $text, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$text];
    $geaendert = false;
    foreach ($teile as $i => $t) {
        if ($i % 2) continue;
        $e = namensTreffer($t);
        if ($e !== null) {
            $teile[$i] = ersatzWort($e, $t);
            $geaendert = true;
        }
    }
    if ($geaendert) return implode('', $teile);
    if (count($teile) > 1) {
        $e = namensTreffer($text);
        if ($e !== null) return ersatzWort($e, $text);
    }
    return $text;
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
    // Hochzählen in einem Schritt, damit gleichzeitige Fehlversuche weder Fehler 500 auslösen noch verloren gehen
    $pdo = db();
    $jetzt = time();
    $plus = $pdo->prepare('UPDATE niki_sperre SET fehler = fehler + 1, zuletzt = ? WHERE schluessel = ?');
    $plus->execute([$jetzt, $schluessel]);
    if ($plus->rowCount() === 0) {
        try {
            $pdo->prepare('INSERT INTO niki_sperre (schluessel, fehler, stufe, bis, zuletzt) VALUES (?, 1, 0, 0, ?)')->execute([$schluessel, $jetzt]);
        } catch (PDOException) {
            $plus->execute([$jetzt, $schluessel]); // ein anderer Aufruf hat die Zeile eben angelegt
        }
    }
    $lies = $pdo->prepare('SELECT fehler, stufe, bis FROM niki_sperre WHERE schluessel = ?');
    $lies->execute([$schluessel]);
    $z = $lies->fetch() ?: ['fehler' => 0, 'stufe' => 0, 'bis' => 0];
    if ((int) $z['fehler'] < $grenze) return max(0, (int) $z['bis'] - $jetzt);
    // Grenze erreicht: Nur ein Aufruf setzt die Sperre und erhöht die Stufe
    $stufe = (int) $z['stufe'];
    $bis = $jetzt + $stufen[min($stufe, count($stufen) - 1)];
    $pdo->prepare('UPDATE niki_sperre SET fehler = 0, stufe = stufe + 1, bis = ?, zuletzt = ? WHERE schluessel = ? AND stufe = ? AND fehler >= ?')
        ->execute([$bis, $jetzt, $schluessel, $stufe, $grenze]);
    return gesperrt($schluessel);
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

// ---------- Zähler für die Werkstatt (nur Zahlen, in der Sperr-Tabelle, bleiben lange stehen) ----------

function zaehleWerkstatt(string $name, int $tage = 400): void
{
    // In einem Schritt hochzählen: Öffnet eine ganze Klasse die Seite gleichzeitig, kommen sich die Aufrufe
    // sonst beim Löschen und Neuschreiben in die Quere (doppelter Schlüssel, Fehler 500).
    $pdo = db();
    $k = 'werkstatt:' . $name;
    $jetzt = time();
    $bis = $jetzt + $tage * 86400;
    try {
        $plus = $pdo->prepare('UPDATE niki_sperre SET fehler = fehler + 1, bis = ?, zuletzt = ? WHERE schluessel = ?');
        $plus->execute([$bis, $jetzt, $k]);
        if ($plus->rowCount() > 0) return;
        try {
            $pdo->prepare('INSERT INTO niki_sperre (schluessel, fehler, stufe, bis, zuletzt) VALUES (?, 1, 0, ?, ?)')->execute([$k, $bis, $jetzt]);
        } catch (PDOException) {
            // Ein anderer Aufruf hat den Zähler eben angelegt
            $plus->execute([$bis, $jetzt, $k]);
        }
    } catch (PDOException $e) {
        // Die Zähler sind nur Statistik und dürfen Anmelden und Speichern nie aufhalten
        error_log('Niki Neo, Zähler: ' . $e->getMessage());
    }
}

/** Aktive Benutzer je Tag (Werkstatt): jeder Benutzer zählt einmal am Tag. Gemerkt wird nur der Tag in seiner eigenen
 *  Statistik, der Zähler „aktiv:JJJJMMTT“ selbst enthält keine Namen und bleibt 40 Tage stehen. */
function merkeAktivHeute(array $statistik): array
{
    $tag = date('Ymd');
    if (($statistik['tag'] ?? '') === $tag) return $statistik;
    zaehleWerkstatt('aktiv:' . $tag, 40);
    $statistik['tag'] = $tag;
    return $statistik;
}

/** Begonnene Level (Werkstatt „Stolperstellen“): Pfad eines mitgelieferten Levels in der eigenen Statistik merken. */
function merkeBegonnen(array $statistik, string $pfad): array
{
    if (!preg_match('~^[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+\.xml$~', $pfad)) return $statistik;
    $b = is_array($statistik['begonnen'] ?? null) ? $statistik['begonnen'] : [];
    if (!in_array($pfad, $b, true) && count($b) < 1000) $b[] = $pfad;
    $statistik['begonnen'] = $b;
    return $statistik;
}

function werkstattWert(string $name): int
{
    $s = db()->prepare('SELECT fehler FROM niki_sperre WHERE schluessel = ?');
    $s->execute(['werkstatt:' . $name]);
    return (int) ($s->fetchColumn() ?: 0);
}

// ---------- Neue Benutzer je Gerät begrenzen ----------
// Nicht je IP: eine ganze Klasse teilt sich oft eine IP. Höchstens 1 neuer Benutzer pro Minute und 5 in 24 Stunden.

const NEU_PRO_TAG = 5;

/** Schlüssel des Geräts: eigenes zufälliges Cookie des Servers (ein Jahr) und die Geräte-Kennung der App. */
function anlegeSchluessel(mixed $appGeraet): array
{
    $c = $_COOKIE['niki_geraet'] ?? '';
    if (!is_string($c) || !preg_match('/^[a-f0-9]{32}$/', $c)) {
        $c = bin2hex(random_bytes(16));
        $https = ($_SERVER['HTTPS'] ?? '') !== '' && ($_SERVER['HTTPS'] ?? '') !== 'off';
        setcookie('niki_geraet', $c, ['expires' => time() + 365 * 86400, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    }
    $k = ['c:' . $c];
    if (is_string($appGeraet) && preg_match('/^[a-z0-9]{8,40}$/', $appGeraet)) $k[] = 'a:' . $appGeraet;
    return $k;
}

/** Fehlertext, wenn auf diesem Gerät gerade kein neuer Benutzer angelegt werden darf, sonst null. */
function anlegenGesperrt(array $schluessel): ?string
{
    foreach ($schluessel as $k) {
        $rest = gesperrt('neu:' . $k);
        if ($rest > 0) return "Auf diesem Gerät kann nur ein neuer Benutzer pro Minute angelegt werden. Bitte warte noch $rest Sekunden.";
        $s = db()->prepare('SELECT fehler, bis FROM niki_sperre WHERE schluessel = ?');
        $s->execute(['neutag:' . $k]);
        $z = $s->fetch();
        if ($z && (int) $z['bis'] > time() && (int) $z['fehler'] >= NEU_PRO_TAG) {
            return 'Auf diesem Gerät wurden heute schon ' . NEU_PRO_TAG . ' Benutzer angelegt. Morgen geht es wieder.';
        }
    }
    return null;
}

/** Ein neuer Benutzer wurde angelegt: Minutensperre setzen und den Tageszähler erhöhen. */
function zaehleAnlegen(array $schluessel): void
{
    // Ohne Löschen und Neuschreiben, damit gleichzeitige Aufrufe keinen Fehler 500 auslösen
    $pdo = db();
    $t = time();
    $minute = $pdo->prepare('UPDATE niki_sperre SET bis = ?, zuletzt = ? WHERE schluessel = ?');
    $plus = $pdo->prepare('UPDATE niki_sperre SET fehler = fehler + 1, zuletzt = ? WHERE schluessel = ? AND bis > ?');
    $neuerTag = $pdo->prepare('UPDATE niki_sperre SET fehler = 1, bis = ?, zuletzt = ? WHERE schluessel = ? AND bis <= ?');
    $anlegen = $pdo->prepare('INSERT INTO niki_sperre (schluessel, fehler, stufe, bis, zuletzt) VALUES (?, ?, 0, ?, ?)');
    foreach ($schluessel as $k) {
        try {
            $anlegen->execute(['neu:' . $k, 0, $t + 60, $t]);
        } catch (PDOException) {
            $minute->execute([$t + 60, $t, 'neu:' . $k]); // Zeile gibt es schon
        }
        $tag = 'neutag:' . $k;
        $plus->execute([$t, $tag, $t]);
        if ($plus->rowCount() > 0) continue;
        $neuerTag->execute([$t + 86400, $t, $tag, $t]);
        if ($neuerTag->rowCount() > 0) continue;
        try {
            $anlegen->execute([$tag, 1, $t + 86400, $t]);
        } catch (PDOException) {
            $plus->execute([$t, $tag, $t]); // ein anderer Aufruf hat die Zeile eben angelegt
        }
    }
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
        unset($e['s'], $e['grenze']); // „Gewicht“ und eigene Gold-Grenzen gibt es nicht mehr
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
            foreach (['g', 'l', 'b'] as $k) if (isset($z[$k]) && is_bool($z[$k])) { if ($z[$k]) $e[$k] = true; else unset($e[$k]); }
            $p = $z['p'] ?? null;
            if ($p === 'gold' || ($p === 'silber' && ($e['p'] ?? '') !== 'gold')) $e['p'] = $p;
            unset($e['grenze']); // eigene Gold-Grenzen gibt es nicht mehr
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
