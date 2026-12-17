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

// Aufbau nach Vorschlag „W1 + W3“ (Fabian 03.11.): Kopf, Freigaben in Gruppen mit Änderungsleiste, Lernstand, Benutzer, Rang,
// Gespeichertes und Schutz. Nur der helle Stil, Linien #868fa1, Schatten nur unter der Änderungsleiste.
function seite(string $titel, string $inhalt, string $rechts = ''): never
{
    $logo = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="7" fill="#f2b632"/><rect x="6" y="8" width="20" height="16" rx="5" fill="#2f6fe0"/><circle cx="13" cy="16" r="2.4" fill="#fff"/><circle cx="20" cy="16" r="2.4" fill="#fff"/></svg>';
    echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">'
        . '<title>Werkstatt</title><style>'
        . ':root{--bg:#f4f6fa;--fl:#fff;--fl2:#eef1f6;--tx:#1d2733;--tx2:#5a6576;--li:#868fa1;--ak:#1f5fae;--ok:#2e8b3e;--warn:#a35f00;--warnbg:#fff6dc;--rot:#b3261e;--gold:#e8b52a;--silber:#c3cad6}'
        . '*{box-sizing:border-box}body{font:15px/1.45 system-ui,"Segoe UI",sans-serif;margin:0;background:var(--bg);color:var(--tx)}main{max-width:1000px;margin:0 auto;padding:18px 16px 30px}'
        . '.kopf{display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}.logo{display:flex;align-items:center;gap:6px;font-weight:800;font-size:20px}.logo svg{width:28px;height:28px}'
        . '.logo i{font-style:normal;background:#2f6fe0;color:#fff;border-radius:7px;padding:0 6px}.kopf h1{font-size:20px;margin:0;font-weight:600;color:var(--tx2)}'
        . '.kopf .rechts{margin-left:auto;display:flex;gap:10px;align-items:center;font-size:13px;color:var(--tx2)}'
        . 'section{background:var(--fl);border-radius:12px;box-shadow:inset 0 0 0 1px var(--li);padding:14px 16px;margin-bottom:14px}'
        . 'h2{font-size:16px;margin:0 0 10px;display:flex;align-items:center;gap:8px}h2 .klein{font-weight:400}h2 .rechts{margin-left:auto}.klein{font-size:13px;color:var(--tx2)}'
        . '.knopf{font:inherit;font-weight:600;padding:8px 14px;border-radius:8px;border:0;background:var(--ak);color:#fff;cursor:pointer;text-decoration:none;display:inline-block}'
        . '.knopf.zweit{background:transparent;color:var(--ak);box-shadow:inset 0 0 0 1px var(--li)}.knopf.nachfragen{background:var(--rot);color:#fff;box-shadow:none}'
        . '.kopf .knopf{font-size:13px;padding:6px 12px}'
        . 'input[type=password]{font:inherit;padding:8px 10px;border-radius:8px;border:1px solid var(--li)}code{background:var(--fl2);padding:2px 5px;border-radius:5px;word-break:break-all}'
        . '.fehler{color:var(--rot)}.ok{color:var(--ok)}'
        // Freigaben
        . '.gruppen{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.gruppe h3,.ordner-titel{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--tx2);margin:0 0 6px}'
        . '.ordner-titel{margin:14px 0 6px}'
        . '.zeile{display:flex;align-items:center;gap:10px;min-height:38px;padding:4px 8px;border-radius:8px;font-weight:600}.zeile .t{flex:1;min-width:0}'
        . '.zeile .std{display:none;font-size:12px;color:var(--warn);font-weight:600}.zeile.anders{background:var(--warnbg)}.zeile.anders .std{display:inline}'
        . '.wahl{font:inherit;font-size:14px;padding:4px 6px;border-radius:8px;border:0;box-shadow:inset 0 0 0 1px var(--li);background:var(--fl);color:var(--tx)}'
        // Schalter wie in den Einstellungen der App
        . '.schalter{position:relative;display:inline-block;flex:none;width:40px;height:22px;cursor:pointer}.schalter input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}'
        . '.schalter span{position:absolute;inset:0;border-radius:11px;background:var(--li);pointer-events:none}.schalter span::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff}'
        . '.schalter input:checked+span{background:var(--ok)}.schalter input:checked+span::after{left:21px}.schalter input:focus-visible+span{outline:2px solid var(--ak);outline-offset:2px}'
        // Ordner als Knöpfe
        . '.ordner{display:flex;flex-wrap:wrap;gap:8px}.chip{position:relative;cursor:pointer}.chip input{position:absolute;opacity:0;width:0;height:0}'
        . '.chip span{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:8px;box-shadow:inset 0 0 0 1px var(--li);font-weight:600;font-size:14px;background:var(--fl);color:var(--tx2)}'
        . '.chip input:checked+span{background:var(--ok);color:#fff;box-shadow:none}.chip input:checked+span::before{content:"✓"}.chip small{font-weight:400;font-size:13px}'
        . '.chip input:focus-visible+span{outline:2px solid var(--ak);outline-offset:2px}'
        // Änderungsleiste
        . '.leiste{position:sticky;bottom:8px;z-index:2;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 16px;background:var(--fl);box-shadow:inset 0 0 0 1px var(--warn),0 10px 28px rgba(20,40,80,.22);border-radius:12px;margin:-4px 0 14px}'
        . '.leiste[hidden]{display:none}.leiste b{color:var(--warn)}.leiste .klein{flex:1;min-width:160px}.knopf[hidden]{display:none}'
        // Kacheln und Spalten
        . '.zahlen{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}.zahl{background:var(--fl2);border-radius:8px;padding:8px 10px}'
        . '.zahl b{display:block;font-size:22px}.zahl span{font-size:13px;color:var(--tx2)}'
        . '.zwei{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}.zwei section{margin:0}'
        . '.streifen{display:flex;height:26px;border-radius:6px;overflow:hidden;background:var(--fl2);margin:4px 0 6px}.streifen i{display:block;height:100%}'
        . '.legende{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--tx2)}.legende span[style]::before{content:"";display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;background:var(--f);box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}'
        . '.streifen-name{font-size:13px;font-weight:600;color:var(--tx2);margin-top:10px}h2+.streifen-name{margin-top:0}'
        . '.liste{display:grid;grid-template-columns:1fr auto;gap:6px 16px}.liste b{text-align:right}'
        . '.spalten .stapel{flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%}.spalten .stapel i{flex:none;min-height:0;border-radius:0}'
        . '.spalten .stapel i.gast{background:#9fc1ee;border-radius:2px 2px 0 0}.spalten .stapel i.angem{background:var(--ak)}'
        // Lernstand
        . '.legende{display:flex;gap:14px;font-size:13px;color:var(--tx2);margin-bottom:6px}.legende i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px}'
        . '.balken{display:grid;grid-template-columns:90px 1fr 46px;align-items:center;gap:8px;margin:5px 0;font-size:14px}'
        . '.bar{height:14px;border-radius:8px;background:var(--fl2);box-shadow:inset 0 0 0 1px var(--li);display:flex;overflow:hidden}.bar i{display:block;height:100%}'
        . '.g{background:var(--gold)}.s{background:var(--silber)}.x{background:var(--ok)}'
        . 'table{border-collapse:collapse;width:100%;font-size:14px}th{text-align:left;color:var(--tx2);font-weight:600;padding:4px 6px}.stolper td{padding:5px 6px;border-bottom:1px solid var(--li)}'
        . 'td.r,th.r{text-align:right}.rot{color:var(--rot);font-weight:700}p.unter{margin:-4px 0 8px}'
        . '.spalten{display:flex;align-items:flex-end;gap:3px;height:90px;padding-top:6px}.spalten i{flex:1;background:var(--ak);border-radius:2px 2px 0 0;min-height:2px}'
        . '.achse{display:flex;justify-content:space-between;margin:4px 0 0}'
        . '.neu{font-size:11px;font-weight:700;color:var(--ak);box-shadow:inset 0 0 0 1px var(--ak);border-radius:4px;padding:0 5px}'
        . '@media (max-width:760px){.gruppen,.zwei{grid-template-columns:1fr}}'
        . '</style></head><body><main><div class="kopf"><span class="logo">' . $logo . 'Niki <i>Neo</i></span><h1>' . $titel . '</h1>'
        . ($rechts ? '<div class="rechts">' . $rechts . '</div>' : '') . '</div>' . $inhalt . '</main></body></html>';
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
    seite('Passwort festlegen', '<section><p>Noch ist kein Passwort eingerichtet. Wähle eines (mindestens 10 Zeichen). Gespeichert wird hier nichts, du bekommst nur die Zeile für <code>config.php</code>.</p>'
        . '<form method="post" action="' . $e($selbst) . '"><input type="password" name="passwort" autocomplete="new-password" required minlength="10"> <button class="knopf">Zeile erzeugen</button></form>' . $ausgabe . '</section>');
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
    seite('Werkstatt', '<section><form method="post" action="' . $e($selbst) . '"><input type="password" name="passwort" autocomplete="current-password" required> <button class="knopf">Anmelden</button></form>'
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
$neu7 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE angelegt >= ?', [$jetzt - 7 * 86400]);
$neu30 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE angelegt >= ?', [$jetzt - 30 * 86400]);
$aktiv7 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt >= ?', [$jetzt - 7 * 86400]);
$aktiv30 = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt >= ?', [$jetzt - 30 * 86400]);
$baldWeg = $zahl('SELECT COUNT(*) FROM niki_benutzer WHERE zuletzt < ?', [$jetzt - SECHS_MONATE + 30 * 86400]);
$eigeneLevel = $zahl('SELECT COUNT(*) FROM niki_level');
$eigeneAnw = $zahl('SELECT COUNT(*) FROM niki_anweisungen');
$sperrenJetzt = $zahl("SELECT COUNT(*) FROM niki_sperre WHERE bis > ? AND (schluessel LIKE 'geraet:%' OR schluessel LIKE 'ip:%')", [$jetzt]);

// Vorgegebene Level (ohne Beispiele) mit Ordner und Titel
$titel = [];
$ordnerVon = [];
$jeOrdner = []; // Ordner => Anzahl Level
$index = json_decode((string) @file_get_contents(__DIR__ . '/../levels/index.json'), true);
foreach (is_array($index['gruppen'] ?? null) ? $index['gruppen'] : [] as $g) {
    $o = (string) ($g['name'] ?? '');
    if ($o === 'Beispiele') continue;
    foreach ($g['levels'] ?? [] as $l) {
        $p = (string) $l['pfad'];
        $titel[$p] = $o . ' · ' . ($l['titel'] ?? $p);
        $ordnerVon[$p] = $o;
        $jeOrdner[$o] = ($jeOrdner[$o] ?? 0) + 1;
    }
}

// Je Ordner: geschafft, Silber, Gold über alle Benutzer; je Level: begonnen und geschafft; Rang
$stand = []; // Ordner => [geschafft, silber, gold]
$jeLevel = []; // pfad => [begonnen, geschafft]
$kraenze = ['Schrauber' => 0, 'Programmierer' => 0, 'Robotik-Profi' => 0];
foreach ($pdo->query('SELECT statistik FROM niki_benutzer')->fetchAll(PDO::FETCH_COLUMN) as $roh) {
    $s = leseStatistik($roh);
    $lz = is_array($s['lesezeichen'] ?? null) ? $s['lesezeichen'] : [];
    $geschafft = array_fill_keys(array_filter($s['level'] ?? [], fn ($p) => is_string($p) && isset($titel[$p])), true);
    foreach ($lz as $p => $z) if (isset($titel[$p]) && is_array($z) && (!empty($z['g']) || isset($z['p']))) $geschafft[$p] = true;
    foreach (array_keys($geschafft) as $p) {
        $stand[$ordnerVon[$p]][0] = ($stand[$ordnerVon[$p]][0] ?? 0) + 1;
        $jeLevel[$p][1] = ($jeLevel[$p][1] ?? 0) + 1;
    }
    // begonnen: geöffnet oder geschafft (wer ein Level geschafft hat, hat es auch begonnen)
    $begonnen = $geschafft + array_fill_keys(array_filter(is_array($s['begonnen'] ?? null) ? $s['begonnen'] : [], fn ($p) => is_string($p) && isset($titel[$p])), true);
    foreach (array_keys($begonnen) as $p) $jeLevel[$p][0] = ($jeLevel[$p][0] ?? 0) + 1;
    $baender = 0;
    $gold = 0;
    foreach ($lz as $p => $z) {
        if (!isset($titel[$p]) || !is_array($z)) continue;
        if (($z['p'] ?? '') === 'gold') { $gold++; $baender++; $stand[$ordnerVon[$p]][2] = ($stand[$ordnerVon[$p]][2] ?? 0) + 1; }
        elseif (($z['p'] ?? '') === 'silber') { $baender++; $stand[$ordnerVon[$p]][1] = ($stand[$ordnerVon[$p]][1] ?? 0) + 1; }
    }
    // Rang wie in der App: Schrauber ab 10 Leveln mit Band, Programmierer ab 15 Gold, Robotik-Profi ab 30 Gold
    if ($gold >= 30) $kraenze['Robotik-Profi']++;
    elseif ($gold >= 15) $kraenze['Programmierer']++;
    elseif ($baender >= 10) $kraenze['Schrauber']++;
}
// Stolperstellen: oft begonnen (mindestens 5), selten geschafft; die 5 mit dem kleinsten Anteil
$stolper = array_filter($jeLevel, fn ($z) => ($z[0] ?? 0) >= 5);
uasort($stolper, fn ($a, $b) => (($a[1] ?? 0) / $a[0]) <=> (($b[1] ?? 0) / $b[0]) ?: $b[0] <=> $a[0]);
$stolper = array_slice($stolper, 0, 5, true);

// Aktive Benutzer je Tag, die letzten 30 Tage
$tage = [];
for ($i = 29; $i >= 0; $i--) {
    $t = strtotime("-$i days", strtotime('today'));
    $tage[] = [$t, werkstattWert('aktiv:' . date('Ymd', $t)), werkstattWert('gast:' . date('Ymd', $t))];
}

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
$abgewiesen = werkstattWert('abgewiesen:' . date('Ymd'));
$ersetzt = werkstattWert('ersetzt');

// ---------- Ausgabe ----------
$kachel = fn (string $wert, string $text): string => '<div class="zahl"><b>' . $e($wert) . '</b><span>' . $e($text) . '</span></div>';
$de = fn (int|float $n, int $nk = 0): string => number_format($n, $nk, ',', '.');
$neu = '<span class="neu">NEU</span>';

// Freigaben in drei Gruppen (W1): Schalter wie in den Einstellungen der App, die Urkunde als Auswahl
$wertText = ['an' => 'an', 'aus' => 'aus', 'immer' => 'immer', 'lehrling' => 'ab Schrauber', 'geselle' => 'ab Programmierer', 'meister' => 'ab Robotik-Profi'];
$aktuell = freigaben();
$GRUPPEN = ['Spielen' => ['zeitspiel', 'tipps', 'kurzschrift'], 'Belohnung' => ['stufen', 'urkunde'], 'Benutzer' => ['anmeldung', 'hochladen']];
$spalten = '';
foreach ($GRUPPEN as $gruppe => $namen) {
    $spalten .= '<div class="gruppe"><h3>' . $e($gruppe) . '</h3>';
    foreach ($namen as $name) {
        [$standard, $werte, $titelF, $erklaerung] = FREIGABEN[$name];
        $wert = $aktuell[$name];
        if ($werte === ['an', 'aus']) {
            $feld = '<input type="hidden" name="f[' . $e($name) . ']" value="aus"><label class="schalter"><input type="checkbox" name="f[' . $e($name) . ']" value="an"' . ($wert === 'an' ? ' checked' : '') . ' aria-label="' . $e($titelF) . '"><span></span></label>';
        } else {
            $feld = '<select class="wahl" name="f[' . $e($name) . ']" aria-label="' . $e($titelF) . '">';
            foreach ($werte as $w) $feld .= '<option value="' . $e($w) . '"' . ($w === $wert ? ' selected' : '') . '>' . $e($wertText[$w] ?? $w) . '</option>';
            $feld .= '</select>';
        }
        $spalten .= '<div class="zeile" data-standard="' . $e($standard) . '" data-titel="' . $e($titelF) . '" title="' . $e($erklaerung) . '"><span class="t">' . $e($titelF) . '</span>'
            . '<span class="std">Standard: ' . $e($wertText[$standard] ?? $standard) . '</span>' . $feld . '</div>';
    }
    $spalten .= '</div>';
}
// Ordner als Knöpfe: frei grün mit Haken, gesperrt weiß umrandet
$ordner = '';
foreach (ordnerNamen() as $n) {
    $zu = in_array($n, $aktuell['gesperrt'], true);
    $ordner .= '<label class="chip" data-titel="' . $e($n) . '"><input type="checkbox" name="o[' . $e($n) . ']" value="1"' . ($zu ? '' : ' checked') . '><span>' . $e($n)
        . ($n === 'Knobeln' ? ' <small>ab 15 Gold</small>' : '') . '</span></label>';
}
$html = '<form method="post" action="' . $e($selbst) . '" id="freigaben"><input type="hidden" name="freigaben" value="1"><input type="hidden" name="token" value="' . $e($_SESSION['werkstatt_token']) . '">'
    . '<section><h2>Freigaben <span class="klein">gelten für alle Benutzer</span></h2>' . $meldung . '<div class="gruppen">' . $spalten . '</div>'
    . '<h3 class="ordner-titel">Ordner</h3><div class="ordner">' . $ordner . '</div></section>'
    // Änderungsleiste: nur bei Änderungen (oder wenn gespeicherte Werte vom Standard abweichen)
    . '<div class="leiste" hidden><b id="anzahl"></b><span class="klein" id="was"></span>'
    . '<button class="knopf bestaetigen" id="uebernehmen" data-frage="Die Freigaben gelten dann für alle Benutzer. Wirklich übernehmen?">Übernehmen</button>'
    . '<button type="button" class="knopf zweit" id="verwerfen">Verwerfen</button>'
    . '<button name="zuruecksetzen" value="1" class="knopf zweit bestaetigen" id="zuruecksetzen" data-frage="Alle Freigaben auf den Standard zurücksetzen?">Alle zurücksetzen</button></div></form>'
    . '<script>(function(){var f=document.getElementById("freigaben"),leiste=f.querySelector(".leiste");'
    // Zustand einer Zeile: Wert jetzt, gespeicherter Wert (beim Laden) und Standard
    . 'function wert(z){var c=z.querySelector("input[type=checkbox]");if(c)return z.classList.contains("chip")?(c.checked?"frei":"gesperrt"):(c.checked?"an":"aus");var s=z.querySelector("select");return s.value}'
    . 'function text(z){var s=z.querySelector("select");return s?s.options[s.selectedIndex].text:wert(z)}'
    . 'var zeilen=[].slice.call(f.querySelectorAll(".zeile,.chip"));zeilen.forEach(function(z){z.dataset.gespeichert=wert(z);if(z.classList.contains("chip"))z.dataset.standard="frei"});'
    . 'function neu(){var aend=[],abw=0;zeilen.forEach(function(z){var w=wert(z),anders=w!==z.dataset.standard;z.classList.toggle("anders",anders);if(anders)abw++;'
    . 'if(w!==z.dataset.gespeichert)aend.push(z.classList.contains("chip")?"Ordner "+z.dataset.titel+" "+w:z.dataset.titel+" "+text(z))});'
    . 'document.getElementById("anzahl").textContent=aend.length?(aend.length===1?"1 Änderung":aend.length+" Änderungen"):"Gespeichert";'
    . 'document.getElementById("was").textContent=aend.length?aend.join(", "):abw+" von "+zeilen.length+" weichen vom Standard ab";'
    . 'document.getElementById("uebernehmen").hidden=document.getElementById("verwerfen").hidden=!aend.length;'
    . 'leiste.hidden=!aend.length&&!abw}'
    . 'f.addEventListener("change",neu);document.getElementById("verwerfen").addEventListener("click",function(){f.reset();neu()});neu();'
    // doppelte Bestätigung: erster Klick fragt auf dem Knopf nach, der zweite öffnet eine Rückfrage
    . 'f.querySelectorAll("button.bestaetigen").forEach(function(k){var t=k.textContent,u;k.addEventListener("click",function(e){if(!k.classList.contains("nachfragen")){e.preventDefault();k.classList.add("nachfragen");k.textContent="Sicher? Noch einmal drücken";u=setTimeout(function(){k.classList.remove("nachfragen");k.textContent=t},5000);return}clearTimeout(u);if(!confirm(k.dataset.frage)){e.preventDefault();k.classList.remove("nachfragen");k.textContent=t}})})})();</script>';

// Wie weit sind alle? Anteil aller Level eines Ordners, die die Benutzer geschafft haben, gestapelt Gold, Silber, geschafft
$balken = '';
foreach ($jeOrdner as $o => $anzahlLevel) {
    $moeglich = max(1, $benutzer * $anzahlLevel);
    [$g, $s, $gd] = [($stand[$o][0] ?? 0) / $moeglich * 100, ($stand[$o][1] ?? 0) / $moeglich * 100, ($stand[$o][2] ?? 0) / $moeglich * 100];
    $balken .= '<div class="balken"><b>' . $e($o) . '</b><span class="bar" title="' . $e($de($gd) . ' % Gold, ' . $de($s) . ' % Silber, ' . $de($g) . ' % geschafft') . '">'
        . '<i class="g" style="width:' . round($gd, 1) . '%"></i><i class="s" style="width:' . round($s, 1) . '%"></i><i class="x" style="width:' . round(max(0, $g - $gd - $s), 1) . '%"></i></span><span class="klein">' . $de($g) . ' %</span></div>';
}
$stolperZeilen = '';
foreach ($stolper as $p => $z) {
    $rot = ($z[1] ?? 0) < $z[0] / 2;
    $stolperZeilen .= '<tr><td>' . $e($titel[$p]) . '</td><td class="r">' . $de($z[0]) . '</td><td class="r' . ($rot ? ' rot' : '') . '">' . $de($z[1] ?? 0) . '</td></tr>';
}
if (!$stolperZeilen) $stolperZeilen = '<tr><td colspan="3" class="klein">Noch zu wenig Daten: ein Level erscheint hier, sobald es mindestens 5 Benutzer begonnen haben.</td></tr>';
$html .= '<div class="zwei"><section><h2>Wie weit sind alle? <span class="klein">Anteil der Benutzer</span></h2>'
    . '<div class="legende"><span><i class="x"></i>geschafft</span><span><i class="s"></i>Silber</span><span><i class="g"></i>Gold</span></div>' . $balken . '</section>'
    . '<section><h2>Stolperstellen ' . $neu . '</h2><p class="klein unter">Oft begonnen, selten geschafft</p><table class="stolper"><tr><th>Level</th><th class="r">begonnen</th><th class="r">geschafft</th></tr>' . $stolperZeilen . '</table></section></div>';

// Besucher je Tag (Fabian 17.12., V1): ein gestapelter Balken je Tag, unten angemeldet, oben Gäste
$max = max(1, ...array_map(fn ($x) => $x[1] + $x[2], $tage));
$saeulen = '';
foreach ($tage as [$t, $n, $g]) $saeulen .= '<span class="stapel" title="' . $e(date('d.m.', $t) . ': ' . $n . ' angemeldet, ' . $g . ' Gäste') . '">'
    . '<i class="gast" style="height:' . round($g / $max * 100, 1) . '%"></i><i class="angem" style="height:' . round($n / $max * 100, 1) . '%"></i></span>';
$html .= '<section><h2>Besucher je Tag ' . $neu . '<span class="klein rechts">Gäste einmal je Browser-Sitzung, letzte 30 Tage</span></h2><div class="spalten">' . $saeulen . '</div>'
    . '<p class="klein achse"><span>' . $e(date('d.m.', $tage[0][0])) . '</span><span>höchstens ' . $de(array_sum(array_map(fn ($x) => $x[1] + $x[2], $tage)) ? $max : 0) . ' am Tag</span><span>heute</span></p>'
    . '<div class="legende"><span style="--f:var(--ak)">angemeldet</span><span style="--f:#9fc1ee">Gäste</span></div></section>';
$gaeste7 = array_sum(array_column(array_slice($tage, -7), 2));
$gaeste30 = array_sum(array_column($tage, 2));
// Anmelde-Quote (Fabian 09.12.): Anteil angemeldeter an allen Besuchern der letzten 30 Tage
$angem30 = array_sum(array_column($tage, 1));
$quote = $angem30 + $gaeste30 ? round($angem30 / ($angem30 + $gaeste30) * 100) . ' %' : '–';
// V1 (Fabian 09.12.): Gerät, Darstellung und Rang als Streifen; Benutzer, Gespeichertes und Schutz als kurze Listen
$zaehle = function (string $art, array $werte) use ($tage): array {
    $n = [];
    foreach ($werte as $w) { $n[$w] = 0; foreach ($tage as [$t]) $n[$w] += werkstattWert($art . ':' . $w . ':' . date('Ymd', $t)); }
    return $n;
};
/** Streifen: [Name => [Anzahl, Farbe]], Legende mit Prozent oder Anzahl */
$streifen = function (array $teile, bool $prozent) use ($e, $de): string {
    $summe = array_sum(array_column($teile, 0));
    $balken = $legende = '';
    foreach ($teile as $name => [$n, $farbe]) {
        $p = $summe ? $n / $summe * 100 : 0;
        if ($p > 0) $balken .= '<i style="width:' . round($p, 2) . '%;background:' . $farbe . '" title="' . $e($name . ': ' . $de($n)) . '"></i>';
        $legende .= '<span style="--f:' . $farbe . '">' . $e($name) . ' ' . ($prozent ? ($summe ? round($p) . ' %' : '–') : $de($n)) . '</span>';
    }
    return '<div class="streifen">' . $balken . '</div><div class="legende">' . $legende . '</div>';
};
$art = $zaehle('art', ['pc', 'tablet']);
$thema = $zaehle('thema', ['hell', 'dunkel', 'kontrast']);
$sterne = $zaehle('stern', ['AB2', 'AB3', 'AB4', 'AB5', 'Labyrinth', 'Knobeln']);
$figur = $zaehle('figur', ['0', '1', '2', '3', '4', '5']);
$liste = function (array $zeilen) use ($e): string {
    $h = '<div class="liste">';
    foreach ($zeilen as [$text, $wert]) $h .= '<span>' . $e($text) . '</span><b>' . $e($wert) . '</b>';
    return $h . '</div>';
};

$html .= '<div class="zwei"><section><h2>Gerät und Darstellung ' . $neu . '<span class="klein rechts">Anteil der Sitzungen, letzte 30 Tage</span></h2>'
    . '<div class="streifen-name">Gerät</div>' . $streifen(['PC' => [$art['pc'], '#2f6fd6'], 'Tablet' => [$art['tablet'], '#7fb0f5']], true)
    . '<div class="streifen-name">Darstellung</div>' . $streifen(['Hell' => [$thema['hell'], '#d7dde8'], 'Dunkel' => [$thema['dunkel'], '#34405c'], 'Kontrast' => [$thema['kontrast'], '#0000aa']], true)
    . '<div class="streifen-name">Figur <span class="klein">(nur wer selbst gewählt hat)</span></div>' . $streifen(['Niki' => [$figur['0'], '#3a7bf0'], 'Nova' => [$figur['1'], '#2cc4c0'], 'Flitz' => [$figur['2'], '#ff6a55'], 'Mimi' => [$figur['3'], '#ffab4d'], 'Lilly' => [$figur['4'], '#b48cf0'], 'Rosi' => [$figur['5'], '#ff8cc0']], true)
    . '</section><section><h2>Rang</h2>'
    . $streifen(['Schrauber' => [$kraenze['Schrauber'], '#a3adbb'], 'Programmierer' => [$kraenze['Programmierer'], '#d39a12'], 'Robotik-Profi' => [$kraenze['Robotik-Profi'], '#2e9e4a']], false)
    . '<div class="streifen-name">Geheime Steine gefunden <span class="klein">(letzte 30 Tage)</span></div>' . $liste([['AB2', $de($sterne['AB2'])], ['AB3', $de($sterne['AB3'])], ['AB4', $de($sterne['AB4'])], ['AB5', $de($sterne['AB5'])], ['Labyrinth', $de($sterne['Labyrinth'])], ['Knobeln', $de($sterne['Knobeln'])], ['zusammen', $de(array_sum($sterne))]])
    . '</section></div>';

$html .= '<div class="zwei"><section><h2>Benutzer</h2>' . $liste([
    ['Benutzer', $de($benutzer)],
    ['neu in 7 / 30 Tagen', $de($neu7) . ' / ' . $de($neu30)],
    ['aktiv in 7 / 30 Tagen', $de($aktiv7) . ' / ' . $de($aktiv30)],
    ['Gäste in 7 / 30 Tagen', $de($gaeste7) . ' / ' . $de($gaeste30)],
    ['angemeldet (30 Tage)', $quote],
    ['werden bald gelöscht', $de($baldWeg)],
]) . '</section><section><h2>Gespeichertes und Schutz</h2>' . $liste([
    ['eigene Level / gespeicherte Anweisungen', $de($eigeneLevel) . ' / ' . $de($eigeneAnw)],
    ['Größe der Datenbank', $groesse ? $de($groesse / 1048576, 2) . ' MB' : '–'],
    ['Anmeldesperren gerade aktiv', $de($sperrenJetzt)],
    ['Neuanmeldungen heute abgewiesen', $de($abgewiesen)],
    ['Namen ersetzt (gesamt)', $de($ersetzt)],
]) . '</section></div>';

seite('Werkstatt', $html, '<span>Stand ' . $e(date('d.m.Y H:i')) . '</span><a class="knopf zweit" href="' . $e($selbst . '&ab=1') . '">Abmelden</a>');
