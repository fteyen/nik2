// Freiwilliger Benutzer auf dem Server: Anlegen, Anmelden (nur Benutzername, Sperre pro Gerät),
// Statistik, eigene Level und eigene Anweisungen. Ohne Anmeldung liegt alles nur im Browser.

/** Lesezeichen eines Levels: g = geschafft, l = Merken (selbst gesetzt), p = vom Spiel vergeben,
 *  grenze = Gold-Grenze in Blöcken für eigene Level (im Editor eingetragen). */
export interface Lesezeichen {
  g?: boolean;
  /** bearbeitet: im Level wurde einmal ein Programm gestartet */
  b?: boolean;
  l?: boolean;
  p?: "gold" | "silber";
  grenze?: number;
}
export interface Statistik {
  /** Bestzeit je Level in Millisekunden (Spiel gegen die Zeit) */
  bestzeiten?: Record<string, number>;
  lesezeichen?: Record<string, Lesezeichen>;
  level: string[];
  sekunden: number;
  bloecke: number;
  zahnraeder: number;
  meter: number;
}
export interface ZuletztWelt {
  name: string;
  pfad: string;
  inhalt: string;
}
export interface Konto {
  name: string;
  vorname: string;
  /** zuletzt geöffnete Welt mit ihrem letzten Stand */
  zuletzt: ZuletztWelt | null;
  statistik: Statistik;
  anweisungen: Record<string, string>;
  /** Zeitpunkt der Einwilligung (Unix-Sekunden), 0 = noch nicht bestätigt (Benutzer von vor dem 05.11.2026) */
  einwilligung: number;
}
export interface LevelEintrag {
  name: string;
  geaendert: number;
}

const API = `${import.meta.env.BASE_URL}api/niki.php`;
const LEER: Statistik = { level: [], sekunden: 0, bloecke: 0, zahnraeder: 0, meter: 0 };
const ZAEHLER = ["sekunden", "bloecke", "zahnraeder", "meter"] as const;
type Zaehler = (typeof ZAEHLER)[number];

export class ServerFehler extends Error {}

function lies(schluessel: string): string | null {
  try {
    return localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}
function merke(schluessel: string, wert: string | null): void {
  try {
    if (wert === null) localStorage.removeItem(schluessel);
    else localStorage.setItem(schluessel, wert);
  } catch {
    /* Speicher nicht verfügbar */
  }
}
function liesJson<T>(schluessel: string, standard: T): T {
  try {
    const wert = JSON.parse(lies(schluessel) ?? "null") as T | null;
    return wert ?? standard;
  } catch {
    return standard;
  }
}

/** Ruft eine Aktion des Servers auf; ServerFehler, wenn er nicht erreichbar ist oder kein JSON liefert. */
export async function rufe(aktion: string, daten: object = {}, keepalive = false): Promise<Record<string, unknown>> {
  let antwort: Response;
  try {
    antwort = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Niki": "1" },
      credentials: "same-origin",
      body: JSON.stringify({ aktion, ...daten }),
      keepalive,
    });
  } catch {
    throw new ServerFehler("Der Server ist nicht erreichbar.");
  }
  let json: Record<string, unknown>;
  try {
    json = (await antwort.json()) as Record<string, unknown>;
  } catch {
    throw new ServerFehler("Der Server ist nicht erreichbar.");
  }
  if (json.abgemeldet) abgemeldetVomServer();
  return json;
}

// ---------- Zustand ----------

let konto: Konto | null = null;
let serverVerfuegbar = false;
/** Zuwachs der Statistik, der noch nicht auf dem Server ist. */
let ausstehend: Statistik = { ...LEER, level: [] };
let anweisungenGeaendert = false;
let zuletztNeu: ZuletztWelt | null = null;

