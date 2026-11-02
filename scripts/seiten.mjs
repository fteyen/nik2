// Eigene Seiten für Suchmaschinen und Lehrkräfte (Fabian 02.11.): „Für Lehrkräfte“, „Die Level“ und „Impressum und Datenschutz“.
// Sie entstehen beim Build als einfache HTML-Seiten ohne Skripte (nur die E-Mail-Adresse wird wie in der App erst auf Klick gezeigt).
// Die Level kommen aus public/levels/index.json und level-info.json, Datenschutz und Impressum aus dem Info-Fenster in index.html,
// damit nichts doppelt gepflegt werden muss.
import { readFileSync } from "node:fs";

export const ADRESSE = "https://nikineo.de/";

const wurzel = new URL("../", import.meta.url);
const lies = (pfad) => readFileSync(new URL(pfad, wurzel), "utf8");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SEITEN = [
  { pfad: "lehrkraefte/", titel: "Für Lehrkräfte" },
  { pfad: "level/", titel: "Die Level" },
  { pfad: "impressum/", titel: "Impressum und Datenschutz" },
];

const STIL = `
:root { --text: #1d2433; --leise: #4a5468; --flaeche: #f4f6fa; --karte: #fff; --rand: #d6dce6; --blau: #1f5fae; --gruen: #237a3b; }
@media (prefers-color-scheme: dark) { :root { --text: #eef2fa; --leise: #b4bfd4; --flaeche: #1b2233; --karte: #252e44; --rand: #3a4560; --blau: #8fb6ff; --gruen: #5ec27a; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--flaeche); color: var(--text); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
a { color: var(--blau); }
header { background: var(--karte); border-bottom: 1px solid var(--rand); }
.kopf { max-width: 860px; margin: 0 auto; padding: 12px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
.marke { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 20px; color: var(--text); text-decoration: none; }
.marke span { color: var(--blau); }
nav { display: flex; flex-wrap: wrap; gap: 4px 16px; flex: 1; }
nav a { text-decoration: none; font-weight: 600; }
@media (max-width: 640px) { .kopf { justify-content: space-between; } nav { order: 3; flex-basis: 100%; } }
nav a[aria-current="page"] { color: var(--text); }
.starten { background: var(--gruen); color: #fff; text-decoration: none; font-weight: 700; padding: 8px 16px; border-radius: 8px; }
main { max-width: 860px; margin: 0 auto; padding: 24px 16px 48px; }
h1 { font-size: 30px; line-height: 1.25; margin: 8px 0 12px; }
h2 { font-size: 22px; margin: 32px 0 8px; }
h3 { font-size: 18px; margin: 24px 0 6px; }
h4 { font-size: 17px; margin: 18px 0 4px; }
.einleitung { font-size: 19px; color: var(--leise); }
.karten { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; padding: 0; list-style: none; }
.karten li { background: var(--karte); border: 1px solid var(--rand); border-radius: 8px; padding: 12px 14px; }
.karten strong { display: block; }
.tabelle { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; background: var(--karte); border: 1px solid var(--rand); font-size: 16px; }
th, td { text-align: left; vertical-align: top; padding: 8px 12px; border-bottom: 1px solid var(--rand); }
thead th { background: var(--flaeche); }
tbody th { font-weight: 600; white-space: nowrap; }
@media (max-width: 640px) { table { font-size: 14px; } th, td { padding: 6px 6px; } tbody th { white-space: normal; hyphens: auto; } }
code { font: 15px ui-monospace, Consolas, monospace; background: var(--flaeche); padding: 1px 5px; border-radius: 4px; }
.klein { font-size: 15px; color: var(--leise); }
.bausteine { font-size: 14px; color: var(--leise); }
.knopf { font: inherit; color: var(--blau); background: none; border: 1px solid var(--rand); border-radius: 8px; padding: 2px 10px; cursor: pointer; }
footer { border-top: 1px solid var(--rand); }
footer div { max-width: 860px; margin: 0 auto; padding: 16px; font-size: 15px; color: var(--leise); }
`;

