// Lädt dist/ per SFTP auf den Server, wie „SFTP: Sync Local → Remote“ in VSCodium.
// Zugangsdaten kommen aus .vscode/sftp.json (nicht im Git). Auf dem Server wird nichts gelöscht,
// Dateien, die nicht in dist/ liegen (z. B. api/config.php), bleiben unberührt.
// Das Passwort geht nur über stdin an curl, nie auf die Kommandozeile oder in die Ausgabe.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { spawn } from "node:child_process";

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

const zeilen = [`user = ${q(`${konf.username}:${konf.password}`)}`, "ftp-create-dirs", "silent", "show-error", "fail"];
for (const datei of liste) {
  const pfad = relative(quelle, datei).split("\\").map(encodeURIComponent).join("/");
  zeilen.push(`upload-file = ${q(datei)}`, `url = ${q(ziel + pfad)}`);
}

console.log(`Upload: ${liste.length} Dateien aus ${relative(wurzel, quelle)}/ nach ${konf.remotePath} …`);
const p = spawn(curl, ["-K", "-"], { stdio: ["pipe", "inherit", "inherit"] });
p.stdin.end(zeilen.join("\n") + "\n");
p.on("close", (code) => {
  if (code === 0) console.log("Upload fertig.");
  else console.error(`Upload fehlgeschlagen (curl ${code}).`);
  process.exit(code ?? 1);
});