/** Merkt sich die aktuelle Welt als zuletzt geöffnete (nur angemeldet; wird mit dem nächsten Speichern übertragen). */
export function setzeZuletzt(z: ZuletztWelt): void {
  if (!konto) return;
  konto.zuletzt = z;
  zuletztNeu = z;
}
let beimAbmelden: (() => void) | null = null;

export const angemeldet = () => konto;
export const verfuegbar = () => serverVerfuegbar;
export function wennAbgemeldet(f: () => void): void {
  beimAbmelden = f;
}
function abgemeldetVomServer(): void {
  if (!konto) return;
  konto = null;
  beimAbmelden?.();
}

/** Beim Start: Gibt es den Server, und ist noch jemand angemeldet (Sitzung im Browser)? */
export async function pruefeServer(): Promise<Konto | null> {
  try {
    // Werkstatt (Fabian 09.12.): Gäste je Tag, Gerät und Darstellung – ohne Kennung, nur einmal je Browser-Sitzung;
    // der Merker bleibt im Browser, gezählt werden nur Tagessummen
    let sitzung = false;
    try {
      sitzung = sessionStorage.getItem("niki.gast") !== "1";
      sessionStorage.setItem("niki.gast", "1");
    } catch {
      sitzung = false;
    }
    const h = document.documentElement;
    // Figur nur zählen, wenn sie selbst gewählt wurde (Fabian 17.12.); ohne Wahl gibt es keinen Eintrag
    const gewaehlt = lies("niki-figur");
    const zaehlen = sitzung
      ? { gast: true, art: matchMedia("(pointer: coarse)").matches ? "tablet" : "pc", thema: h.classList.contains("dos") || h.classList.contains("kontrast") ? "kontrast" : h.dataset.thema === "dunkel" ? "dunkel" : "hell", ...(gewaehlt === null ? {} : { figur: String(Math.min(5, Math.max(0, Number(gewaehlt) || 0))) }) }
      : {};
    const a = await rufe("ich", zaehlen);
    serverVerfuegbar = a.ok === true;
    if (a.angemeldet) konto = alsKonto(a);
  } catch {
    serverVerfuegbar = false;
  }
  return konto;
}

function alsKonto(a: Record<string, unknown>): Konto {
  const s = (a.statistik ?? {}) as Partial<Statistik>;
  const anweisungen = a.anweisungen && typeof a.anweisungen === "object" && !Array.isArray(a.anweisungen) ? (a.anweisungen as Record<string, string>) : {};
  const z = a.zuletzt as Partial<ZuletztWelt> | null | undefined;
  const zuletzt = z && typeof z.inhalt === "string" ? { name: String(z.name ?? "welt.xml"), pfad: String(z.pfad ?? ""), inhalt: z.inhalt } : null;
  return { name: String(a.name), vorname: String(a.vorname), zuletzt, statistik: { ...LEER, ...s, level: s.level ?? [] }, anweisungen, einwilligung: Number(a.einwilligung) || 0 };
}

// ---------- Sperre pro Gerät ----------

export function geraetId(): string {
  let id = lies("niki.geraet");
  if (!id || !/^[a-z0-9]{8,40}$/.test(id)) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("");
    merke("niki.geraet", id);
  }
  return id;
}
/** Restliche Sekunden der Anmeldesperre auf diesem Gerät. */
export function sperreRest(): number {
  const bis = Number(lies("niki.sperre") ?? 0);
  return Math.max(0, Math.ceil((bis - Date.now()) / 1000));
}

export type Ergebnis = { ok: true; konto: Konto; vorher?: number } | { ok: false; fehler: string; gesperrt?: number };

export async function anmelden(name: string): Promise<Ergebnis> {
  const rest = sperreRest();
  if (rest > 0) return { ok: false, fehler: "Die Anmeldung ist kurz gesperrt.", gesperrt: rest };
  const a = await rufe("anmelden", { name: name.trim().toLowerCase(), geraet: geraetId() });
  if (a.ok !== true) {
    const gesperrt = Number(a.gesperrt ?? 0);
    if (gesperrt > 0) merke("niki.sperre", String(Date.now() + gesperrt * 1000));
    return { ok: false, fehler: String(a.fehler ?? "Die Anmeldung hat nicht geklappt."), gesperrt };
  }
  merke("niki.sperre", null);
  konto = alsKonto(a);
  return { ok: true, konto, vorher: Number(a.vorher) || undefined };
}

