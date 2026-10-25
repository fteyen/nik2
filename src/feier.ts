// Rang-Feier (Fabian 25.10.): wie bei neuem Silber und Gold ploppt der Ring herein, dann läuft einmal ein Glanz über ihn;
// dazu Rang-Ton und ein kleiner Hinweis mit dem neuen Rang. Eigene Ebene ohne Zeiger, die Seite bleibt bedienbar.
import { metallZahnrad, type Rang } from "./lesezeichen";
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
  const art = r.art;
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const ebene = document.createElement("div");
  ebene.className = "feier-ebene";
  document.body.append(ebene);
  // Bewegung reduzieren und DOS-Stil: kein Hereinploppen und kein Glanz, nur Ton und Hinweis
  const dos = document.documentElement.classList.contains("dos"); // DOS: gar keine Animation
  const ruhig = dos || document.documentElement.classList.contains("ruhig");
  tonKranz(art);
  const ring = huelle.querySelector<SVGSVGElement>(".kranz-svg");
  if (!ruhig && ring) {
    ring.animate([{ transform: "scale(.3) rotate(-90deg)" }, { transform: "scale(1.35)", offset: 0.6 }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3,1.6,.5,1)" });
    glanzUeberRing(ring, 0.6);
  }
  const toast = document.createElement("div");
  toast.className = "feier-toast";
  toast.innerHTML = `${metallZahnrad(art, 20, dunkel)} <span>Rang: ${r.name}!</span>`;
  ebene.append(toast);
  if (!dos) toast.animate(ruhig ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "translateY(-10px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 250, fill: "forwards" });
  window.setTimeout(() => {
    if (dos) return ebene.remove();
    toast.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = () => ebene.remove();
  }, 2200);
}
