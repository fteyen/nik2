<?php
// Werkstatt: einfache Statistik-Seite für den Betreiber. Nicht in der App verlinkt.
// Erreichbar nur mit dem geheimen Schlüssel aus config.php (werkstatt.php?k=…), dazu ein Passwort (nur als Hash in config.php).
// Gezeigt werden nur Zahlen, keine Namen und keine einzelnen Benutzer.
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
header('Content-Type: text/html; charset=utf-8');

$w = konfiguration()['werkstatt'] ?? [];
$schluessel = is_array($w) ? (string) ($w['schluessel'] ?? '') : '';
$hash = is_array($w) ? (string) ($w['hash'] ?? '') : '';
// Ohne passenden Schlüssel gibt es die Seite nicht.
if (strlen($schluessel) < 16 || !hash_equals($schluessel, (string) ($_GET['k'] ?? ''))) {
    http_response_code(404);
    echo 'Nicht gefunden.';
    exit;
}

starteSitzung();
$selbst = 'werkstatt.php?k=' . rawurlencode($schluessel);
$e = fn (mixed $t): string => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');

function seite(string $titel, string $inhalt): never
{
    echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">'
        . '<title>Werkstatt</title><style>'
        . 'body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#f4f6fa;color:#1d2733}main{max-width:900px;margin:0 auto;padding:20px 16px}'
        . 'h1{font-size:22px;margin:0 0 16px}h2{font-size:16px;margin:0 0 10px}section{background:#fff;border:1px solid #dde3ec;border-radius:12px;padding:14px 16px;margin-bottom:14px}'
        . '.zahlen{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.zahl{background:#f4f6fa;border-radius:10px;padding:8px 10px}'
        . '.zahl b{display:block;font-size:22px}.zahl span{font-size:13px;color:#5a6576}table{border-collapse:collapse;width:100%;font-size:14px}'
        . 'td,th{text-align:left;padding:4px 6px;border-bottom:1px solid #eef1f6}th{color:#5a6576;font-weight:600}td.r,th.r{text-align:right}'
        . 'input,button{font:inherit;padding:8px 10px;border-radius:8px;border:1px solid #c3cad6}button{background:#1f5fae;color:#fff;border-color:#1f5fae;cursor:pointer}'
        . 'code{background:#f4f6fa;padding:2px 5px;border-radius:5px;word-break:break-all}.fehler{color:#b52b27}.ok{color:#1d7a3a}.klein{font-size:13px;color:#5a6576}'
        . 'table.freigaben td{vertical-align:top;padding:8px 6px}tr.anders td{background:#fff6dc}.markiert{color:#a35f00}select{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #c3cad6}'
        . 'button.zweit{background:#fff;color:#1f5fae}button.nachfragen{background:#b52b27;border-color:#b52b27;color:#fff}button:disabled{opacity:.45;cursor:default}'
        . '</style></head><body><main><h1>' . $titel . '</h1>' . $inhalt . '</main></body></html>';
    exit;
}

// ---------- Passwort einrichten: nur solange in config.php noch kein Hash steht ----------
if ($hash === '') {
    $ausgabe = '';
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $p = (string) ($_POST['passwort'] ?? '');
        if (strlen($p) < 10) $ausgabe = '<p class="fehler">Bitte mindestens 10 Zeichen.</p>';
        else $ausgabe = '<p>Trage diese Zeile in <code>config.php</code> bei <code>werkstatt</code> ein (statt <code>\'hash\' => \'\'</code>):</p><p><code>\'hash\' => \'' . $e(password_hash($p, PASSWORD_DEFAULT)) . '\',</code></p><p class="klein">Danach ist diese Hilfsseite abgeschaltet und die Werkstatt fragt nach dem Passwort.</p>';
    }
    seite('Werkstatt: Passwort festlegen', '<section><p>Noch ist kein Passwort eingerichtet. Wähle eines (mindestens 10 Zeichen). Gespeichert wird hier nichts, du bekommst nur die Zeile für <code>config.php</code>.</p>'
        . '<form method="post" action="' . $e($selbst) . '"><input type="password" name="passwort" autocomplete="new-password" required minlength="10"> <button>Zeile erzeugen</button></form>' . $ausgabe . '</section>');
}