/** Vorname für die Urkunde ohne Anmeldung: Eingabeprüfung auf dem Server (wie beim Anlegen), nichts wird gespeichert.
 *  null: der Server ist nicht erreichbar. */
export async function vornamePruefen(vorname: string): Promise<{ ok: true; vorname: string } | { ok: false; fehler: string } | null> {
  try {
    const a = await rufe("vorname_pruefen", { vorname });
    return a.ok === true && typeof a.vorname === "string" ? { ok: true, vorname: a.vorname } : { ok: false, fehler: String(a.fehler ?? "Dieser Vorname geht nicht.") };
  } catch {
    return null;
  }
}

export async function anlegen(vorname: string): Promise<Ergebnis> {
  // nur mit gesetztem Häkchen (Einwilligung), der Server prüft es noch einmal
  const a = await rufe("anlegen", { vorname, geraet: geraetId(), einwilligung: true });
  if (a.ok !== true) return { ok: false, fehler: String(a.fehler ?? "Das Anlegen hat nicht geklappt.") };
  konto = alsKonto(a);
  return { ok: true, konto };
}

/** Einwilligung nachholen (Benutzer von vor dem 05.11.2026, einmal beim Anmelden) */
export async function einwilligen(): Promise<void> {
  const a = await rufe("einwilligen");
  if (a.ok !== true) throw new ServerFehler(String(a.fehler ?? "Das hat nicht geklappt."));
  if (konto) konto.einwilligung = Number(a.einwilligung) || Math.floor(Date.now() / 1000);
}

/** DSGVO-Auskunft: Text und Dateiname vom Server */
export async function auskunft(): Promise<{ datei: string; text: string }> {
  await sende().catch(() => undefined); // zuerst den neuesten Stand speichern
  const a = await rufe("auskunft");
  if (a.ok !== true || typeof a.text !== "string") throw new ServerFehler(String(a.fehler ?? "Die Auskunft konnte nicht erstellt werden."));
  return { datei: String(a.datei ?? "niki-neo-auskunft.txt"), text: a.text };
}

export async function abmelden(): Promise<void> {
  await sende().catch(() => undefined);
  zuletztNeu = null;
  konto = null;
  await rufe("abmelden").catch(() => undefined);
}

export async function loeschen(vorname: string): Promise<{ ok: boolean; fehler?: string }> {
  const a = await rufe("loeschen", { vorname });
  if (a.ok !== true) return { ok: false, fehler: String(a.fehler ?? "Das Löschen hat nicht geklappt.") };
  konto = null;
  ausstehend = { ...LEER, level: [] };
  return { ok: true };
}

/** Benutzername so, wie der Server ihn bildet (Anfang): für die Vorschau beim Anlegen. */
export { namensanfang } from "./namen";

// ---------- Statistik ----------

/** Statistik ohne Anmeldung (lokal) bzw. des angemeldeten Benutzers. */
export function statistik(): Statistik {
  if (konto) return konto.statistik;
  const s = liesJson<Partial<Statistik>>("niki.statistik", {});
  return { ...LEER, ...s, level: s.level ?? [] };
}
function speichereLokal(s: Statistik): void {
  merke("niki.statistik", JSON.stringify(s));
}
export function zaehle(feld: Zaehler, n = 1): void {
  if (konto) {
    konto.statistik[feld] += n;
    ausstehend[feld] += n;
  } else {
    const s = statistik();
    s[feld] += n;
    speichereLokal(s);
  }
}
export function geschafft(level: string): void {
  const s = statistik();
  if (s.level.includes(level)) return;
  s.level.push(level);
  if (konto) ausstehend.level.push(level);
  else speichereLokal(s);
}
/** Statistik auf 0 setzen (auf dem Server bzw. auf diesem Gerät). */
export async function statistikZuruecksetzen(): Promise<void> {
  if (konto) {
    const a = await rufe("statistik_zuruecksetzen");
    if (a.ok !== true) throw new ServerFehler(String(a.fehler ?? "Das Zurücksetzen hat nicht geklappt."));
    konto.statistik = { ...LEER, level: [] };
    ausstehend = { ...LEER, level: [] };
  } else merke("niki.statistik", null);
}

