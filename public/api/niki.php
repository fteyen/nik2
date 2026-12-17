<?php
// Schnittstelle von Niki Neo: ein Aufruf pro Aktion, immer POST mit JSON {"aktion": "...", ...}.
declare(strict_types=1);
require __DIR__ . '/lib.php';

starteSitzung();
$a = anfrage();
$aktion = is_string($a['aktion'] ?? null) ? $a['aktion'] : '';
$pdo = db();

switch ($aktion) {
    case 'ich': {
        $b = angemeldet();
        // Gäste (Fabian 09.12., Variante 1): nur ein Tageszähler „+1 Gast“, ohne IP, ohne Cookie, ohne Kennung.
        // Die App schickt gast=true höchstens einmal je Browser-Sitzung.
        if (($a['gast'] ?? false) === true && werkstattWert('sitzung:' . date('Ymd')) < 100000) {
            $tag = date('Ymd');
            zaehleWerkstatt('sitzung:' . $tag, 40);
            if (!$b) zaehleWerkstatt('gast:' . $tag, 40);
            // Gerät und Darstellung (Fabian 09.12.): nur grobe Anteile, feste Werte, ohne Kennung
            if (in_array($a['art'] ?? '', ['tablet', 'pc'], true)) zaehleWerkstatt('art:' . $a['art'] . ':' . $tag, 40);
            if (in_array($a['thema'] ?? '', ['hell', 'dunkel', 'kontrast'], true)) zaehleWerkstatt('thema:' . $a['thema'] . ':' . $tag, 40);
            // gewählte Figur (Fabian 17.12.): Nummer 0–5 wie FIGUREN in view.ts
            if (in_array($a['figur'] ?? '', ['0', '1', '2', '3', '4', '5'], true)) zaehleWerkstatt('figur:' . $a['figur'] . ':' . $tag, 40);
        }
        if (!$b) antworte(['ok' => true, 'angemeldet' => false]);
        antworte(['ok' => true, 'angemeldet' => true] + daten($b));
    }

    case 'stern': {
        // geheimer Stein gefunden (Fabian 17.12.): nur ein Tageszähler je AB-Ordner, ohne Kennung
        $o = (string) ($a['ordner'] ?? '');
        if (in_array($o, ['AB2', 'AB3', 'AB4', 'AB5', 'Labyrinth', 'Knobeln'], true) && werkstattWert('stern:' . $o . ':' . date('Ymd')) < 10000) zaehleWerkstatt('stern:' . $o . ':' . date('Ymd'), 40);
        antworte(['ok' => true]);
    }

    case 'text_pruefen': {
        // Eingabeprüfung für beliebige Textfelder (Namen von Leveln, Anweisungen …), nichts wird gespeichert
        $t = mb_substr(trim(ohneUnsichtbare((string) ($a['text'] ?? ''))), 0, 200, 'UTF-8');
        antworte(['ok' => true, 'text' => ersetzeWoerter($t)]);
    }

    case 'vorname_pruefen': {
        // für die Urkunde ohne Anmeldung: dieselbe Eingabeprüfung wie beim Anlegen, nichts wird gespeichert
        $vorname = sauberVorname((string) ($a['vorname'] ?? ''), false);
        if ($vorname === null) antworte(['ok' => false, 'fehler' => 'Bitte nur Buchstaben verwenden (mindestens 2, höchstens 30).']);
        antworte(['ok' => true, 'vorname' => $vorname]);
    }

    case 'freigaben': {
        antworte(['ok' => true, 'freigaben' => freigaben()]);
    }

    case 'anlegen': {
        if (freigaben()['anmeldung'] === 'aus') antworte(['ok' => false, 'fehler' => 'Neue Benutzer können gerade nicht angelegt werden. Anmelden mit einem vorhandenen Benutzernamen geht weiter.']);
        // Einwilligung (Fabian 05.11.): ohne Häkchen kein neuer Benutzer
        if (($a['einwilligung'] ?? false) !== true) antworte(['ok' => false, 'fehler' => 'Bitte setze zuerst das Häkchen, dass deine Daten gespeichert werden dürfen.']);
        $vorname = sauberVorname((string) ($a['vorname'] ?? ''));
        if ($vorname === null) antworte(['ok' => false, 'fehler' => 'Bitte nur Buchstaben verwenden (mindestens 2, höchstens 30).']);
        // Bremse: höchstens 60 neue Benutzer pro Stunde und IP (eine ganze Schule teilt sich oft eine IP).
        $ip = 'anlegen:' . ipSchluessel();
        if (gesperrt($ip) > 0) antworte(['ok' => false, 'fehler' => 'Gerade wurden sehr viele Benutzer angelegt. Versuche es später noch einmal.']);
        // je Gerät: höchstens 1 neuer Benutzer pro Minute und 5 am Tag
        $geraete = anlegeSchluessel($a['geraet'] ?? null);
        $grund = anlegenGesperrt($geraete);
        if ($grund !== null) {
            zaehleWerkstatt('abgewiesen:' . date('Ymd'), 8);
            antworte(['ok' => false, 'fehler' => $grund]);
        }
        zaehleFehler($ip, 60, [3600]);
        $anfang = namensanfang($vorname);
        $name = '';
        for ($i = 0; $i < 20; $i++) {
            $versuch = $anfang . str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
            $s = $pdo->prepare('SELECT 1 FROM niki_benutzer WHERE name = ?');
            $s->execute([$versuch]);
            if (!$s->fetchColumn()) { $name = $versuch; break; }
        }
        if ($name === '') antworte(['ok' => false, 'fehler' => 'Es konnte kein freier Benutzername gefunden werden.'], 500);
        $jetzt = time();
        $pdo->prepare('INSERT INTO niki_benutzer (name, vorname, angelegt, zuletzt, statistik, anweisungen) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$name, $vorname, $jetzt, $jetzt, json_encode(['einwilligung' => $jetzt] + STATISTIK_LEER), '{}']);
        $neueId = (int) $pdo->lastInsertId(); // vor zaehleAnlegen: danach gehört lastInsertId zur Sperr-Tabelle
        zaehleAnlegen($geraete);
        session_regenerate_id(true);
        $_SESSION['benutzer'] = $neueId;
        antworte(['ok' => true, 'neu' => true] + daten(angemeldet()));
    }

    case 'anmelden': {
        $geraet = geraetSchluessel($a['geraet'] ?? null);
        $ip = ipSchluessel();
        $rest = max(gesperrt($geraet), gesperrt($ip));
        if ($rest > 0) antworte(['ok' => false, 'gesperrt' => $rest, 'fehler' => 'Die Anmeldung ist kurz gesperrt.']);
        $name = strtolower(trim((string) ($a['name'] ?? '')));
        $b = null;
        if (preg_match('/^[a-z]{3}[0-9]{6}$/', $name)) {
            $s = $pdo->prepare('SELECT * FROM niki_benutzer WHERE name = ?');
            $s->execute([$name]);
            $b = $s->fetch() ?: null;
        }
        if (!$b) {
            $sperre = zaehleFehler($geraet, 3, SPERRSTUFEN);
            $sperre = max($sperre, zaehleFehler($ip, 30, [60, 300]));
            antworte(['ok' => false, 'gesperrt' => $sperre, 'fehler' => 'Diesen Benutzernamen gibt es nicht.']);
        }
        loescheSperre($geraet);
        $vorher = (int) $b['zuletzt'];
        $pdo->prepare('UPDATE niki_benutzer SET zuletzt = ?, statistik = ? WHERE id = ?')
            ->execute([time(), json_encode(merkeAktivHeute(leseStatistik($b['statistik'])), JSON_UNESCAPED_UNICODE), $b['id']]);
        session_regenerate_id(true);
        $_SESSION['benutzer'] = (int) $b['id'];
        antworte(['ok' => true, 'vorher' => $vorher] + daten(angemeldet()));
    }

    case 'abmelden': {
        $_SESSION = [];
        session_destroy();
        antworte(['ok' => true]);
    }

    case 'speichern': {
        // Statistik als Zuwachs seit dem letzten Speichern, eigene Anweisungen als ganze Sammlung.
        $b = brauchtAnmeldung();
        $statistik = merkeAktivHeute(addiereStatistik(leseStatistik($b['statistik']), $a['statistik'] ?? null));
        $z = $a['zuletzt'] ?? null;
        if (is_array($z) && is_string($z['pfad'] ?? null)) $statistik = merkeBegonnen($statistik, $z['pfad']);
        $anweisungen = $b['anweisungen'];
        if (array_key_exists('anweisungen', $a)) {
            $neu = $a['anweisungen'];
            if (!is_array($neu)) antworte(['ok' => false, 'fehler' => 'Ungültige Anweisungen.'], 400);
            $neu = array_filter($neu, fn($xml, $name) => is_string($name) && is_string($xml) && strlen($name) <= 80, ARRAY_FILTER_USE_BOTH);
            $anweisungen = json_encode((object) $neu, JSON_UNESCAPED_UNICODE);
            if (strlen($anweisungen) > MAX_GROESSE) antworte(['ok' => false, 'fehler' => 'Deine eigenen Anweisungen sind zu groß zum Speichern.']);
        }
        $pdo->prepare('UPDATE niki_benutzer SET statistik = ?, anweisungen = ? WHERE id = ?')
            ->execute([json_encode($statistik, JSON_UNESCAPED_UNICODE), $anweisungen, $b['id']]);
        // zuletzt geöffnete Welt (mit aktuellem Stand), damit sie beim nächsten Start wieder da ist
        if (is_array($z) && is_string($z['inhalt'] ?? null) && strlen($z['inhalt']) <= MAX_GROESSE && str_contains($z['inhalt'], '</xml>')) {
            $pdo->prepare('DELETE FROM niki_zuletzt WHERE benutzer_id = ?')->execute([$b['id']]);
            $pdo->prepare('INSERT INTO niki_zuletzt (benutzer_id, name, pfad, inhalt, geaendert) VALUES (?, ?, ?, ?, ?)')->execute([
                $b['id'], mb_substr(ohneUnsichtbare((string) ($z['name'] ?? 'welt.xml')), 0, 120, 'UTF-8'), mb_substr(ohneUnsichtbare((string) ($z['pfad'] ?? '')), 0, 120, 'UTF-8'), $z['inhalt'], time(),
            ]);
        }
        antworte(['ok' => true, 'statistik' => $statistik]);
    }

    case 'statistik_zuruecksetzen': {
        $b = brauchtAnmeldung();
        // die Einwilligung bleibt stehen, sie gehört nicht zur Statistik
        $einwilligung = leseStatistik($b['statistik'])['einwilligung'] ?? null;
        $pdo->prepare('UPDATE niki_benutzer SET statistik = ? WHERE id = ?')->execute([json_encode(($einwilligung ? ['einwilligung' => $einwilligung] : []) + STATISTIK_LEER), $b['id']]);
        antworte(['ok' => true]);
    }

    case 'einwilligen': {
        // Benutzer von vor dem 05.11.2026 bestätigen die Einwilligung einmal beim Anmelden
        $b = brauchtAnmeldung();
        $s = leseStatistik($b['statistik']);
        $s['einwilligung'] ??= time();
        $pdo->prepare('UPDATE niki_benutzer SET statistik = ? WHERE id = ?')->execute([json_encode($s, JSON_UNESCAPED_UNICODE), $b['id']]);
        antworte(['ok' => true, 'einwilligung' => (int) $s['einwilligung']]);
    }

    case 'auskunft': {
        // DSGVO-Auskunft als Text zum Herunterladen (Fabian 05.11.)
        $b = brauchtAnmeldung();
        antworte(['ok' => true, 'datei' => 'niki-neo-auskunft-' . $b['name'] . '.txt', 'text' => auskunft($b)]);
    }

    // Meine Level und Meine Anweisungen: gleiche Aktionen, eigene Tabelle
    case 'level_liste':
    case 'anweisungen_liste': {
        $b = brauchtAnmeldung();
        [$t, , , $max] = sammlung($aktion);
        $s = $pdo->prepare("SELECT name, geaendert FROM $t WHERE benutzer_id = ? ORDER BY geaendert DESC");
        $s->execute([$b['id']]);
        antworte(['ok' => true, 'level' => $s->fetchAll(), 'max' => $max]);
    }

    case 'level_laden':
    case 'anweisungen_laden': {
        $b = brauchtAnmeldung();
        [$t, $wort] = sammlung($aktion);
        $s = $pdo->prepare("SELECT name, inhalt FROM $t WHERE benutzer_id = ? AND name = ?");
        $s->execute([$b['id'], (string) ($a['name'] ?? '')]);
        $l = $s->fetch();
        if (!$l) antworte(['ok' => false, 'fehler' => "$wort gibt es nicht mehr."]);
        antworte(['ok' => true] + $l);
    }

    case 'level_speichern':
    case 'anweisungen_speichern': {
        $b = brauchtAnmeldung();
        if ($aktion === 'level_speichern' && freigaben()['hochladen'] === 'aus') antworte(['ok' => false, 'fehler' => 'Level online speichern ist gerade abgeschaltet.']);
        [$t, $wort, $viele, $max, $ort, $ein] = sammlung($aktion);
        // ohne unsichtbare Zeichen, unpassende Wörter durch freundliche ersetzt
        $name = sauberName((string) ($a['name'] ?? ''));
        $inhalt = (string) ($a['inhalt'] ?? '');
        if ($name === '' || mb_strlen($name, 'UTF-8') > 80) antworte(['ok' => false, 'fehler' => 'Bitte gib einen Namen ein (höchstens 80 Zeichen).']);
        if (strlen($inhalt) > MAX_GROESSE || !str_contains($inhalt, '</xml>')) antworte(['ok' => false, 'fehler' => "$wort können so nicht gespeichert werden."]);
        $s = $pdo->prepare("SELECT id FROM $t WHERE benutzer_id = ? AND name = ?");
        $s->execute([$b['id'], $name]);
        $id = $s->fetchColumn();
        if ($id) {
            if (empty($a['ueberschreiben'])) antworte(['ok' => false, 'vorhanden' => true, 'fehler' => 'Diesen Namen gibt es schon.']);
            $pdo->prepare("UPDATE $t SET inhalt = ?, geaendert = ? WHERE id = ?")->execute([$inhalt, time(), $id]);
        } else {
            $s = $pdo->prepare("SELECT COUNT(*) FROM $t WHERE benutzer_id = ?");
            $s->execute([$b['id']]);
            if ((int) $s->fetchColumn() >= $max) antworte(['ok' => false, 'fehler' => "Du hast schon $max $viele. Lösche erst $ein in „{$ort}“, dann kannst du Neues speichern. Einen vorhandenen Namen kannst du überschreiben."]);
            $pdo->prepare("INSERT INTO $t (benutzer_id, name, inhalt, geaendert) VALUES (?, ?, ?, ?)")->execute([$b['id'], $name, $inhalt, time()]);
        }
        antworte(['ok' => true, 'name' => $name]);
    }

    case 'level_loeschen':
    case 'anweisungen_loeschen': {
        $b = brauchtAnmeldung();
        [$t] = sammlung($aktion);
        $pdo->prepare("DELETE FROM $t WHERE benutzer_id = ? AND name = ?")->execute([$b['id'], (string) ($a['name'] ?? '')]);
        antworte(['ok' => true]);
    }

    case 'loeschen': {
        // Zur Bestätigung den Vornamen noch einmal eingeben; dann ist alles sofort weg.
        $b = brauchtAnmeldung();
        if (!gleicherVorname((string) ($a['vorname'] ?? ''), $b['vorname'])) {
            antworte(['ok' => false, 'fehler' => 'Der Vorname stimmt nicht. Es wurde nichts gelöscht.']);
        }
        loescheBenutzer((int) $b['id']);
        $_SESSION = [];
        session_destroy();
        antworte(['ok' => true]);
    }

    default:
        antworte(['ok' => false, 'fehler' => 'Unbekannte Aktion.'], 400);
}

/** Tabelle und Wörter zur Aktion (feste Liste, nie aus der Anfrage übernommen). */
function sammlung(string $aktion): array
{
    return str_starts_with($aktion, 'anweisungen_')
        ? ['niki_anweisungen', 'Diese Anweisungen', 'gespeicherte Anweisungen', MAX_ANWEISUNGEN, 'Meine Anweisungen', 'welche']
        : ['niki_level', 'Dieses Level', 'eigene Level', MAX_LEVEL, 'Meine Level', 'eines'];
}

/** Was die App nach dem Anmelden braucht. */
function daten(array $b): array
{
    $s = db()->prepare('SELECT name, pfad, inhalt FROM niki_zuletzt WHERE benutzer_id = ?');
    $s->execute([$b['id']]);
    return [
        'zuletzt' => $s->fetch() ?: null,
        'name' => $b['name'],
        'vorname' => $b['vorname'],
        'statistik' => leseStatistik($b['statistik']),
        'einwilligung' => (int) (leseStatistik($b['statistik'])['einwilligung'] ?? 0),
        'anweisungen' => json_decode($b['anweisungen'] ?: '{}', true) ?: new stdClass(),
    ];
}

function loescheBenutzer(int $id): void
{
    $pdo = db();
    $pdo->prepare('DELETE FROM niki_level WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_anweisungen WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_zuletzt WHERE benutzer_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM niki_benutzer WHERE id = ?')->execute([$id]);
}

/** DSGVO-Auskunft (Art. 15) als Text: alles, was der Server zu diesem Benutzer gespeichert hat, Level und Anweisungen als Liste. */
function auskunft(array $b): string
{
    $pdo = db();
    $s = leseStatistik($b['statistik']);
    $tag = fn (int $t): string => date('d.m.Y', $t);
    $de = fn (int|float $n, int $nk = 0): string => number_format($n, $nk, ',', '.');
    $zeile = fn (string $was, string $wert): string => $was . ':' . str_repeat(' ', max(1, 25 - mb_strlen($was, 'UTF-8') - 1)) . $wert . "\n";
    $titel = fn (string $t): string => "\n\n" . $t . "\n" . str_repeat('-', mb_strlen($t, 'UTF-8')) . "\n";

    // Statistik zusammenfassen
    $lz = is_array($s['lesezeichen'] ?? null) ? $s['lesezeichen'] : [];
    $geschafft = array_fill_keys(array_filter($s['level'] ?? [], 'is_string'), true);
    $silber = $gold = $gemerkt = 0;
    foreach ($lz as $p => $z) {
        if (!is_array($z)) continue;
        if (!empty($z['g']) || isset($z['p'])) $geschafft[(string) $p] = true;
        if (($z['p'] ?? '') === 'gold') $gold++;
        elseif (($z['p'] ?? '') === 'silber') $silber++;
        if (!empty($z['l'])) $gemerkt++;
    }
    $rang = $gold >= 30 ? 'Robotik-Profi' : ($gold >= 15 ? 'Programmierer' : ($silber + $gold >= 10 ? 'Schrauber' : 'noch keiner'));
    $sek = (int) ($s['sekunden'] ?? 0);
    $einw = (int) ($s['einwilligung'] ?? 0);
    $letzterTag = '–';
    if (isset($s['tag']) && preg_match('/^(\d{4})(\d{2})(\d{2})$/', (string) $s['tag'], $m)) $letzterTag = "$m[3].$m[2].$m[1]";

    $t = "NIKI NEO – AUSKUNFT ÜBER DEINE GESPEICHERTEN DATEN\n(Auskunft nach Art. 15 DSGVO)\n\n"
        . 'Erstellt am: ' . date('d.m.Y, H:i') . " Uhr\nWebsite: https://nikineo.de\n\n"
        . "Das sind alle Daten, die der Server von Niki Neo zu deinem Benutzernamen gespeichert hat.\n"
        . "Nachname, E-Mail-Adresse, Passwort und Klasse werden nicht gespeichert.";
    $t .= $titel('1. DEIN BENUTZER')
        . $zeile('Benutzername', $b['name']) . $zeile('Vorname', $b['vorname'])
        . $zeile('Angelegt am', $tag((int) $b['angelegt']))
        . $zeile('Einverstanden seit', $einw ? date('d.m.Y, H:i', $einw) . ' Uhr' : 'noch nicht bestätigt')
        . $zeile('Zuletzt angemeldet', $tag((int) $b['zuletzt']))
        . $zeile('Wird gelöscht am', $tag((int) $b['zuletzt'] + SECHS_MONATE) . ' (wenn du dich bis dahin nicht mehr anmeldest)');
    $t .= $titel('2. DEINE STATISTIK')
        . $zeile('Geschaffte Level', $de(count($geschafft))) . $zeile('davon mit Silber', $de($silber)) . $zeile('davon mit Gold', $de($gold))
        . $zeile('Rang', $rang)
        . $zeile('Aktive Zeit', intdiv($sek, 3600) . ' Std. ' . intdiv($sek % 3600, 60) . ' Min.')
        . $zeile('Gesetzte Blöcke', $de((int) ($s['bloecke'] ?? 0))) . $zeile('Eingesammelte Zahnräder', $de((int) ($s['zahnraeder'] ?? 0)))
        . $zeile('Gefahrene Strecke', $de(((int) ($s['meter'] ?? 0)) / 1000, 1) . ' km')
        . $zeile('Bestzeiten', $de(count(is_array($s['bestzeiten'] ?? null) ? $s['bestzeiten'] : [])) . ' (Spiel gegen die Zeit)')
        . $zeile('Gemerkte Level', $de($gemerkt))
        . $zeile('Begonnene Level', $de(count(is_array($s['begonnen'] ?? null) ? $s['begonnen'] : [])))
        . $zeile('Zuletzt aktiv am', $letzterTag);
    foreach ([['niki_level', '3. DEINE EIGENEN LEVEL', MAX_LEVEL], ['niki_anweisungen', '4. DEINE EIGENEN ANWEISUNGEN', MAX_ANWEISUNGEN]] as [$tabelle, $ueber, $max]) {
        $q = $pdo->prepare("SELECT name, geaendert FROM $tabelle WHERE benutzer_id = ? ORDER BY geaendert");
        $q->execute([$b['id']]);
        $liste = $q->fetchAll();
        $t .= $titel($ueber . ' (' . count($liste) . ' von höchstens ' . $max . ')');
        foreach ($liste as $z) $t .= '- ' . $z['name'] . str_repeat(' ', max(1, 24 - mb_strlen((string) $z['name'], 'UTF-8'))) . 'zuletzt geändert am ' . $tag((int) $z['geaendert']) . "\n";
        if (!$liste) $t .= "keine\n";
    }
    $sammlung = array_keys(json_decode($b['anweisungen'] ?: '{}', true) ?: []);
    $t .= "\nIn der Sammlung deines Kontos (werden mit dem Programm geladen):\n" . ($sammlung ? implode('', array_map(fn ($n) => '- ' . $n . "\n", $sammlung)) : "keine\n");
    $q = $pdo->prepare('SELECT name, pfad, geaendert FROM niki_zuletzt WHERE benutzer_id = ?');
    $q->execute([$b['id']]);
    $z = $q->fetch();
    // mitgelieferte Level mit ihrem Titel wie in der Levelauswahl, z. B. „AB3 · A5 Vorrat kl“
    $levelTitel = [];
    $index = json_decode((string) @file_get_contents(__DIR__ . '/../levels/index.json'), true);
    foreach (is_array($index['gruppen'] ?? null) ? $index['gruppen'] : [] as $g) foreach ($g['levels'] ?? [] as $l) $levelTitel[(string) $l['pfad']] = ($g['name'] ?? '') . ' · ' . ($l['titel'] ?? '');
    $t .= $titel('5. ZULETZT GEÖFFNETE WELT') . ($z ? ($levelTitel[$z['pfad']] ?? ($z['pfad'] ?: $z['name'])) . ', zuletzt gespeichert am ' . $tag((int) $z['geaendert']) . "\n" : "keine\n");
    $t .= $titel('6. WAS DU TUN KANNST')
        . "- Alles löschen: Benutzer > dein Name > Benutzer löschen. Dann ist alles sofort vom Server entfernt.\n"
        . "- Einwilligung widerrufen: geht genauso über „Benutzer löschen“.\n"
        . "- Fragen zum Datenschutz: Kontakt siehe https://nikineo.de/impressum/\n";
    return $t;
}
