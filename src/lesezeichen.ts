// Lesezeichen je Level: „geschafft“ und „Merken“ setzt man selbst, Gold oder Silber vergibt das Spiel.
// Gezeichnet als Bänder mit Kerbe unten (senkrecht), wie in der Vorlage V3/K3.
import type { Lesezeichen } from "./konto";

/** g = geschafft, l = Merken */
export type Band = "g" | "l" | "gold" | "silber";

const zahnradPfad = (z: number, ro: number, ri: number): string => {
  let s = "";
  const st = (2 * Math.PI) / z;
  for (let i = 0; i < z; i++) {
    const a = i * st - Math.PI / 2;
    [
      [a, ri],
      [a + 0.15 * st, ro],
      [a + 0.5 * st, ro],
      [a + 0.65 * st, ri],
    ].forEach(([b, r], j) => (s += (i || j ? "L" : "M") + (r * Math.cos(b)).toFixed(2) + " " + (r * Math.sin(b)).toFixed(2)));
  }
  return s + "Z";
};
const HAKEN = (c: string) => `<path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
// Merken: Stern
const MERKEN = (c: string) =>
  `<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
const ZAHN = (c: string, h: string) => `<path d="${zahnradPfad(9, 9.5, 7.4)}" transform="translate(12 12)" fill="${c}"/><circle cx="12" cy="12" r="3.2" fill="${h}"/>`;
const METALL: Record<"gold" | "silber" | "diamant", [string, string, string, string]> = {
  diamant: ["#f2fdff", "#6cc8f0", "#1f6fae", "#1f6fae"],
  gold: ["#ffe680", "#d39a12", "#8f6508", "#7a5200"],
  silber: ["#ffffff", "#a3adbb", "#5f6876", "#4a5260"],
};
let nummer = 0;

/** Ein senkrechtes Band. an: eingeschaltet (lang, farbig); breite in px, lang/kurz: Länge an/aus. */
export function band(art: Band, an: boolean, lang: number, kurz: number, dunkel: boolean, breite = 34): string {
  const id = `lzb${nummer++}`;
  const L = an ? lang : kurz;
  const W = breite;
  const metall = art === "gold" || art === "silber" ? METALL[art] : null;
  let fill: string;
  let symbol: string;
  if (metall) {
    fill = `url(#${id})`;
    symbol = ZAHN(metall[3], metall[0]);
  } else {
    fill = an ? (art === "g" ? "#3e8e41" : "#f2b705") : dunkel ? "#46536f" : "#d6dce6";
    // auf Gelb ist ein dunkles Symbol besser zu sehen
    const c = an ? (art === "l" ? "#5a4300" : "#fff") : dunkel ? "#9aa3b8" : "#8a93a3";
    symbol = art === "g" ? HAKEN(c) : MERKEN(c);
  }
  const defs = metall
    ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metall[0]}"/><stop offset=".55" stop-color="${metall[1]}"/><stop offset="1" stop-color="${metall[0]}"/></linearGradient></defs>`
    : "";
  const rand = metall ? ` stroke="${metall[2]}" stroke-width="1"` : "";
  const kerbe = Math.max(4, Math.round((9 * W) / 34));
  const massstab = (0.92 * W) / 34;
  const symbolGroesse = 24 * massstab;
  return `<svg class="lz-band" width="${W}" height="${L}" viewBox="0 0 ${W} ${L}" aria-hidden="true">${defs}<path d="M0.5 0H${W - 0.5}V${L}L${W / 2} ${L - kerbe}L.5 ${L}Z" fill="${fill}"${rand}/><g transform="translate(${(W - symbolGroesse) / 2} ${Math.max(2, L - kerbe - symbolGroesse - 4)}) scale(${massstab})">${symbol}</g></svg>`;
}

/** Lesezeichen C2: Band, das von unten aus dem roten Rand ragt; Kerbe und Symbol oben. L = ganze Länge (inkl. 4 px im Rand). */
export function bandKopf(art: Band, an: boolean, L: number, W: number, dunkel: boolean): string {
  const id = `lzk${nummer++}`;
  const metall = art === "gold" || art === "silber" ? METALL[art] : null;
  let fill: string;
  let symbol: string;
  if (metall) {
    fill = `url(#${id})`;
    symbol = ZAHN(metall[3], metall[0]);
  } else {
    fill = an ? (art === "g" ? "#3e8e41" : "#f2b705") : dunkel ? "#46536f" : "#c9d0db";
    const c = an ? (art === "l" ? "#5a4300" : "#fff") : dunkel ? "#9aa3b8" : "#7d8696";
    symbol = art === "g" ? HAKEN(c) : MERKEN(c);
  }
  const defs = metall
    ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metall[0]}"/><stop offset=".55" stop-color="${metall[1]}"/><stop offset="1" stop-color="${metall[0]}"/></linearGradient></defs>`
    : "";
  const k = Math.round((9 * W) / 34);
  const s = (0.92 * W) / 34;
  const g = 24 * s;
  return `<svg class="lz-band" width="${W}" height="${L}" viewBox="0 0 ${W} ${L}" aria-hidden="true">${defs}<path d="M0 0L${W / 2} ${k}L${W} 0V${L}H0Z" fill="${fill}"/><g transform="translate(${(W - g) / 2} ${k - 1}) scale(${s})">${symbol}</g></svg>`;
}

