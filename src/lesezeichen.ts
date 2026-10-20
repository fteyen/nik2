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