function seite({ pfad, titel, beschreibung, inhalt, skript = "" }) {
  const nav = SEITEN.map((s) => `<a href="/${s.pfad}"${s.pfad === pfad ? ' aria-current="page"' : ""}>${esc(s.titel)}</a>`).join("");
  const url = ADRESSE + pfad;
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(titel)} – Niki Neo</title>
<meta name="description" content="${esc(beschreibung)}" />
<link rel="canonical" href="${url}" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Niki Neo" />
<meta property="og:locale" content="de_DE" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${esc(titel)} – Niki Neo" />
<meta property="og:description" content="${esc(beschreibung)}" />
<meta property="og:image" content="${ADRESSE}vorschau.png" />
<meta name="twitter:card" content="summary_large_image" />
<style>${STIL}</style>
</head>
<body>
<header><div class="kopf"><a class="marke" href="/"><img src="/favicon.svg" alt="" width="28" height="28" />Niki <span>Neo</span></a><nav aria-label="Seiten">${nav}</nav><a class="starten" href="/">Niki Neo starten</a></div></header>
<main>
${inhalt}
</main>
<footer><div>Niki Neo ist ein privates, nicht kommerzielles Schulprojekt für den Informatikunterricht. <a href="/impressum/">Impressum und Datenschutz</a></div></footer>
${skript}
</body>
</html>
`;
}

function lehrkraefte() {
  const anzahl = JSON.parse(lies("public/levels/index.json")).gruppen.reduce((n, g) => n + g.levels.length, 0);
  const vergleich = [
    ["Geräte", "Rechner, auf dem iPad kaum bedienbar", "Rechner und iPad gleichwertig"],
    ["Dateiformat", "Blockly-XML mit JSON-Welt", "identisch, Dateien austauschbar"],
    ["Blockauswahl", "eine Kategorie zur Zeit, schließt nach jedem Block", "alle Kategorien untereinander, auf Wunsch immer sichtbar"],
    ["Programm als Text", "–", "Kurzschrift wie auf den Arbeitsblättern"],
    ["Level", "Dateien von der Lehrkraft", `${anzahl} Level eingebaut, mit Vorschau und Filter`],
    ["Rückmeldung", "knappe Meldung", "Konsole mit Ziel, empfohlenen Bausteinen und Statistik"],
    ["Welt-Editor", "Radioknöpfe, ein Feld pro Klick", "Werkzeuge mit Bildern, Ziehen, Vorschau, Sperre"],
    ["Direkte Steuerung", "–", "Knöpfe, Steuerkreuz oder Tastatur"],
    ["Motivation", "–", "Silber und Gold, Ränge mit Urkunde, Spiel gegen die Zeit"],
    ["Neue Elemente", "Mauer, Markierung, Ziel", "zusätzlich Wegpunkte, im Originalformat gespeichert"],
    ["Speichern", "Datei", "Datei, im Browser oder freiwillig online"],
    ["Gestaltung", "ein Aussehen", "Hell, Dunkel und Kontrast im DOS-Stil, sechs Figuren"],
  ]
    .map(([b, o, n]) => `<tr><th scope="row">${esc(b)}</th><td>${esc(o)}</td><td>${esc(n)}</td></tr>`)
    .join("\n");
  return seite({
    pfad: "lehrkraefte/",
    titel: "Für Lehrkräfte",
    beschreibung:
      "Niki Neo im Informatikunterricht: Niki der Roboter als Web-App für Rechner und iPad, mit den Dateien des Originals austauschbar, mit Kurzschrift, eingebauten Leveln, Silber und Gold. Kostenlos, ohne Anmeldung, ohne Werbung.",
    inhalt: `<h1>Niki Neo im Unterricht</h1>
<p class="einleitung">Das Lernprogramm „Niki der Roboter“ führt Schülerinnen und Schüler mit Blöcken an das Programmieren heran: Ein kleiner Roboter fährt durch eine Welt aus 15 × 15 Feldern, sammelt Zahnräder ein, umfährt Mauern und erreicht ein Ziel. Niki Neo ist eine Neuentwicklung dieses Programms als Web-App.</p>
<p><a class="starten" href="/">Niki Neo starten</a></p>

<h2>Ziel des Projekts</h2>
<ul class="karten">
<li><strong>Volle Kompatibilität</strong>Jede Welt-Datei des Originals lässt sich öffnen und im selben Format wieder sichern. Die Level der Arbeitsblätter bleiben unverändert.</li>
<li><strong>Rechner und iPad gleichwertig</strong>Viele Klassen arbeiten mit Windows-Rechnern und iPads. Niki Neo stellt sich bei Bedienung mit dem Finger selbst um.</li>
<li><strong>Mehr Rückmeldung und Motivation</strong>Lernende sehen, was ihr Programm tut, und bekommen einen Anreiz, kürzere und elegantere Lösungen zu finden.</li>
</ul>

