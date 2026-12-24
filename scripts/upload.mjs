// Lädt dist/ per SFTP auf den Server, wie „SFTP: Sync Local → Remote“ in VSCodium.
// Zugangsdaten kommen aus .vscode/sftp.json (nicht im Git). Auf dem Server wird nichts gelöscht,
// Dateien, die nicht in dist/ liegen (z. B. api/config.php), bleiben unberührt.
// Vor dem Hochladen: Tests (falls tests/ da ist) und Prüfung des Builds; bei einem Fehler geht nichts online.
// api/namensliste.json und api/config.php gehören dem Server und werden nie hochgeladen.
// Nach einer neuen Buildnummer: alte Programmdateien (assets/index-*, blockly-*) löschen; die neue und die davor
// veröffentlichte Fassung bleiben. Sonst wird auf dem Server nichts gelöscht.
// Nur prüfen und anzeigen, ohne etwas zu ändern: node scripts/upload.mjs --probe
// Das Passwort geht nur über stdin an curl, nie auf die Kommandozeile oder in die Ausgabe.
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";

const wurzel = resolve(import.meta.dirname, "..");
const konfDatei = join(wurzel, ".vscode", "sftp.json");
if (!existsSync(konfDatei)) {
  console.error("Upload: .vscode/sftp.json fehlt.");
  process.exit(1);
}
const roh = JSON.parse(readFileSync(konfDatei, "utf8").replace(/^\s*\/\/.*$/gm, ""));
const konf = Array.isArray(roh) ? roh[0] : roh;
if (!konf.password) {
  console.error("Upload: In .vscode/sftp.json steht kein Passwort. Bitte dort selbst eintragen.");
  process.exit(1);
}
const quelle = join(wurzel, konf.context ?? "dist");
if (!existsSync(join(quelle, "index.html"))) {
  console.error(`Upload: ${quelle} enthält keinen Build (npm run build).`);
  process.exit(1);
}

// curl mit SFTP-Unterstützung: das von Git für Windows, sonst das aus dem PATH
const curlGit = "C:\\Program Files\\Git\\mingw64\\bin\\curl.exe";
const curl = existsSync(curlGit) ? curlGit : "curl";

function dateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? dateien(join(ordner, e.name)) : [join(ordner, e.name)]);
}
const q = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const ziel = `sftp://${konf.host}:${konf.port ?? 22}${(konf.remotePath ?? "/").replace(/\/?$/, "/")}`;
const alsPfad = (datei) => relative(quelle, datei).split("\\").join("/");
const NUR_SERVER = new Set(["api/namensliste.json", "api/config.php"]);
const liste = dateien(quelle).filter((d) => !NUR_SERVER.has(alsPfad(d)));

// ---------- Prüfung vor dem Hochladen ----------
const nummer = readFileSync(join(wurzel, "buildnummer.txt"), "utf8").trim();

function pruefeBuild() {
  const fehler = [];
  const lies = (pfad) => {
    if (existsSync(join(quelle, pfad))) return readFileSync(join(quelle, pfad), "utf8");
    fehler.push(`${pfad} fehlt`);
    return "";
  };
  const programm = [...lies("index.html").matchAll(/assets\/([\w.-]+\.(?:js|css))/g)].map((m) => m[1]);
  if (!programm.some((n) => n.endsWith(".js")) || !programm.some((n) => n.endsWith(".css"))) fehler.push("index.html lädt kein Programm oder keine Gestaltung");
  const texte = programm.map((n) => lies(`assets/${n}`));
  if (!texte.some((t) => t.includes(nummer))) fehler.push(`der Build enthält nicht die Buildnummer ${nummer} (npm run build vergessen?)`);
  for (const seite of ["impressum", "lehrkraefte", "level"]) {
    const html = lies(`${seite}/index.html`);
    if (!html) continue;
    const zahl = (re) => (html.match(re) ?? []).length;
    if (/<\/?dialog/.test(html)) fehler.push(`${seite}: Teile eines Fensters der App sind hineingeraten`);
    if (zahl(/<div[\s>]/g) !== zahl(/<\/div>/g)) fehler.push(`${seite}: <div> und </div> passen nicht zusammen`);
    if (!/<\/html>\s*$/.test(html)) fehler.push(`${seite}: Die Seite ist unvollständig`);
    if (seite === "impressum" && !(/Impressum/.test(html) && /Datenschutz/.test(html))) fehler.push("impressum: Impressum oder Datenschutz fehlt");
  }
  return fehler;
}

if (existsSync(join(wurzel, "tests"))) {
  const t = spawnSync(process.execPath, [join(wurzel, "node_modules", "vitest", "vitest.mjs"), "run"], { cwd: wurzel, encoding: "utf8" });
  if (t.status !== 0) {
    console.error((t.stdout ?? "").slice(-3000) + (t.stderr ?? "").slice(-1000));
    console.error("✗ Tests nicht bestanden, nichts hochgeladen.");
    process.exit(1);
  }
  console.log("✓ Tests bestanden.");
} else console.log("Hinweis: Kein Ordner tests/, Tests übersprungen.");
const maengel = pruefeBuild();
if (maengel.length) {
  console.error("✗ Der Build ist nicht in Ordnung, nichts hochgeladen:\n  " + maengel.join("\n  "));
  process.exit(1);
}
console.log(`✓ Build ${nummer} geprüft: Startseite, Impressum, Für Lehrkräfte, Level.`);
const probe = process.argv.includes("--probe");

// je Datei eine Zeile „Exitcode<TAB>Pfad“ auf stdout, daraus wird gezählt
const zeilen = [`user = ${q(`${konf.username}:${konf.password}`)}`, "ftp-create-dirs", "silent", "show-error",
  String.raw`write-out = "%{exitcode}\t%{url_effective}\n"`];