/** Bestzeit des Levels (ms) oder undefined. */
export function bestzeit(level: string): number | undefined {
  const b = statistik().bestzeiten;
  return b && !Array.isArray(b) ? b[level] : undefined;
}
/** Neue Bestzeit merken: angemeldet beim Benutzer (mit dem nächsten Speichern), sonst im Browser. */
export function setzeBestzeit(level: string, ms: number): void {
  if (konto) {
    const b = konto.statistik.bestzeiten && !Array.isArray(konto.statistik.bestzeiten) ? konto.statistik.bestzeiten : {};
    b[level] = ms;
    konto.statistik.bestzeiten = b;
    neueBestzeiten[level] = ms;
  } else {
    const s = statistik();
    s.bestzeiten = { ...(s.bestzeiten && !Array.isArray(s.bestzeiten) ? s.bestzeiten : {}), [level]: ms };
    speichereLokal(s);
  }
}
let neueBestzeiten: Record<string, number> = {};

// ---------- Lesezeichen ----------
/** Lesezeichen des Benutzers bzw. Geräts; das abgeschaffte „Gewicht“ (früher „schwer“, Schlüssel s) wird dabei entfernt. */
const lzTabelle = (s: Statistik): Record<string, Lesezeichen> => {
  const t = s.lesezeichen && !Array.isArray(s.lesezeichen) ? s.lesezeichen : {};
  for (const [level, e] of Object.entries(t) as [string, Lesezeichen & { s?: boolean }][]) {
    if (!("s" in e)) continue;
    delete e.s;
    if (!Object.keys(e).length) delete t[level];
  }
  return t;
};
export function alleLesezeichen(): Record<string, Lesezeichen> {
  return lzTabelle(statistik());
}
export function lesezeichen(level: string): Lesezeichen {
  return { ...(alleLesezeichen()[level] ?? {}) };
}
/** Ändert Lesezeichen; Gold ersetzt Silber, nie umgekehrt. Angemeldet geht es mit dem nächsten Speichern an den Server. */
export function setzeLesezeichen(level: string, aenderung: Lesezeichen): Lesezeichen {
  const s = statistik();
  const alle = { ...lzTabelle(s) };
  const neu: Lesezeichen = { ...(alle[level] ?? {}), ...aenderung };
  if (alle[level]?.p === "gold" && aenderung.p === "silber") neu.p = "gold";
  for (const k of Object.keys(neu) as (keyof Lesezeichen)[]) if (neu[k] === undefined || neu[k] === false) delete neu[k];
  if (Object.keys(neu).length) alle[level] = neu;
  else delete alle[level];
  s.lesezeichen = alle;
  if (konto) neueLesezeichen[level] = { g: !!neu.g, l: !!neu.l, ...(neu.b ? { b: true } : {}), ...(neu.p ? { p: neu.p } : {}), ...(neu.grenze ? { grenze: neu.grenze } : {}) };
  else speichereLokal(s);
  return neu;
}
/** Anzahl goldener und silberner Lesezeichen (je Level zählt das beste Band). */
/** Pfade der mitgelieferten Level (aus index.json); nur sie zählen für Gold, Silber und den Rang. */
let vorgegeben: Set<string> | null = null;
export function setzeVorgegebene(pfade: Set<string>): void {
  vorgegeben = pfade;
}
export const vorgegebeneBekannt = () => vorgegeben !== null;
export function baender(s: Statistik = statistik()): { gold: number; silber: number } {
  const werte = Object.entries(lzTabelle(s))
    .filter(([level]) => vorgegeben?.has(level))
    .map(([, l]) => l);
  return { gold: werte.filter((l) => l.p === "gold").length, silber: werte.filter((l) => l.p === "silber").length };
}
let neueLesezeichen: Record<string, Lesezeichen> = {};

