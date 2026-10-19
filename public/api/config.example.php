<?php
// Vorlage für die Zugangsdaten. Kopie als config.php daneben anlegen und das Passwort eintragen.
// config.php gehört nicht ins Git (steht in .gitignore) und ist per .htaccess vor Abruf geschützt.
return [
    // MariaDB/MySQL: Server, Datenbank und Benutzer aus der Verwaltung des Webhostings eintragen
    'dsn' => 'mysql:host=DATENBANK-SERVER;dbname=DATENBANK-NAME;charset=utf8mb4',
    'benutzer' => 'DATENBANK-BENUTZER',
    'passwort' => '',
    // Für die lokale Entwicklung ohne MariaDB stattdessen zum Beispiel:
    // 'dsn' => 'sqlite:' . __DIR__ . '/../../niki-dev.sqlite', 'benutzer' => null, 'passwort' => null,

    // Beliebige lange Zeichenkette; damit werden IP-Adressen für die Bremse gegen Durchprobieren
    // nur gehasht gespeichert (nach einer Stunde gelöscht).
    'salz' => 'hier-eine-lange-zufaellige-zeichenkette-eintragen',
];