const pfade = liste.map(alsPfad);
liste.forEach((datei, i) => {
  zeilen.push(`upload-file = ${q(datei)}`, `url = ${q(ziel + pfade[i].split("/").map(encodeURIComponent).join("/"))}`);
});

if (!probe) console.log(`Upload: ${liste.length} Dateien aus ${relative(wurzel, quelle)}/ nach ${konf.remotePath} …`);
// Schlüssel des Servers: beim ersten Mal per ssh-keyscan gemerkt (.vscode/upload-home, nicht im Git),
// danach prüft curl jede Verbindung dagegen
const heim = join(wurzel, ".vscode", "upload-home");
const bekannt = join(heim, ".ssh", "known_hosts");
if (!existsSync(bekannt)) {
  const scan = spawnSync("ssh-keyscan", ["-T", "10", "-t", "ed25519,rsa", "-p", String(konf.port ?? 22), konf.host], { encoding: "utf8" });
  if (!scan.stdout?.trim()) {
    console.error("Upload: Der Schlüssel des Servers ließ sich nicht abfragen (ssh-keyscan).");
    process.exit(1);
  }
  mkdirSync(dirname(bekannt), { recursive: true });
  writeFileSync(bekannt, scan.stdout);
  console.log("Upload: Schlüssel des Servers gemerkt.");
}
// ---------- Alte Programmdateien ----------
const PROGRAMM = /^(index|blockly)-[\w-]{8}\.(js|css)$/;
const umgebung = { ...process.env, CURL_HOME: heim, HOME: heim };
/** Ein Aufruf an den Server; liefert die Ausgabe oder null bei einem Fehler. */
function frage(...z) {
  const e = spawnSync(curl, ["-K", "-"], { input: [zeilen[0], "silent", "show-error", ...z].join("\n") + "\n", encoding: "utf8", env: umgebung, maxBuffer: 1 << 26 });
  if (e.status !== 0) console.error((e.stderr ?? "").trim());
  return e.status === 0 ? e.stdout : null;
}
const merkDatei = join(heim, "letzte-buildnummer.txt");
const neueNummer = (existsSync(merkDatei) ? readFileSync(merkDatei, "utf8").trim() : "") !== nummer;
// Die bisher veröffentlichte Startseite vor dem Hochladen lesen: Ihre Dateien bleiben noch eine Fassung lang liegen
const vorher = neueNummer ? frage(`url = ${q(ziel + "index.html")}`) : null;

function raeumeAuf() {
  if (!neueNummer) return;
  const davor = [...(vorher ?? "").matchAll(/assets\/([\w.-]+)/g)].map((m) => m[1]).filter((n) => PROGRAMM.test(n));
  const namen = frage("list-only", `url = ${q(ziel + "assets/")}`)?.split("\n").map((n) => n.trim());
  if (!davor.length || !namen) {
    console.error("Aufräumen übersprungen: Die vorige Fassung ließ sich nicht lesen.");
    return;
  }
  const bleiben = new Set([...davor, ...pfade.filter((x) => x.startsWith("assets/")).map((x) => x.slice(7))]);
  const alt = namen.filter((n) => PROGRAMM.test(n) && !bleiben.has(n));
  if (probe) {
    console.log(`Probe: ${alt.length} alte Programmdateien würden gelöscht, es bleiben: ${namen.filter((n) => PROGRAMM.test(n) && bleiben.has(n)).join(", ")}`);
    return;
  }
  const ordner = (konf.remotePath ?? "/").replace(/\/?$/, "/") + "assets/";
  if (alt.length && frage("list-only", ...alt.map((n) => `quote = ${q("rm " + ordner + n)}`), `url = ${q(ziel + "assets/")}`) === null) {
    console.error("Aufräumen nicht vollständig; beim nächsten Hochladen wird es wiederholt.");
    return;
  }
  writeFileSync(merkDatei, nummer + "\n");
  console.log(`✓ ${alt.length} alte Programmdateien vom Server gelöscht.`);
}
if (probe) {
  console.log(`Probe: ${liste.length} Dateien würden hochgeladen.`);
  raeumeAuf();
  process.exit(0);
}

const p = spawn(curl, ["-K", "-"], { stdio: ["pipe", "pipe", "pipe"], env: umgebung });
let aus = "";
let fehlerText = "";
p.stdout.on("data", (d) => { aus += d; });
p.stderr.on("data", (d) => { fehlerText += d; });
p.stdin.end(zeilen.join("\n") + "\n");
p.on("close", (code) => {
  const ergebnisse = aus.split("\n").filter(Boolean).map((z) => z.split("\t"));
  const ok = ergebnisse.filter(([c]) => c === "0").length;
  const fehlend = liste.length - ok;
  console.log(`${ok} von ${liste.length} Dateien hochgeladen.`);
  if (fehlend === 0 && code === 0) {
    console.log("✓ Alles hat geklappt.");
    raeumeAuf();
    process.exit(0);
  }
  const fehlgeschlagen = ergebnisse.filter(([c]) => c !== "0").map(([, url]) => {
    const i = liste.findIndex((_, k) => url?.endsWith(pfade[k].split("/").map(encodeURIComponent).join("/")));
    return i >= 0 ? pfade[i] : url;
  });
  if (fehlgeschlagen.length) console.error("Nicht hochgeladen:\n  " + fehlgeschlagen.join("\n  "));
  if (fehlerText.trim()) console.error(fehlerText.trim());
  console.error(`✗ Upload unvollständig: ${fehlend} Datei(en) fehlen (curl ${code}).`);
  process.exit(code || 1);
});