/** Metall-Zahnrad (z. B. 20 px im Benutzer-Menü). */
export function metallZahnrad(art: "gold" | "silber" | "diamant", groesse: number, dunkel: boolean): string {
  const id = `lzz${nummer++}`;
  const [a, b, r] = METALL[art];
  if (art === "diamant")
    return `<svg class="metall-zahnrad" width="${groesse}" height="${groesse}" viewBox="-16 -16 32 32" aria-hidden="true" style="overflow:visible"><path d="${zahnradPfad(10, 15, 12)}" fill="${b}" stroke="${r}" stroke-width="1.2"/><path d="M-15 0L0 -15L15 0L0 15Z" fill="#fff" opacity=".25"/><circle r="4.5" fill="${a}"/>${stern(-8, -9, 4)}</svg>`;
  return `<svg class="metall-zahnrad" width="${groesse}" height="${groesse}" viewBox="-16 -16 32 32" aria-hidden="true"><defs><radialGradient id="${id}" cx=".32" cy=".28" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><path d="${zahnradPfad(10, 15, 12.2)}" fill="url(#${id})" stroke="${r}" stroke-width="1.2" stroke-linejoin="round"/><circle r="4.6" fill="${dunkel ? "#2c3750" : "#fff"}" stroke="${r}" stroke-width="1.2"/></svg>`;
}

// Diamant: vierzackiger Funkelstern und Facetten (helle Linien zu den Zahnmitten)
const stern = (x: number, y: number, r: number) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="#fff"/>`;
function facetten(z: number, ro: number, ri: number): string {
  let s = "";
  const st = (2 * Math.PI) / z;
  for (let i = 0; i < z; i++) {
    const a = i * st - Math.PI / 2 + 0.325 * st;
    s += `M0 0L${(ro * Math.cos(a)).toFixed(2)} ${(ro * Math.sin(a)).toFixed(2)}`;
  }
  return `<path d="${s}" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/><circle r="${ri * 0.82}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".6"/>`;
}

/** Rang aus der Zahl der Bänder (nur vorgegebene Level): Silberkranz ab 10 Leveln mit Band, Goldkranz ab 15 Gold, Diamantkranz ab 35 Gold. */
export interface Rang {
  art: "gold" | "silber" | "diamant" | null;
  /** Rangstufe 0–3 (für „einmal je Rang feiern“) */
  stufe: number;
  name: string;
  /** Weg zum nächsten Rang: [jetzt, Ziel, Hinweis] */
  weiter: [number, number, string] | null;
}
export function rang(gold: number, silber: number): Rang {
  const baender = gold + silber;
  // Rang: Schrauber, Programmierer, Robotik-Profi (Aussehen: Silber-, Gold-, Diamantkranz)
  if (gold >= 30) return { art: "diamant", stufe: 3, name: "Robotik-Profi", weiter: null };
  if (gold >= 15) return { art: "gold", stufe: 2, name: "Programmierer", weiter: [gold, 30, "Robotik-Profi ab 30 Gold"] };
  if (baender >= 10) return { art: "silber", stufe: 1, name: "Schrauber", weiter: [gold, 15, "Programmierer ab 15 Gold"] };
  return { art: null, stufe: 0, name: "noch kein Rang", weiter: [baender, 10, "Schrauber ab 10 Leveln mit Silber oder Gold"] };
}
/** Zahnradkranz (40 × 40) hinter dem Avatar. */
export function kranz(r: Rang): string {
  if (!r.art) return "";
  const id = `lzk${nummer++}`;
  const [a, b, rand] = METALL[r.art];
  const d = r.art === "diamant";
  const stops = d
    ? `<stop offset="0" stop-color="#f2fdff"/><stop offset=".3" stop-color="#9fe3ff"/><stop offset=".55" stop-color="#6cc8f0"/><stop offset=".75" stop-color="#d9f6ff"/><stop offset="1" stop-color="#4aa8e0"/>`
    : `<stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${a}"/>`;
  return `<svg class="kranz-svg" viewBox="-20 -20 40 40" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs>${d ? '<circle r="20" fill="#bfefff" opacity=".55"/>' : ""}<path d="${zahnradPfad(14, 19.5, 16.4)}" fill="url(#${id})" stroke="${rand}" stroke-width="1"/>${d ? facetten(14, 19.5, 16.4) + stern(-12, -13, 4.5) + stern(13, 9, 3) : ""}</svg>`;
}

/** Kleines Band (z. B. in Filtern und in der Statistik). */
export function miniBand(art: Band, dunkel: boolean, breite = 12, lang = 17): string {
  return band(art, true, lang, lang, dunkel, breite);
}

/** Ist das Level geschafft (eigenes Häkchen oder vom Spiel vergebenes Band)? */
export const istGeschafft = (l: Lesezeichen | undefined): boolean => !!(l && (l.g || l.p));

/** Text für ein title-Attribut, z. B. „geschafft, Gold“. */
export function beschreibung(l: Lesezeichen | undefined): string {
  if (!l) return "";
  return [l.g ? "geschafft" : "", l.l ? "Merken" : "", l.p === "gold" ? "Gold" : l.p === "silber" ? "Silber" : ""].filter(Boolean).join(", ");
}
