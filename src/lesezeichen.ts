// Lesezeichen je Level: „geschafft“ und „schwer“ setzt man selbst, Gold oder Silber vergibt das Spiel.
// Gezeichnet als Bänder mit Kerbe unten (senkrecht), wie in der Vorlage V3/K3.
import type { Lesezeichen } from "./konto";

export type Band = "g" | "s" | "gold" | "silber";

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
const BERG = (c: string) =>
  `<path d="M2.5 19.5L9.5 7l4 6.5 2.2-3.3 5.8 9.3Z" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/><path d="M7.4 10.8l2.1 1.4 1.8-1.6" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const ZAHN = (c: string, h: string) => `<path d="${zahnradPfad(9, 9.5, 7.4)}" transform="translate(12 12)" fill="${c}"/><circle cx="12" cy="12" r="3.2" fill="${h}"/>`;
const METALL: Record<"gold" | "silber", [string, string, string, string]> = {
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
    fill = an ? (art === "g" ? "#3e8e41" : "#d4622f") : dunkel ? "#46536f" : "#d6dce6";
    const c = an ? "#fff" : dunkel ? "#9aa3b8" : "#8a93a3";
    symbol = art === "g" ? HAKEN(c) : BERG(c);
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

/** Metall-Zahnrad (z. B. 20 px im Benutzer-Menü). */
export function metallZahnrad(art: "gold" | "silber", groesse: number, dunkel: boolean): string {
  const id = `lzz${nummer++}`;
  const [a, b, r] = METALL[art];
  return `<svg class="metall-zahnrad" width="${groesse}" height="${groesse}" viewBox="-16 -16 32 32" aria-hidden="true"><defs><radialGradient id="${id}" cx=".32" cy=".28" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><path d="${zahnradPfad(10, 15, 12.2)}" fill="url(#${id})" stroke="${r}" stroke-width="1.2" stroke-linejoin="round"/><circle r="4.6" fill="${dunkel ? "#2c3750" : "#fff"}" stroke="${r}" stroke-width="1.2"/></svg>`;
}

/** Rang aus der Zahl der Bänder (nur vorgegebene Level): Silberkranz ab 10 Leveln mit Band, Goldkranz ab 15 Gold, Glanzkranz ab 35 Gold (von 42 möglichen). */
export interface Rang {
  art: "gold" | "silber" | null;
  glanz: boolean;
  name: string;
  /** Weg zum nächsten Rang: [jetzt, Ziel, Hinweis] */
  weiter: [number, number, string] | null;
}
export function rang(gold: number, silber: number): Rang {
  const baender = gold + silber;
  if (gold >= 35) return { art: "gold", glanz: true, name: "Goldener Glanzkranz", weiter: null };
  if (gold >= 15) return { art: "gold", glanz: false, name: "Goldkranz", weiter: [gold, 35, "Glanzkranz ab 35 Gold"] };
  if (baender >= 10) return { art: "silber", glanz: false, name: "Silberkranz", weiter: [gold, 15, "Goldkranz ab 15 Gold"] };
  return { art: null, glanz: false, name: "noch kein Kranz", weiter: [baender, 10, "Silberkranz ab 10 Leveln mit Lesezeichen"] };
}
/** Zahnradkranz (40 × 40) hinter dem Avatar. */
export function kranz(r: Rang): string {
  if (!r.art) return "";
  const id = `lzk${nummer++}`;
  const [a, b, rand] = METALL[r.art];
  return `<svg class="kranz-svg" viewBox="-20 -20 40 40" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>${r.glanz ? '<circle r="19" fill="#ffe680" opacity=".45"/>' : ""}<path d="${zahnradPfad(14, 19.5, 16.4)}" fill="url(#${id})" stroke="${rand}" stroke-width="1"/></svg>`;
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
  return [l.g ? "geschafft" : "", l.s ? "schwer" : "", l.p === "gold" ? "Gold" : l.p === "silber" ? "Silber" : ""].filter(Boolean).join(", ");
}