// ---------- Anmelden (mit Sperre nach Fehlversuchen) ----------
if (empty($_SESSION['werkstatt'])) {
    $fehler = '';
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $sperre = 'werkstatt:' . ipSchluessel();
        if (gesperrt($sperre) > 0) $fehler = 'Zu viele Versuche. Bitte warte kurz.';
        elseif (password_verify((string) ($_POST['passwort'] ?? ''), $hash)) {
            loescheSperre($sperre);
            session_regenerate_id(true);
            $_SESSION['werkstatt'] = true;
            header('Location: ' . $selbst, true, 303);
            exit;
        } else {
            zaehleFehler($sperre, 3, [30, 300, 3600]);
            $fehler = 'Das Passwort stimmt nicht.';
        }
    }
    seite('Werkstatt', '<section><form method="post" action="' . $e($selbst) . '"><input type="password" name="passwort" autocomplete="current-password" required> <button>Anmelden</button></form>'
        . ($fehler ? '<p class="fehler">' . $e($fehler) . '</p>' : '') . '</section>');
}
if (isset($_GET['ab'])) {
    $_SESSION['werkstatt'] = false;
    header('Location: ' . $selbst, true, 303);
    exit;
}

// ---------- Freigaben ändern (mit Formular-Schlüssel gegen fremde Seiten) ----------
$_SESSION['werkstatt_token'] ??= bin2hex(random_bytes(16));
$meldung = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_POST['freigaben'])) {
    if (!hash_equals($_SESSION['werkstatt_token'], (string) ($_POST['token'] ?? ''))) $meldung = '<p class="fehler">Bitte die Seite neu laden und noch einmal speichern.</p>';
    else {
        $zurueck = isset($_POST['zuruecksetzen']);
        $frei = array_keys(array_filter((array) ($_POST['o'] ?? []), fn ($v) => $v === '1'));
        speichereFreigaben($zurueck ? [] : (array) ($_POST['f'] ?? []), $zurueck ? null : array_map('strval', $frei));
        header('Location: ' . $selbst . '&gespeichert=' . (isset($_POST['zuruecksetzen']) ? 'standard' : '1'), true, 303);
        exit;
    }
}
if (($_GET['gespeichert'] ?? '') === '1') $meldung = '<p class="ok">Gespeichert. Die Freigaben gelten ab dem nächsten Laden der Seite.</p>';
if (($_GET['gespeichert'] ?? '') === 'standard') $meldung = '<p class="ok">Alle Freigaben stehen wieder auf dem Standard.</p>';

// ---------- Zahlen sammeln ----------
$pdo = db();
$jetzt = time();
$zahl = fn (string $sql, array $p = []): int => (int) (($s = $pdo->prepare($sql)) && $s->execute($p) ? $s->fetchColumn() : 0);

$benutzer = $zahl('SELECT COUNT(*) FROM niki_benutzer');
$heute = strtotime('today');
$neuHeute = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE angelegt >= ?', [$heute]);
$neu7 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE angelegt >= ?', [$jetzt - 7 * 86400]);
$aktiv7 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt >= ?', [$jetzt - 7 * 86400]);
$aktiv30 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt >= ?', [$jetzt - 30 * 86400]);
$baldWeg = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt < ?', [$jetzt - SECHS_MONATE + 30 * 86400]);
$eigeneLevel = $zahl('SELECT COUNT(*) FROM niki_level');
$eigeneAnw = $zahl('SELECT COUNT(*) FROM niki_anweisungen');
$sperrenJetzt = $zahl("SELECT COUNT(*) FROM niki_sperre WHERE bis > ? AND (schluessel LIKE 'geraet:%' OR schluessel LIKE 'ip:%')", [$jetzt]);

// Vorgegebene Level (ohne Beispiele) mit Titel, für Rang und Ranglisten
$titel = [];
$index = json_decode((string) @file_get_contents(__DIR__ . '/../levels/index.json'), true);
foreach (is_array($index['gruppen'] ?? null) ? $index['gruppen'] : [] as $g) {
    if (($g['name'] ?? '') === 'Beispiele') continue;
    foreach ($g['levels'] ?? [] as $l) $titel[(string) $l['pfad']] = ($g['name'] ?? '') . ' · ' . ($l['titel'] ?? $l['pfad']);
}

