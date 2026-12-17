// Eigene Seiten für Suchmaschinen und Lehrkräfte (Fabian 02.11.): „Für Lehrkräfte“, „Die Level“ und „Impressum und Datenschutz“.
// Sie entstehen beim Build als einfache HTML-Seiten ohne Skripte (nur die E-Mail-Adresse wird wie in der App erst auf Klick gezeigt).
// Die Level kommen aus public/levels/index.json und level-info.json, Datenschutz und Impressum aus dem Info-Fenster in index.html,
// damit nichts doppelt gepflegt werden muss.
import { readFileSync } from "node:fs";
import { bausteineVon } from "../src/bausteine.ts";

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
.held { display: grid; grid-template-columns: 1fr 1.15fr; gap: 28px; align-items: center; margin: 8px 0 12px; }
.vorzeile { margin: 0; font-size: 14px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--blau); }
.merkmale { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; }
.merkmale span { background: var(--karte); border: 1px solid var(--rand); border-radius: 999px; padding: 2px 12px; font-size: 15px; font-weight: 600; }
.knoepfe { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.zweit { color: var(--blau); text-decoration: none; font-weight: 700; padding: 7px 15px; border: 1px solid var(--rand); border-radius: 8px; background: var(--karte); }
figure { margin: 0; }
figure img { display: block; width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--rand); box-shadow: 0 12px 32px rgba(20, 40, 80, 0.18); }
figcaption { font-size: 14px; color: var(--leise); margin-top: 8px; text-align: center; }
.abschnitt { display: flex; gap: 14px; align-items: center; margin: 40px 0 14px; }
.abschnitt .nr { flex: none; width: 44px; height: 44px; border-radius: 8px; background: var(--blau); color: var(--karte); display: grid; place-items: center; font-size: 22px; font-weight: 800; }
.abschnitt h2 { margin: 0; }
.abschnitt p { margin: 0; color: var(--leise); }
.karten.zwei { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 14px; }
.karten.zwei li { padding: 16px 18px; }
.karten strong { margin-bottom: 4px; font-size: 18px; }
.karten .hinweis { border-left: 4px solid var(--gruen); }
td.neu { font-weight: 600; }
@media (max-width: 760px) { .held { grid-template-columns: 1fr; } .karten.zwei { grid-template-columns: 1fr; } }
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
  // Strukturierte Daten (Fabian 09.12.): jede Seite gehört zur Website und handelt von der Web-App; Lehrkräfte-Seite für Lehrkräfte
  const daten = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${titel} – Niki Neo`,
    url,
    description: beschreibung,
    inLanguage: "de",
    isPartOf: { "@type": "WebSite", name: "Niki Neo", url: ADRESSE },
    about: { "@type": "WebApplication", name: "Niki Neo", url: ADRESSE, applicationCategory: "EducationalApplication", isAccessibleForFree: true },
    ...(pfad === "lehrkraefte/" ? { audience: { "@type": "EducationalAudience", educationalRole: "teacher" } } : {}),
  };
  const ld = `<script type="application/ld+json">${JSON.stringify(daten).replace(/</g, "\u003c")}</script>`;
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
<meta property="og:image" content="${ADRESSE}vorschau-dunkel.png" />
<meta name="twitter:card" content="summary_large_image" />
${ld}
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

// Inhalt nach dem Handout „Niki Neo – Die wichtigsten Neuerungen für den Informatikunterricht“ (docs/Handout.md, Fabian 02.11.)
function lehrkraefte() {
  const anzahl = JSON.parse(lies("public/levels/index.json")).gruppen.reduce((n, g) => n + g.levels.length, 0);
  const vergleich = [
    ["Geräte", "Rechner, auf dem iPad kaum bedienbar", "Rechner und iPad gleichwertig"],
    ["Blockauswahl", "eine Kategorie zur Zeit", "alle Kategorien untereinander"],
    ["Programm als Text", "–", "Kurzschrift wie auf den Arbeitsblättern"],
    ["Level", "Dateien von der Lehrkraft", `${anzahl} Level eingebaut, mit Vorschau und Filter`],
    ["Rückmeldung", "knappe Meldung", "Konsole mit Ziel, Tipps und Bilanz"],
    ["Motivation", "–", "Silber, Gold, Ränge und Urkunde"],
    ["Darstellung", "ein Aussehen", "Hell, Dunkel und Kontrast (DOS-Stil)"],
  ]
    .map(([b, o, n]) => `<tr><th scope="row">${esc(b)}</th><td>${esc(o)}</td><td class="neu">${esc(n)}</td></tr>`)
    .join("\n");
  const abschnitt = (nr, titel, unter) => `<div class="abschnitt"><span class="nr">${nr}</span><div><h2>${titel}</h2><p>${unter}</p></div></div>`;
  return seite({
    pfad: "lehrkraefte/",
    titel: "Für Lehrkräfte",
    beschreibung:
      "Niki Neo im Informatikunterricht: Niki der Roboter als Web-App für Rechner und iPad, mit Kurzschrift, Gold für gute Lösungen, Fehlersuche Schritt für Schritt und eingebauten Leveln. Kostenlos, ohne Anmeldung, ohne Werbung.",
    inhalt: `<div class="held">