/** Umbenannte Beispiel-Level: Bestzeiten und Lesezeichen ziehen auf den neuen Pfad um. */
const UMBENANNT: Record<string, string> = { "Zeit-Tunnel-Zickzack.xml": "Zickzack.xml", "Zeit-Tunnel-Haken.xml": "Haken.xml" };
export function zieheLevelUm(): void {
  const s = statistik();
  const b = s.bestzeiten && !Array.isArray(s.bestzeiten) ? s.bestzeiten : {};
  const lz = lzTabelle(s);
  for (const [alt, neu] of Object.entries(UMBENANNT)) {
    if (b[alt] !== undefined && (b[neu] === undefined || b[alt] < b[neu])) setzeBestzeit(neu, b[alt]);
    if (lz[alt] && !lz[neu]) setzeLesezeichen(neu, lz[alt]);
    if (s.level.includes(alt)) geschafft(neu);
  }
}

/** Zuwachs und geänderte Anweisungen an den Server schicken (nur angemeldet). */
export async function sende(beimVerlassen = false): Promise<void> {
  if (!konto) return;
  const zuwachs = ausstehend;
  const bestzeiten = neueBestzeiten;
  neueBestzeiten = {};
  if (Object.keys(bestzeiten).length) zuwachs.bestzeiten = bestzeiten;
  const lz = neueLesezeichen;
  neueLesezeichen = {};
  if (Object.keys(lz).length) zuwachs.lesezeichen = lz;
  const etwas = ZAEHLER.some((f) => zuwachs[f] > 0) || zuwachs.level.length > 0 || anweisungenGeaendert || zuletztNeu || Object.keys(bestzeiten).length > 0 || Object.keys(lz).length > 0;
  if (!etwas) return;
  ausstehend = { ...LEER, level: [] };
  const mitAnweisungen = anweisungenGeaendert;
  anweisungenGeaendert = false;
  const zuletzt = zuletztNeu;
  zuletztNeu = null;
  try {
    const a = await rufe(
      "speichern",
      { statistik: zuwachs, ...(mitAnweisungen ? { anweisungen: konto.anweisungen } : {}), ...(zuletzt ? { zuletzt } : {}) },
      beimVerlassen,
    );
    if (a.ok !== true) throw new ServerFehler(String(a.fehler));
  } catch (e) {
    // Später noch einmal versuchen
    for (const f of ZAEHLER) ausstehend[f] += zuwachs[f];
    ausstehend.level.push(...zuwachs.level);
    anweisungenGeaendert ||= mitAnweisungen;
    zuletztNeu ??= zuletzt;
    neueBestzeiten = { ...bestzeiten, ...neueBestzeiten };
    neueLesezeichen = { ...lz, ...neueLesezeichen };
    throw e;
  }
}
window.setInterval(() => void sende().catch(() => undefined), 30_000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void sende(true).catch(() => undefined);
});