<h2>Verbesserungen zum Original</h2>
<p>Die Spielwelt bleibt vertraut: Rahmen, Ziegelmauern und Ziel entsprechen dem Original <a href="https://niki.net-schulbuch.de" rel="noopener">Niki der Roboter im Netz-Schulbuch</a>, die Blöcke tragen dieselben Namen und Farben. Neu sind vor allem die Wege dorthin.</p>
<div class="tabelle"><table>
<thead><tr><th scope="col">Bereich</th><th scope="col">Original</th><th scope="col">Niki Neo</th></tr></thead>
<tbody>
${vergleich}
</tbody>
</table></div>

<h2>Was Niki Neo bietet</h2>
<ul class="karten">
<li><strong>Kurzschrift</strong>Unter dem Programm steht es als Text in der Schreibweise der Arbeitsblätter, etwa <code>wh 4 [na gv]</code> für „wiederhole 4 mal: nimm auf, gehe vor“. Text lässt sich eintippen und in Blöcke umwandeln.</li>
<li><strong>Eingebaute Level</strong>Die Welten der Arbeitsblätter, dazu Beispiele, Labyrinthe und Knobel-Level. Jedes Level hat ein Vorschaubild, ein Ziel und empfohlene Bausteine. <a href="/level/">Alle Level ansehen</a></li>
<li><strong>Rückmeldung</strong>Eine Konsole meldet Erfolge grün und Fehler rot und zieht am Ende Bilanz aus Blöcken, Schritten und eingesammelten Zahnrädern.</li>
<li><strong>Silber, Gold und Ränge</strong>Silber gibt es fürs Erreichen des Ziels, Gold für eine kurze Lösung mit mindestens einer Schleife. Aus den Bändern entstehen Ränge, dazu eine Urkunde zum Ausdrucken.</li>
<li><strong>Spiel gegen die Zeit</strong>Auf dem großen Spielfeld steuert man Niki direkt. Die Stoppuhr läuft, bis alle Zahnräder eingesammelt sind und das Ziel erreicht ist.</li>
<li><strong>Welt-Editor und Wegpunkte</strong>Werkzeuge mit Bildern für Niki, Mauern, Zahnräder, Ziel und Markierungen, dazu neue Wegpunkte, die grün werden, wenn Niki darüberfährt.</li>
</ul>

<h2>Ohne Anmeldung, ohne Werbung</h2>
<p>Niki Neo läuft im Browser und muss nicht installiert werden. Ohne Anmeldung bleibt alles im Browser. Wer möchte, meldet sich nur mit dem Vornamen an und speichert eigene Level, eigene Anweisungen, Lesezeichen und Statistik online. Benutzer, die sich sechs Monate nicht anmelden, werden automatisch gelöscht. Es gibt keine Werbung, keine Tracking-Cookies und keine Analyse-Dienste, der Server steht in Deutschland. Einzelheiten stehen unter <a href="/impressum/#datenschutz">Datenschutz</a>.</p>

<h2>Gut zu bedienen</h2>
<p>Es gibt drei Darstellungen: Hell, Dunkel und Kontrast im Stil alter DOS-Programme. Ein Schalter „Bewegung reduzieren“ beruhigt alle Effekte. Niki lässt sich auch über Knöpfe, ein Steuerkreuz oder die Tastatur steuern.</p>