<div>
<p class="vorzeile">Für den Informatikunterricht</p>
<h1>Niki der Roboter als Web-App: die wichtigsten Neuerungen von Niki Neo</h1>
<p class="einleitung">Niki Neo ist eine Neuentwicklung des Lernprogramms „Niki der Roboter“ als Web-App. Die Welt, die Blöcke und ihre Farben bleiben vertraut, die Welt-Dateien des Originals lassen sich öffnen und im selben Format wieder sichern. Vorhandene Arbeitsblätter bleiben nutzbar.</p>
<p class="merkmale"><span>ohne Installation</span><span>ohne Werbung</span><span>ohne Anmeldung</span></p>
<p class="knoepfe"><a class="starten" href="/">Niki Neo starten</a><a class="zweit" href="/handout-niki-neo.pdf">Handout als PDF</a></p>
</div>
<figure><img src="/bilder/niki-neo-ansicht.jpg" width="1600" height="955" alt="Niki Neo am Rechner im Dunkelmodus mit Blockauswahl, Programmfläche, Spielfeld und Konsole" /><figcaption>Blockauswahl, Programmfläche, Spielfeld und Konsole</figcaption></figure>
</div>

${abschnitt(1, "Was ist neu", "Niki Neo im Vergleich zum Original")}
<div class="tabelle"><table>
<thead><tr><th scope="col">Bereich</th><th scope="col">Original</th><th scope="col">Niki Neo</th></tr></thead>
<tbody>
${vergleich}
</tbody>
</table></div>

${abschnitt(2, "Im Unterricht", "Was sich für Lernende und Lehrkräfte ändert")}
<ul class="karten zwei">
<li><strong>Vom Block zum Text</strong>Unter dem Programm steht es zugleich als <b>Kurzschrift</b> in der Schreibweise der Arbeitsblätter, etwa <code>wh 4 [na gv]</code> für „wiederhole 4 mal: nimm auf, gehe vor“. Eingetippter Text wird zu Blöcken. So entsteht eine Brücke zur textbasierten Programmierung.</li>
<li><strong>Gute Lösungen statt irgendeiner Lösung</strong>Silber gibt es für das Erreichen des Ziels, <b>Gold für eine kurze Lösung mit den Bausteinen, die das Arbeitsheft vorsieht</b>, etwa einer Schleife oder einer eigenen Anweisung. Die Konsole sagt, was für Gold noch fehlt. Das lenkt den Blick auf Kontrollstrukturen und darauf, ein Programm zu verbessern.</li>
<li><strong>Fehler selbst finden</strong>Programme laufen mit Pause, <b>Schritt für Schritt</b> und in wählbarem Tempo. Der laufende Befehl leuchtet auf, die Konsole meldet Erfolge grün und Fehler rot und zieht am Ende Bilanz aus Blöcken, Schritten und Zahnrädern.</li>
<li><strong>Differenzierung mit ${anzahl} Leveln</strong>Die Level der Arbeitsblätter AB2 bis AB5 sind unverändert eingebaut, jedes mit Ziel und empfohlenen Bausteinen. Für schnelle Lernende gibt es 10 Labyrinthe und 5 Knobel-Level. Neue <b>Wegpunkte</b> setzen Zwischenziele, im Welt-Editor entstehen eigene Level. <a href="/level/">Alle Level ansehen</a></li>
<li><strong>Motivation</strong>Aus Silber und Gold entstehen die Ränge <b>Schrauber, Programmierer und Robotik-Profi</b>, dazu eine Urkunde zum Ausdrucken. Im Spiel gegen die Zeit üben Lernende Richtungen und Drehungen.</li>
<li class="hinweis"><strong>Datenschutz und Organisation</strong>Ohne Anmeldung bleibt alles im Browser. Wer möchte, meldet sich <b>nur mit dem Vornamen</b> an und speichert eigene Level und Statistik online. Nach sechs Monaten ohne Anmeldung wird das Konto gelöscht, der Server steht in Deutschland. <a href="/impressum/#datenschutz">Mehr zum Datenschutz</a></li>
</ul>

