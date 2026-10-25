// Lädt dist/ per SFTP auf den Server, wie „SFTP: Sync Local → Remote“ in VSCodium.
// Zugangsdaten kommen aus .vscode/sftp.json (nicht im Git). Auf dem Server wird nichts gelöscht,
// Dateien, die nicht in dist/ liegen (z. B. api/config.php), bleiben unberührt.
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
const liste = dateien(quelle);

// je Datei eine Zeile „Exitcode<TAB>Pfad“ auf stdout, daraus wird gezählt
const zeilen = [`user = ${q(`${konf.username}:${konf.password}`)}`, "ftp-create-dirs", "silent", "show-error",
  String.raw`write-out = "%{exitcode}\t%{url_effective}\n"`];
const pfade = liste.map((datei) => relative(quelle, datei).split("\\").join("/"));
liste.forEach((datei, i) => {
  zeilen.push(`upload-file = ${q(datei)}`, `url = ${q(ziel + pfade[i].split("/").map(encodeURIComponent).join("/"))}`);
});

console.log(`Upload: ${liste.length} Dateien aus ${relative(wurzel, quelle)}/ nach ${konf.remotePath} …`);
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
const p = spawn(curl, ["-K", "-"], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, CURL_HOME: heim, HOME: heim } });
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