/** Ein Spaß-Fakt aus der eigenen Statistik, nur mit nachprüfbaren Vergleichen. */
export function spassFakt(s: Statistik): string | null {
  const fakten: string[] = [];
  const m = s.meter;
  if (m >= 42_195) fakten.push(`Niki ist für dich schon ${(m / 1000).toFixed(1).replace(".", ",")} km gefahren, mehr als ein Marathon (42,195 km)!`);
  else if (m >= 330) fakten.push(`Niki ist für dich schon ${m} m gefahren. Das ist mehr, als der Eiffelturm hoch ist (330 m).`);
  else if (m >= 105) fakten.push(`Niki ist für dich schon ${m} m gefahren, das sind ${(m / 105).toFixed(1).replace(".", ",")} Fußballfelder (je 105 m).`);
  else if (m > 0) fakten.push(`Niki ist für dich schon ${m} m gefahren. Bis zur Länge eines Fußballfelds (105 m) fehlen noch ${105 - m} m.`);
  if (s.zahnraeder > 0) fakten.push(`Du hast schon ${s.zahnraeder} ${s.zahnraeder === 1 ? "Zahnrad" : "Zahnräder"} eingesammelt.`);
  if (s.bloecke > 0) fakten.push(`Du hast schon ${s.bloecke} ${s.bloecke === 1 ? "Block" : "Blöcke"} gesetzt.`);
  const min = Math.floor(s.sekunden / 60);
  if (min >= 45) fakten.push(`Du hast schon ${min} Minuten mit Niki programmiert, das sind ${(min / 45).toFixed(1).replace(".", ",")} Schulstunden.`);
  else if (min > 0) fakten.push(`Du hast schon ${min} ${min === 1 ? "Minute" : "Minuten"} mit Niki programmiert.`);
  if (s.level.length > 0) fakten.push(`Du hast schon ${s.level.length} ${s.level.length === 1 ? "Level" : "Level"} geschafft.`);
  const { gold, silber } = baender(s);
  if (gold > 0) fakten.push(`Du hast schon ${gold === 1 ? "einmal" : `${gold}-mal`} Gold.`);
  else if (silber > 0) fakten.push(`Du hast schon ${silber === 1 ? "einmal" : `${silber}-mal`} Silber. Mit weniger Blöcken und einer Schleife gibt es Gold.`);
  return fakten.length ? fakten[Math.floor(Math.random() * fakten.length)] : null;
}

export function begruessung(k: Konto, vorher?: number): string {
  const fakt = spassFakt(k.statistik);
  if (!vorher) return `Willkommen bei Niki, ${k.vorname}!${fakt ? ` ${fakt}` : ""}`;
  const tag = new Date(vorher * 1000).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return `Hallo ${k.vorname}! Du warst zuletzt am ${tag} hier.${fakt ? ` ${fakt}` : ""}`;
}

// ---------- Eigene Anweisungen ----------

export function anweisungen(): Record<string, string> {
  return konto ? konto.anweisungen : liesJson<Record<string, string>>("niki.anweisungen", {});
}
export function setzeAnweisungen(alle: Record<string, string>): void {
  if (konto) {
    if (JSON.stringify(alle) === JSON.stringify(konto.anweisungen)) return;
    konto.anweisungen = alle;
    anweisungenGeaendert = true;
  } else merke("niki.anweisungen", JSON.stringify(alle));
}

// ---------- Meine Level und Meine Anweisungen ----------
// Beides sind benannte Sammlungen: angemeldet auf dem Server, sonst nur im Browser dieses Geräts.

export type Sammlung = "level" | "anweisungen";
type Lokal = Record<string, { inhalt: string; geaendert: number }>;
export const MAX_LEVEL = 9;
export const MAX_ANWEISUNGEN = 9;
const SPEICHER: Record<Sammlung, string> = { level: "niki.meinelevel", anweisungen: "niki.meineanweisungen" };
const lokal = (art: Sammlung) => liesJson<Lokal>(SPEICHER[art], {});
const WORT: Record<Sammlung, { eins: string; viele: string; max: number; ort: string; ein: string }> = {
  level: { eins: "Dieses Level", viele: "eigene Level", max: MAX_LEVEL, ort: "Meine Level", ein: "eines" },
  anweisungen: { eins: "Diese Anweisungen", viele: "gespeicherte Anweisungen", max: MAX_ANWEISUNGEN, ort: "Meine Anweisungen", ein: "welche" },
};

