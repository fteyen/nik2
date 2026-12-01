// Rang-Feier (Fabian 25.10.): wie bei neuem Silber und Gold ploppt der Ring herein, dann läuft einmal ein Glanz über ihn;
// dazu der Rang-Ton und danach das Rang-Fenster (N1) mit Freischaltung und nächstem Ziel.
import { kranz, type Rang } from "./lesezeichen";
import { tonKranz } from "./toene";

/** Ein schräger weißer Streifen läuft einmal von links nach rechts über den Ring (Maske in Ringform). */
function glanzUeberRing(svg: SVGSVGElement, verzoegerung: number): void {
  const id = `ringGlanz${Date.now()}`;
  svg.insertAdjacentHTML(
    "beforeend",
    `<defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="-20" y="-20" width="40" height="40"><circle r="17.6" fill="none" stroke="#fff" stroke-width="5"/></mask>
    <linearGradient id="${id}v" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <g mask="url(#${id}m)"><g transform="translate(-34 0)"><rect x="-6" y="-30" width="12" height="60" fill="url(#${id}v)" transform="rotate(20)"/>
    <animateTransform attributeName="transform" type="translate" from="-34 0" to="34 0" begin="${verzoegerung}s" dur="1s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".42 0 .58 1"/></g></g>`,
  );
}

export function feiereKranz(huelle: HTMLElement, r: Rang): void {
  if (!r.art) return;
  // Bewegung reduzieren und DOS-Stil: kein Hereinploppen und kein Glanz, nur Ton und Rang-Fenster
  const ruhig = document.documentElement.classList.contains("dos") || document.documentElement.classList.contains("ruhig");
  tonKranz(r.art);
  const ring = huelle.querySelector<SVGSVGElement>(".kranz-svg");
  if (!ruhig && ring) {
    ring.animate([{ transform: "scale(.3) rotate(-90deg)" }, { transform: "scale(1.35)", offset: 0.6 }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3,1.6,.5,1)" });
    glanzUeberRing(ring, 0.6);
  }
  // N1: nach dem Glanz das Rang-Fenster (ersetzt den kleinen Hinweis)
  const avatar = huelle.querySelector(".avatar")?.cloneNode(true) as HTMLElement | undefined;
  window.setTimeout(() => zeigeRangFenster(r, avatar), ruhig ? 0 : 1700);
}

/** Was mit dem Rang frei wird */
const FREI: Record<number, string> = {
  1: "Neu frei: deine Urkunde (Benutzer → Meine Statistik)",
  2: "Neu frei: der Ordner Knobeln",
  3: "Du hast den höchsten Rang erreicht.",
};

/** N1 „Rang-Fenster“ (Fabian 25.10.): kleines Fenster in der Mitte mit Ring, neuem Rang, Freischaltung und nächstem Ziel. */
function zeigeRangFenster(r: Rang, avatar?: HTMLElement): void {
  const dos = document.documentElement.classList.contains("dos");
  const fenster = document.createElement("dialog");
  fenster.className = "rang-fenster";
  fenster.setAttribute("aria-label", "Neuer Rang");
  const farbe = r.art === "diamant" ? "#55ffff" : r.art === "gold" ? "#ffff55" : "#aaaaaa";
  const bild = dos
    ? `<div class="rf-dos-rang" style="color:${farbe}">(O)&nbsp;&nbsp;${r.name.toUpperCase()}&nbsp;&nbsp;(O)</div>`
    : `<div class="rf-ring kranz mit-kranz">${kranz(r)}</div><div class="rf-titel">Neuer Rang: ${r.name}</div>`;
  const frei = (FREI[r.stufe] ?? "").replace("→", dos ? "->" : "→"); // DOS: nur ASCII-Zeichen
  fenster.innerHTML = `${dos ? '<div class="rf-kopf">NEUER RANG</div>' : ""}${bild}<p class="rf-frei">${frei}</p>${r.weiter ? `<p class="rf-weiter">Nächster Rang: ${r.weiter[2]}</p>` : ""}<button type="button" class="rf-ok">${dos ? "[ Weiter ]" : "Weiter"}</button>`;
  if (avatar && !dos) fenster.querySelector(".rf-ring")?.append(avatar);
  document.body.append(fenster);
  const zu = () => {
    fenster.close();
    fenster.remove();
  };
  fenster.querySelector(".rf-ok")!.addEventListener("click", zu);
  fenster.addEventListener("cancel", (e) => {
    e.preventDefault();
    zu();
  });
  fenster.showModal();
  (fenster.querySelector(".rf-ok") as HTMLButtonElement).focus();
}