$summe = ['bloecke' => 0, 'zahnraeder' => 0, 'meter' => 0, 'sekunden' => 0];
$jeLevel = []; // pfad => [geschafft, silber, gold]
$kraenze = ['Schrauber' => 0, 'Programmierer' => 0, 'Robotik-Profi' => 0];
foreach ($pdo->query('SELECT statistik FROM niki_benutzer')->fetchAll(PDO::FETCH_COLUMN) as $roh) {
    $s = leseStatistik($roh);
    foreach ($summe as $f => $_) $summe[$f] += (int) ($s[$f] ?? 0);
    foreach (array_unique(array_filter($s['level'] ?? [], 'is_string')) as $p) {
        if (isset($titel[$p])) $jeLevel[$p][0] = ($jeLevel[$p][0] ?? 0) + 1;
    }
    $baender = 0;
    $gold = 0;
    foreach (is_array($s['lesezeichen'] ?? null) ? $s['lesezeichen'] : [] as $p => $z) {
        if (!isset($titel[$p]) || !is_array($z)) continue;
        if (($z['p'] ?? '') === 'gold') { $gold++; $baender++; $jeLevel[$p][2] = ($jeLevel[$p][2] ?? 0) + 1; }
        elseif (($z['p'] ?? '') === 'silber') { $baender++; $jeLevel[$p][1] = ($jeLevel[$p][1] ?? 0) + 1; }
    }
    // Rang wie in der App: Schrauber ab 10 Leveln mit Band, Programmierer ab 15 Gold, Robotik-Profi ab 30 Gold
    if ($gold >= 30) $kraenze['Robotik-Profi']++;
    elseif ($gold >= 15) $kraenze['Programmierer']++;
    elseif ($baender >= 10) $kraenze['Schrauber']++;
}
uasort($jeLevel, fn ($a, $b) => ($b[0] ?? 0) <=> ($a[0] ?? 0));
$top = array_slice($jeLevel, 0, 10, true);

// Größe der Datenbank (nur die Tabellen von Niki Neo)
$groesse = 0;
try {
    if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite') {
        $groesse = (int) $pdo->query('SELECT page_count * page_size FROM pragma_page_count(), pragma_page_size()')->fetchColumn();
    } else {
        $groesse = $zahl("SELECT COALESCE(SUM(data_length + index_length), 0) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE 'niki\\_%'");
    }
} catch (Throwable) {
    $groesse = 0;
}
$tag = date('Ymd');
$abgewiesen = werkstattWert('abgewiesen:' . $tag);
$ersetzt = werkstattWert('ersetzt');
$geloescht = werkstattWert('geloescht');

// ---------- Ausgabe ----------
$kachel = fn (string $wert, string $text): string => '<div class="zahl"><b>' . $e($wert) . '</b><span>' . $e($text) . '</span></div>';
$de = fn (int|float $n, int $nk = 0): string => number_format($n, $nk, ',', '.');

// Freigaben: je Option der Standard, veränderte sind markiert
$wertText = ['an' => 'an', 'aus' => 'aus', 'immer' => 'immer', 'lehrling' => 'ab Schrauber', 'geselle' => 'ab Programmierer', 'meister' => 'ab Robotik-Profi'];
$aktuell = freigaben();
$geaendert = 0;
$zeilen = '';
foreach (FREIGABEN as $name => [$standard, $werte, $titelF, $erklaerung]) {
    $anders = $aktuell[$name] !== $standard;
    if ($anders) $geaendert++;
    $wahl = '<select name="f[' . $e($name) . ']">';
    foreach ($werte as $w) $wahl .= '<option value="' . $e($w) . '"' . ($w === $aktuell[$name] ? ' selected' : '') . '>' . $e($wertText[$w] ?? $w) . '</option>';
    $wahl .= '</select>';
    $zeilen .= '<tr' . ($anders ? ' class="anders"' : '') . '><td><b>' . $e($titelF) . '</b><br><span class="klein">' . $e($erklaerung) . '</span></td><td>' . $wahl . '</td><td class="klein">Standard: ' . $e($wertText[$standard] ?? $standard) . ($anders ? '<br><b class="markiert">geändert</b>' : '') . '</td></tr>';
}
// Ordner: je ein Häkchen, Standard frei
foreach (ordnerNamen() as $n) {
    $zu = in_array($n, $aktuell['gesperrt'], true);
    if ($zu) $geaendert++;
    $zeilen .= '<tr' . ($zu ? ' class="anders"' : '') . '><td><b>Ordner „' . $e($n) . '“</b>' . ($n === 'Knobeln' ? '<br><span class="klein">Zusätzlich erst ab 15 Gold (Rang Programmierer).</span>' : '') . '</td><td><label><input type="checkbox" name="o[' . $e($n) . ']" value="1"' . ($zu ? '' : ' checked') . '> freigegeben</label></td><td class="klein">Standard: freigegeben' . ($zu ? '<br><b class="markiert">geändert</b>' : '') . '</td></tr>';
}
$anzahl = count(FREIGABEN) + count(ordnerNamen());
$html = '<section><h2>Freigaben</h2>' . $meldung . '<form method="post" action="' . $e($selbst) . '"><input type="hidden" name="freigaben" value="1"><input type="hidden" name="token" value="' . $e($_SESSION['werkstatt_token']) . '">'
    . '<table class="freigaben">' . $zeilen . '</table><p><button class="bestaetigen" data-frage="Die Freigaben gelten dann für alle Benutzer. Wirklich übernehmen?">Übernehmen</button> <button name="zuruecksetzen" value="1" class="zweit bestaetigen" data-frage="Alle Freigaben auf den Standard zurücksetzen?"' . ($geaendert ? '' : ' disabled') . '>Alle zurücksetzen</button>'
    . ' <span class="klein">' . ($geaendert ? $e($geaendert . ' von ' . $anzahl . ' geändert') : 'Alles steht auf dem Standard.') . '</span></p></form></section>'
    // doppelte Bestätigung: erster Klick fragt auf dem Knopf nach, der zweite öffnet eine Rückfrage
    . '<script>document.querySelectorAll("button.bestaetigen").forEach(function(k){var t=k.textContent,u;k.addEventListener("click",function(e){if(!k.classList.contains("nachfragen")){e.preventDefault();k.classList.add("nachfragen");k.textContent="Sicher? Noch einmal drücken";u=setTimeout(function(){k.classList.remove("nachfragen");k.textContent=t},5000);return}clearTimeout(u);if(!confirm(k.dataset.frage)){e.preventDefault();k.classList.remove("nachfragen");k.textContent=t}})});</script>';