export async function sammlungListe(art: Sammlung): Promise<LevelEintrag[]> {
  if (art === "anweisungen") await uebernimmBisherigeAnweisungen();
  if (konto) {
    const a = await rufe(`${art}_liste`);
    if (a.ok !== true) throw new ServerFehler(String(a.fehler));
    return ((a.level ?? a.liste) as { name: string; geaendert: number | string }[]).map((l) => ({ name: l.name, geaendert: Number(l.geaendert) }));
  }
  return Object.entries(lokal(art))
    .map(([name, l]) => ({ name, geaendert: l.geaendert }))
    .sort((a, b) => b.geaendert - a.geaendert);
}
export async function sammlungLaden(art: Sammlung, name: string): Promise<string> {
  if (konto) {
    const a = await rufe(`${art}_laden`, { name });
    if (a.ok !== true) throw new ServerFehler(String(a.fehler));
    return String(a.inhalt);
  }
  const l = lokal(art)[name];
  if (!l) throw new ServerFehler(`${WORT[art].eins} gibt es nicht mehr.`);
  return l.inhalt;
}
/** Speichert unter dem Namen; vorhanden: true, wenn es den Namen schon gibt und nicht überschrieben werden soll. */
export async function sammlungSpeichern(art: Sammlung, name: string, inhalt: string, ueberschreiben: boolean): Promise<{ ok: boolean; vorhanden?: boolean; fehler?: string; name?: string }> {
  if (konto) {
    const a = await rufe(`${art}_speichern`, { name, inhalt, ueberschreiben });
    // der Server prüft den Namen und gibt ihn (ggf. geändert) zurück
    return { ok: a.ok === true, vorhanden: a.vorhanden === true, fehler: a.ok === true ? undefined : String(a.fehler), name: typeof a.name === "string" ? a.name : name };
  }
  const alle = lokal(art);
  if (alle[name] && !ueberschreiben) return { ok: false, vorhanden: true };
  if (!alle[name] && Object.keys(alle).length >= WORT[art].max) return { ok: false, fehler: `Du hast schon ${WORT[art].max} ${WORT[art].viele}. Lösche erst ${WORT[art].ein} in „${WORT[art].ort}“, dann kannst du Neues speichern. Einen vorhandenen Namen kannst du überschreiben.` };
  alle[name] = { inhalt, geaendert: Math.floor(Date.now() / 1000) };
  merke(SPEICHER[art], JSON.stringify(alle));
  return { ok: true };
}
export async function sammlungLoeschen(art: Sammlung, name: string): Promise<void> {
  if (konto) {
    const a = await rufe(`${art}_loeschen`, { name });
    if (a.ok !== true) throw new ServerFehler(String(a.fehler));
    return;
  }
  const alle = lokal(art);
  delete alle[name];
  merke(SPEICHER[art], JSON.stringify(alle));
}
export const levelListe = () => sammlungListe("level");
export const levelLaden = (name: string) => sammlungLaden("level", name);
export const levelSpeichern = (name: string, inhalt: string, ueberschreiben: boolean) => sammlungSpeichern("level", name, inhalt, ueberschreiben);
export const levelLoeschen = (name: string) => sammlungLoeschen("level", name);

/** Früher wurden die eigenen Anweisungen automatisch mitgeführt. Diese Bibliothek wird einmal zu einer
 *  gespeicherten Sammlung „Bisherige Anweisungen“ und danach geleert. */
const BISHERIGE = "Bisherige Anweisungen";
async function uebernimmBisherigeAnweisungen(): Promise<void> {
  const alt = anweisungen();
  const xmls = Object.values(alt);
  if (!xmls.length) return;
  const inhalt = `<xml xmlns="https://developers.google.com/blockly/xml">${xmls.join("")}</xml>`;
  const r = await sammlungSpeichern("anweisungen", BISHERIGE, inhalt, false);
  if (r.ok || r.vorhanden) setzeAnweisungen({});
}

