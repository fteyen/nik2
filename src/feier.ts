// Kranz-Feier F2 „Zahnrad-Regen am Avatar“: Zahnräder springen aus dem Kranz, dann ploppt der Kranz auf,
// und ein kleiner Hinweis zeigt den neuen Rang. Eigene Ebene ohne Zeiger, die Seite bleibt bedienbar.
import { metallZahnrad, type Rang } from "./lesezeichen";
import { tonKranz } from "./toene";

export function feiereKranz(huelle: HTMLElement, r: Rang): void {
  if (!r.art) return;
  const art = r.art;
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const ebene = document.createElement("div");
  ebene.className = "feier-ebene";
  document.body.append(ebene);
  // Bewegung reduzieren: kein Zahnrad-Regen, nur Ton und Hinweis
  const ruhig = document.documentElement.classList.contains("ruhig") || document.documentElement.classList.contains("kontrast"); // Retro-DOS: ohne Bewegung
  const k = huelle.getBoundingClientRect();
  const x0 = k.left + k.width / 2;
  const y0 = k.top + k.height / 2;
  tonKranz(art);
  const n = ruhig ? 0 : { silber: 16, gold: 24, diamant: 40 }[art];
  for (let i = 0; i < n; i++) {
    const teil = document.createElement("div");
    teil.className = "feier-teil";
    teil.style.left = `${x0}px`;
    teil.style.top = `${y0}px`;
    const farbe = art === "silber" ? "silber" : art === "diamant" ? (Math.random() < 0.8 ? "diamant" : "gold") : Math.random() < 0.75 ? "gold" : "silber";
    teil.innerHTML = metallZahnrad(farbe, 16, dunkel);
    ebene.append(teil);
    const vx = -(60 + Math.random() * 320);
    const vy = -(40 + Math.random() * 160);
    const dreh = (Math.random() - 0.5) * 900;
    const bilder: Keyframe[] = [];
    for (let s = 0; s <= 10; s++) {
      const z = (s / 10) * 1.6;
      bilder.push({ transform: `translate(${vx * z}px, ${vy * z + 260 * z * z}px) rotate(${dreh * z}deg)`, opacity: s > 8 ? 0 : 1 });
    }
    teil.animate(bilder, { duration: 1600, delay: i * 25, easing: "linear", fill: "both" });
  }
  const dauer = ruhig ? 0 : { silber: 950, gold: 1250, diamant: 1650 }[art];
  window.setTimeout(() => {
    if (!ruhig) huelle.querySelector(".kranz-svg")?.animate([{ transform: "scale(.3) rotate(-90deg)" }, { transform: "scale(1.35)", offset: 0.6 }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3,1.6,.5,1)" });
    const toast = document.createElement("div");
    toast.className = "feier-toast";
    toast.innerHTML = `${metallZahnrad(art, 20, dunkel)} <span>Rang: ${r.name}!</span>`;
    ebene.append(toast);
    toast.animate(ruhig ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "translateY(-10px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 250, fill: "forwards" });
    window.setTimeout(() => {
      toast.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = () => ebene.remove();
    }, 2200);
  }, dauer);
}
