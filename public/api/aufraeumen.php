<?php
// Täglicher Cronjob (in der Verwaltung des Webhostings anlegen): löscht Benutzer, die sich 6 Monate nicht angemeldet haben,
// samt ihrer Level, und alte Einträge der Anmeldesperre. Nur auf der Kommandozeile ausführbar,
// über das Web ist die Datei per .htaccess gesperrt.
declare(strict_types=1);
// Über das Web aufgerufen (dann gibt es eine Anfragemethode): ablehnen. Der Cronjob startet PHP ohne Webserver.
if (isset($_SERVER['REQUEST_METHOD'])) {
    http_response_code(403);
    exit;
}
require __DIR__ . '/lib.php';

$pdo = db();
$grenze = time() - SECHS_MONATE;
$s = $pdo->prepare('SELECT id FROM niki_benutzer WHERE zuletzt < ?');
$s->execute([$grenze]);
$ids = $s->fetchAll(PDO::FETCH_COLUMN);
foreach ($ids as $id) {
    $pdo->prepare('DELETE FROM niki_level WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_anweisungen WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_zuletzt WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_benutzer WHERE id = ?')->execute([$id]);
}
if ($ids) for ($i = 0; $i < count($ids); $i++) zaehleWerkstatt('geloescht');
// Lesezeichen „Gewicht“ abgeschafft: bei allen Benutzern aus der Statistik entfernen (danach findet der Lauf nichts mehr).
$bereinigt = 0;
foreach ($pdo->query('SELECT id, statistik FROM niki_benutzer')->fetchAll() as $b) {
    $alt = json_decode($b['statistik'] ?: '{}', true);
    if (!is_array($alt) || !is_array($alt['lesezeichen'] ?? null)) continue;
    $neu = entferneGewicht($alt);
    if ($neu === $alt) continue;
    $pdo->prepare('UPDATE niki_benutzer SET statistik = ? WHERE id = ?')->execute([json_encode($neu), $b['id']]);
    $bereinigt++;
}
if ($bereinigt) echo date('Y-m-d H:i') . ": Lesezeichen „Gewicht“ bei $bereinigt Benutzern entfernt.
";
// Sperren und gehashte IP-Zähler sind nach einer Stunde nicht mehr nötig.
$pdo->prepare('DELETE FROM niki_sperre WHERE zuletzt < ? AND bis < ?')->execute([time() - 3600, time()]);
echo date('Y-m-d H:i') . ': ' . count($ids) . " Benutzer nach 6 Monaten ohne Anmeldung gelöscht.\n";