<p class="klein">Niki Neo ist ein privates, nicht kommerzielles Schulprojekt. Der Quelltext steht unter der GNU General Public License, Version 3, auf <a href="https://github.com/fteyen/nik2" rel="noopener">GitHub</a>. Die Welt-Dateien sind mit dem Original <a href="https://niki.net-schulbuch.de" rel="noopener">Niki der Roboter im Netz-Schulbuch</a> austauschbar.</p>`,
  });
}

/** Gold-Zeile einer Levelkarte aus gold.json, z. B. „höchstens 26 Blöcke, mit Wiederholschleife, bedingter Anweisung und eigener Anweisung“ */
function goldText(pfad, gold) {
  const grenze = gold.grenzen?.[pfad];
  if (grenze === undefined) return "nur Silber, kein Gold";
  const mit = [];
  const zaehl = gold.mitZaehlschleife?.[pfad];
  if (zaehl) mit.push(zaehl === 1 ? "Zählschleife" : `${zaehl} Zählschleifen`);
  if (gold.mitWiederholschleife?.includes(pfad)) mit.push("Wiederholschleife");
  if (gold.mitSchachtelung?.includes(pfad)) mit.push("Schleife in Schleife");
  if (gold.mitVerzweigung?.includes(pfad)) mit.push("bedingter Anweisung");
  if (gold.mitUndOder?.includes(pfad)) mit.push("„und“ oder „oder“");
  if (gold.mitEigenerAnweisung?.includes(pfad)) mit.push("eigener Anweisung");
  if (!mit.length && !gold.ohneSchleife?.includes(pfad)) mit.push("einer Schleife");
  const liste = mit.length > 1 ? `${mit.slice(0, -1).join(", ")} und ${mit.at(-1)}` : mit[0];
  return `höchstens ${grenze} ${grenze === 1 ? "Block" : "Blöcke"}${liste ? `, mit ${liste}` : ""}`;
}

/** Silber-Zeile nur dort, wo Silber mehr verlangt als das Ziel (AB3: eine Schleife, Niki 22–33: Wiederholschleife) */
function silberText(pfad, gold) {
  if (gold.grenzen?.[pfad] === undefined && !gold.silberMitSchleife?.includes(pfad.split("/")[0])) return "";
  if (gold.silberMitWiederholschleife?.includes(pfad)) return "nur mit Wiederholschleife";
  if (gold.silberMitSchleife?.includes(pfad.split("/")[0])) return "nur mit einer Schleife";
  return "";
}

function level() {
  const index = JSON.parse(lies("public/levels/index.json"));
  const info = JSON.parse(lies("public/levels/level-info.json")).level ?? {};
  const gold = JSON.parse(lies("public/levels/gold.json"));
  const NAMEN = {
    Beispiele: ["Beispiele", "Kleine Welten zum Ausprobieren. Die ersten zwei sind zum Programmieren, die anderen zum Spiel gegen die Zeit. Sie geben weder Silber noch Gold."],
    AB2: ["Arbeitsheft „Programmieren mit Niki“", "Die 33 Welten aus dem Arbeitsheft: vom ersten Programm über Zählschleife und Wiederholschleife bis zur bedingten Anweisung, zur Schachtelung und zu „und/oder“. Niki 22 bis 27 kommen auch im Arbeitsheft für Klasse 7 vor."],
    AB3: ["Gänge, Lager und Labyrinth", "Ein Programm für mehrere Welten: Gänge mit Zahnrädern und Stapeln (Kap. 8), Lager leer räumen und Gänge erkunden mit eigenen Anweisungen (Kap. 10)."],
    AB4: ["Übungen", "Das Labyrinth, ein Raum zum Leerräumen und die Spirale (Kap. 10), dazu vier Aufgaben nach Hupfeld-Software: Lagerhalle, Müll, Tunnel und Schnitzeljagd."],
    AB5: ["Eigene Befehle", "Längere Wege mit Hindernissen und Wegpunkten. Gold gibt es hier nur mit einer eigenen Anweisung."],
    Labyrinth: ["Labyrinth", "Zehn Labyrinthe in Stufen: erst Anweisungen, dann die Schleife, dann „wenn“ und zum Schluss die Linke-Hand-Regel."],
  };
  const gruppen = index.gruppen
    .map((g) => {
      const [name, text] = NAMEN[g.name] ?? [g.name, ""];
      if (g.name === "Knobeln")
        return `<h2>Knobeln</h2><p>${g.levels.length} schwierige Level. Sie werden erst sichtbar, wenn man den Rang „Programmierer“ (15 Gold) erreicht hat, deshalb steht ihr Inhalt hier nicht.</p>`;
      const karten = g.levels
        .map((l) => {
          const i = info[l.pfad] ?? {};
          // wie in der App: aus den Gold-Bedingungen abgeleitet (src/bausteine.ts)
          const b = bausteineVon(l.pfad, gold, i.bausteine ?? []);
          const bausteine = b.length ? b.join(", ") : "nur Anweisungen";
          // Arbeitsheft und Gold aus den Level-Daten, damit die Seite bei jeder Änderung von selbst stimmt
          const heft = /^Kl\. /.test(i.aufgabe ?? "") ? `Arbeitsheft: ${i.aufgabe}` : /^Übung, ohne/.test(i.aufgabe ?? "") ? "Übung ohne Aufgabe im Arbeitsheft" : "";
          const silber = g.name === "Beispiele" ? "" : silberText(l.pfad, gold);
          const gt = goldText(l.pfad, gold);
          const goldZeile = g.name === "Beispiele" ? "" : gt.startsWith("nur") ? "Nur Silber, kein Gold" : `Gold: ${gt}`;
          const zeilen = [heft, `Bausteine: ${bausteine}`, silber && `Silber: ${silber}`, goldZeile].filter(Boolean);
          return `<li><strong>${esc(l.titel)}</strong>${i.ziel ? esc(i.ziel) : ""}${zeilen.map((z) => `<div class="bausteine">${esc(z)}</div>`).join("")}</li>`;
        })
        .join("\n");
      return `<h2>${esc(name)}</h2>${text ? `<p>${esc(text)}</p>` : ""}<ul class="karten">\n${karten}\n</ul>`;
    })
    .join("\n");
  const anzahl = index.gruppen.reduce((n, g) => n + g.levels.length, 0);
  const LERNPFAD = [
    ["Kl. 6 Kap. 2", "Anweisungen und Sequenzen", "Niki 1–12"],
    ["Kl. 6 Kap. 3", "Zählschleife", "Niki 13–21"],
    ["Kl. 7 Kap. 5 (Kl. 6 Kap. 5)", "Wiederholschleife", "Niki 22–25"],
    ["Kl. 7 Kap. 5 (Kl. 6 Kap. 6)", "bedingte Anweisung", "Niki 26–27"],
    ["Kl. 6 Kap. 8", "Schachtelungen", "Niki 28–30, A1–A4 Gang"],
    ["Kl. 6 Kap. 9", "und, oder, nicht", "Niki 31–33"],
    ["Kl. 6 Kap. 10", "eigene Anweisungen", "A5, A6 Vorrat, A7 Gänge, A3 Spirale"],
    ["ohne Kapitel", "Übungen", "A8/A1 Labyrinth, A2 Vorrat sammeln, AB5, Labyrinth, Knobeln"],
  ];
  return seite({
    pfad: "level/",
    titel: "Die Level",
    beschreibung: `Alle ${anzahl} Level von Niki Neo mit Ziel, Aufgabe im Arbeitsheft, passenden Bausteinen und Gold-Bedingung.`,
    inhalt: `<h1>Die Level von Niki Neo</h1>