// ---------- Übernehmen der Daten ohne Anmeldung ----------

/** Was ohne Anmeldung auf diesem Gerät liegt und in den Benutzer übernommen werden kann. */
export function lokaleDaten(): { level: number; anweisungen: number; statistik: boolean; baender: number } {
  const s = liesJson<Partial<Statistik>>("niki.statistik", {});
  const etwas = ZAEHLER.some((f) => (s[f] ?? 0) > 0) || (s.level?.length ?? 0) > 0;
  // Silber und Gold, die auf dem Gerät erspielt wurden
  const baender = Object.values(s.lesezeichen ?? {}).filter((z) => z && (z.p === "gold" || z.p === "silber")).length;
  return { level: Object.keys(lokal("level")).length, anweisungen: Object.keys(lokal("anweisungen")).length + (Object.keys(liesJson("niki.anweisungen", {})).length ? 1 : 0), statistik: etwas, baender };
}

/** Übernimmt Level, Anweisungen und Statistik vom Gerät in den angemeldeten Benutzer und leert sie lokal. */
export async function uebernimmLokaleDaten(): Promise<{ level: number; fehler: string[] }> {
  if (!konto) return { level: 0, fehler: [] };
  const fehler: string[] = [];
  let anzahl = 0;
  // Bisherige (automatisch mitgeführte) Anweisungen des Geräts zuerst als Sammlung auf das Gerät legen
  const altGeraet = liesJson<Record<string, string>>("niki.anweisungen", {});
  if (Object.keys(altGeraet).length) {
    const alle = lokal("anweisungen");
    let ziel = BISHERIGE;
    for (let i = 2; alle[ziel]; i++) ziel = `${BISHERIGE} (${i})`;
    alle[ziel] = { inhalt: `<xml xmlns="https://developers.google.com/blockly/xml">${Object.values(altGeraet).join("")}</xml>`, geaendert: Math.floor(Date.now() / 1000) };
    merke(SPEICHER.anweisungen, JSON.stringify(alle));
    merke("niki.anweisungen", null);
  }
  for (const art of ["level", "anweisungen"] as const) {
    const eigene = lokal(art);
    const vorhanden = new Set((await sammlungListe(art)).map((l) => l.name));
    for (const [name, l] of Object.entries(eigene)) {
      let ziel = name;
      for (let i = 2; vorhanden.has(ziel); i++) ziel = `${name} (${i})`;
      const r = await sammlungSpeichern(art, ziel, l.inhalt, false);
      if (r.ok) {
        if (art === "level") anzahl++;
        vorhanden.add(ziel);
        delete eigene[name];
      } else fehler.push(`${name}: ${r.fehler ?? "nicht gespeichert"}`);
    }
    merke(SPEICHER[art], Object.keys(eigene).length ? JSON.stringify(eigene) : null);
  }
  // Statistik als Zuwachs
  const s = liesJson<Partial<Statistik>>("niki.statistik", {});
  for (const f of ZAEHLER) zaehle(f, Math.max(0, Math.floor(s[f] ?? 0)));
  for (const l of s.level ?? []) geschafft(l);
  for (const [l, lz] of Object.entries(s.lesezeichen && !Array.isArray(s.lesezeichen) ? s.lesezeichen : {})) setzeLesezeichen(l, lz);
  for (const [l, ms] of Object.entries(s.bestzeiten && !Array.isArray(s.bestzeiten) ? s.bestzeiten : {})) {
    const jetzt = bestzeit(l);
    if (jetzt === undefined || ms < jetzt) setzeBestzeit(l, ms);
  }
  merke("niki.statistik", null);
  await sende().catch(() => fehler.push("Die Statistik wird später übertragen."));
  return { level: anzahl, fehler };
}