<h2>Frei verfügbar</h2>
<p>Niki Neo ist ein privates, nicht kommerzielles Schulprojekt. Der Quelltext steht unter der GNU General Public License, Version 3, auf <a href="https://github.com/fteyen/nik2" rel="noopener">GitHub</a>. Die Arbeitsblätter und ihre Welten fallen nicht unter diese Lizenz, die Rechte liegen bei ihren Verfasserinnen und Verfassern.</p>`,
  });
}

function level() {
  const index = JSON.parse(lies("public/levels/index.json"));
  const info = JSON.parse(lies("public/levels/level-info.json")).level ?? {};
  const NAMEN = {
    Beispiele: ["Beispiele", "Kleine Beispiele zum Ausprobieren, die ersten zwei zum Programmieren, die anderen für das Spiel gegen die Zeit."],
    AB2: ["Arbeitsheft „Programmieren mit Niki“", "Vom ersten Programm über die Zählschleife bis zu Sensoren und Wiederholschleife."],
    AB3: ["Bedingte Anweisung und Schachtelung", "Gänge, Vorräte und Labyrinthe mit Verzweigungen und geschachtelten Schleifen."],
    AB4: ["Übungen", "Größere Aufgaben wie das Lager-Problem und eine Spirale."],
    AB5: ["Eigene Befehle", "Längere Wege mit Hindernissen und Wegpunkten, eigene Anweisungen machen die Lösung kurz."],
    Labyrinth: ["Labyrinth", "Zehn Labyrinthe, vom kurzen Weg bis zum Irrgarten."],
  };
  const gruppen = index.gruppen
    .map((g) => {
      const [name, text] = NAMEN[g.name] ?? [g.name, ""];
      if (g.name === "Knobeln")
        return `<h2>Knobeln</h2><p>${g.levels.length} schwierige Level. Sie werden erst sichtbar, wenn man den Rang „Programmierer“ erreicht hat, deshalb steht ihr Inhalt hier nicht.</p>`;
      const karten = g.levels
        .map((l) => {
          const i = info[l.pfad] ?? {};
          const bausteine = i.bausteine?.length ? i.bausteine.join(", ") : "nur Anweisungen";
          return `<li><strong>${esc(l.titel)}</strong>${i.ziel ? esc(i.ziel) : ""}<div class="bausteine">Bausteine: ${esc(bausteine)}</div></li>`;
        })
        .join("\n");
      return `<h2>${esc(name)}</h2>${text ? `<p>${esc(text)}</p>` : ""}<ul class="karten">\n${karten}\n</ul>`;
    })
    .join("\n");
  const anzahl = index.gruppen.reduce((n, g) => n + g.levels.length, 0);
  return seite({
    pfad: "level/",
    titel: "Die Level",
    beschreibung: `Alle ${anzahl} Level von Niki Neo mit Ziel und passenden Bausteinen: Beispiele, Arbeitsheft, bedingte Anweisung, eigene Anweisungen, Labyrinthe und Knobel-Level.`,
    inhalt: `<h1>Die Level von Niki Neo</h1>
<p class="einleitung">Niki Neo bringt ${anzahl} Level mit. Zu jedem steht hier das Ziel und welche Bausteine dabei helfen. In der App öffnet man sie über „Öffnen“ und „Level auswählen“.</p>
${gruppen}
<p class="klein">Die Level der Arbeitsblätter gehören zum jeweiligen Unterrichtsmaterial, die Rechte liegen bei den Verfasserinnen und Verfassern (siehe <a href="/impressum/">Impressum</a>).</p>`,
  });
}

function impressum() {
  const html = lies("index.html");
  const material = html.slice(html.indexOf("<h3>Arbeitsblätter und Unterrichtsmaterial</h3>"), html.indexOf('<h3 id="datenschutz">'));
  const rest = html.slice(html.indexOf('<h3 id="datenschutz">'), html.indexOf("</div>\n    </dialog>", html.indexOf('<h3 id="impressum">')));
  if (!material || !rest || rest.length < 500) throw new Error("seiten.mjs: Datenschutz und Impressum in index.html nicht gefunden");
  // Überschriften eine Stufe höher, Impressum zuerst
  const hoch = (s) => s.replace(/<h3/g, "<h2").replace(/<\/h3>/g, "</h2>").replace(/<h4/g, "<h3").replace(/<\/h4>/g, "</h3>");
  const teilImpressum = rest.slice(rest.indexOf('<h3 id="impressum">'));
  const teilDatenschutz = rest.slice(0, rest.indexOf('<h3 id="impressum">'));
  const mailKnopf = /<span id="info-mail">[\s\S]*?<\/span>/;
  if (!mailKnopf.test(teilImpressum)) throw new Error("seiten.mjs: E-Mail-Knopf im Impressum nicht gefunden");
  const inhalt = `<h1>Impressum und Datenschutz</h1>
${hoch(teilImpressum).replace(mailKnopf, '<span id="info-mail"><button id="info-mail-zeigen" type="button" class="knopf">E-Mail-Adresse anzeigen</button></span>')}
${hoch(material)}
${hoch(teilDatenschutz)}`;
  return seite({
    pfad: "impressum/",
    titel: "Impressum und Datenschutz",
    beschreibung: "Impressum, Lizenz und Datenschutz von Niki Neo: keine Werbung, keine Tracking-Cookies, Server in Deutschland, freiwillige Anmeldung nur mit Vornamen.",
    inhalt,
    skript: '<script src="/mail.js"></script>',
  });
}

/** Alle Seiten als [Pfad der Datei, HTML] und die Adressen für die Sitemap */
export function seiten() {
  return [
    ["lehrkraefte/index.html", lehrkraefte()],
    ["level/index.html", level()],
    ["impressum/index.html", impressum()],
  ];
}
export const seitenPfade = SEITEN.map((s) => s.pfad);