<p class="einleitung">Niki Neo bringt ${anzahl} Level mit. Die Level der Arbeitsblätter gehören zu den Arbeitsheften „Programmieren mit Niki“ (Klasse 6) und „Handlungsvorschriften und Kurzschrift“ (Klasse 7). Zu jedem Level steht hier das Ziel, die passende Aufgabe im Arbeitsheft, die Bausteine, die dabei helfen, und was es für Gold braucht. In der App öffnet man die Level über „Öffnen“ und „Level auswählen“.</p>
<ul class="karten zwei"><li class="hinweis"><strong>Silber und Gold</strong><b>Silber</b> gibt es, wenn Niki das Ziel des Levels schafft. <b>Gold</b> gibt es, wenn das Programm außerdem kurz ist (höchstens so viele Blöcke wie angegeben) und die Bausteine aus dem Arbeitsheft benutzt, zum Beispiel eine Zählschleife in Kapitel 3. In AB3 gibt es Silber erst mit einer Schleife, bei Niki 22 bis 33 erst mit einer Wiederholschleife. Fährt Niki gegen eine Mauer, ist das Level nicht geschafft. Die Beispiele und eigene Level geben weder Silber noch Gold. Niki 1 bis 12 und Labyrinth 1 und 2 geben nur Silber. Aus Silber und Gold ergibt sich der Rang: Schrauber ab 10 Silber oder Gold, Programmierer ab 15 Gold, Robotik-Profi ab 30 Gold.</li></ul>
<h2>Der Lernpfad</h2>
<div class="tabelle"><table><thead><tr><th>Arbeitsheft</th><th>Thema</th><th>Level</th></tr></thead><tbody>
${LERNPFAD.map(([a, t, l]) => `<tr><th>${esc(a)}</th><td>${esc(t)}</td><td>${esc(l)}</td></tr>`).join("\n")}
</tbody></table></div>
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