$html .= '<section><h2>Benutzer</h2><div class="zahlen">'
    . $kachel($de($benutzer), 'Benutzer insgesamt') . $kachel($de($neuHeute), 'neu heute') . $kachel($de($neu7), 'neu in 7 Tagen')
    . $kachel($de($aktiv7), 'aktiv in 7 Tagen') . $kachel($de($aktiv30), 'aktiv in 30 Tagen') . $kachel($de($baldWeg), 'werden in 30 Tagen gelöscht')
    . $kachel($de($geloescht), 'vom Cronjob gelöscht (gesamt)') . '</div></section>';

$html .= '<section><h2>Die 10 meistgeschafften Level</h2><table><tr><th>Level</th><th class="r">geschafft</th><th class="r">Anteil</th><th class="r">Silber</th><th class="r">Gold</th></tr>';
foreach ($top as $p => $z) {
    $anteil = $benutzer ? ($z[0] ?? 0) / $benutzer * 100 : 0;
    $html .= '<tr><td>' . $e($titel[$p]) . '</td><td class="r">' . $de($z[0] ?? 0) . '</td><td class="r">' . $de($anteil) . ' %</td><td class="r">' . $de($z[1] ?? 0) . '</td><td class="r">' . $de($z[2] ?? 0) . '</td></tr>';
}
if (!$top) $html .= '<tr><td colspan="5" class="klein">Noch kein Level geschafft.</td></tr>';
$html .= '</table></section>';

$html .= '<section><h2>Rang</h2><div class="zahlen">';
foreach ($kraenze as $n => $k) $html .= $kachel($de($k), $n);
$html .= '</div></section>';

$html .= '<section><h2>Zusammen geschafft</h2><div class="zahlen">'
    . $kachel($de($summe['bloecke']), 'Blöcke gesetzt') . $kachel($de($summe['zahnraeder']), 'Zahnräder aufgesammelt')
    . $kachel($de($summe['meter'] / 1000, 1) . ' km', 'gefahren') . $kachel($de($summe['sekunden'] / 3600, 1) . ' h', 'gespielt') . '</div></section>';

$html .= '<section><h2>Gespeichertes</h2><div class="zahlen">'
    . $kachel($de($eigeneLevel), 'eigene Level') . $kachel($de($eigeneAnw), 'gespeicherte Anweisungen')
    . $kachel($groesse ? $de($groesse / 1048576, 2) . ' MB' : '–', 'Größe der Datenbank') . '</div></section>';

$html .= '<section><h2>Schutz</h2><div class="zahlen">'
    . $kachel($de($sperrenJetzt), 'Anmeldesperren gerade aktiv') . $kachel($de($abgewiesen), 'Neuanmeldungen heute abgewiesen')
    . $kachel($de($ersetzt), 'Namen ersetzt (gesamt)') . '</div></section>';

$html .= '<p class="klein">Stand ' . $e(date('d.m.Y H:i')) . ' · <a href="' . $e($selbst . '&ab=1') . '">abmelden</a></p>';
seite('Werkstatt', $html);
