// Langer Druck für Touch-Geräte (iPad): ein Ring an der Fingerstelle füllt sich, dann löst die Aktion aus.
// Dazu eine kleine Hinweis-Blase und Schwung beim Wischen (Auslaufen nach dem Loslassen).
import { tonKlick } from "./toene";

export const DRUCK_MS = 500;
// Alle Finger, die gerade auf dem Bildschirm sind (auf der ganzen Seite gezählt). Wird ein Block aus der
// Blockauswahl gezogen, endet die Berührung woanders; ein Zähler am Element käme dann durcheinander.
const aktiv = new Set<number>();
window.addEventListener("pointerdown", (e) => e.pointerType === "touch" && aktiv.add(e.pointerId), { capture: true });
for (const art of ["pointerup", "pointercancel"]) window.addEventListener(art, (e) => aktiv.delete((e as PointerEvent).pointerId), { capture: true });
const TOLERANZ = 8;

/** Ein offenes modales Fenster liegt in der obersten Ebene; Ring, Blase und Menü müssen dort hinein, sonst liegen sie dahinter. */
function ebene(): HTMLElement {
  return document.querySelector<HTMLElement>("dialog:modal") ?? document.body;
}

let ring: HTMLDivElement | null = null;
function zeigeRing(x: number, y: number): HTMLDivElement {
  ring ??= Object.assign(document.createElement("div"), { className: "druck-ring" });
  if (ring.parentElement !== ebene()) ebene().append(ring);
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.setProperty("--dauer", `${DRUCK_MS}ms`);
  ring.classList.remove("fuellt", "fertig");
  void ring.offsetWidth;
  ring.classList.add("fuellt");
  return ring;
}
function versteckeRing(fertig: boolean): void {
  if (!ring) return;
  ring.classList.remove("fuellt");
  if (fertig) {
    ring.classList.add("fertig");
    window.setTimeout(() => ring?.classList.remove("fertig"), 320);
  }
}

export interface DruckOptionen {
  /** Wird nach DRUCK_MS ohne Bewegung aufgerufen. Gibt sie false zurück, gilt der Druck als nicht ausgelöst. */
  aktion: (e: PointerEvent, ziel: Element) => boolean | void;
  /** Nur bei diesen Zielen starten (z. B. nur auf Blöcken). */
  passt?: (ziel: Element, e: PointerEvent) => boolean;
  /** Den Klick nach dem Auslösen schlucken (Standard: ja) */
  klickSchlucken?: boolean;
  /** Ring zeigen (Standard: ja) */
  ring?: boolean;
}

/** Langer Druck nur mit dem Finger; mit der Maus bleibt alles wie bisher. */
export function langerDruck(el: Element, o: DruckOptionen): void {
  let uhr: number | undefined;
  let start: PointerEvent | null = null;
  const halt = () => {
    if (uhr !== undefined) {
      window.clearTimeout(uhr);
      uhr = undefined;
      if (o.ring !== false) versteckeRing(false);
    }
    start = null;
  };
  // Erfassen statt Bubbeln: Blockly hält Zeiger-Ereignisse sonst an
  el.addEventListener("pointerdown", (ev) => {
    const e = ev as PointerEvent;
    if (e.pointerType !== "touch") return;
    if (aktiv.size > 1) return halt(); // zwei Finger: Zoomen, kein langer Druck
    const ziel = e.target as Element;
    if (o.passt && !o.passt(ziel, e)) return;
    start = e;
    if (o.ring !== false) zeigeRing(e.clientX, e.clientY);
    uhr = window.setTimeout(() => {
      uhr = undefined;
      const ausgeloest = o.aktion(e, ziel) !== false;
      if (o.ring !== false) versteckeRing(ausgeloest);
      if (!ausgeloest) return;
      tonKlick();
      try {
        navigator.vibrate?.(10); // iPad kann nicht vibrieren, Android schon
      } catch {
        /* egal */
      }
      if (o.klickSchlucken !== false) {
        const schlucke = (k: Event) => {
          k.stopPropagation();
          k.preventDefault();
        };
        window.addEventListener("click", schlucke, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", schlucke, { capture: true }), 600);
      }
    }, DRUCK_MS);
  }, { capture: true });
  el.addEventListener("pointermove", (ev) => {
    const e = ev as PointerEvent;
    if (start && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > TOLERANZ) halt();
  }, { capture: true });
  const ende = (ev: Event) => {
    if ((ev as PointerEvent).pointerType !== "touch") return;
    halt();
  };
  el.addEventListener("pointerup", ende, { capture: true });
  el.addEventListener("pointercancel", ende, { capture: true });
  el.addEventListener("contextmenu", (e) => {
    if ((e as PointerEvent).pointerType === "touch" || matchMedia("(pointer: coarse)").matches) e.preventDefault();
  });
}

let blase: HTMLDivElement | null = null;
let blasenUhr: number | undefined;
/** Kleine Hinweis-Blase unter (oder über) einem Element, verschwindet nach einigen Sekunden. */
export function zeigeBlase(an: Element, text: string, dauer = 2600): void {
  if (!text) return;
  blase ??= Object.assign(document.createElement("div"), { className: "druck-blase", role: "status" });
  ebene().append(blase);
  blase.textContent = text;
  blase.classList.add("sichtbar");
  const r = an.getBoundingClientRect();
  const b = blase.getBoundingClientRect();
  const rand = 8;
  let links = r.left + r.width / 2 - b.width / 2;
  links = Math.max(rand, Math.min(innerWidth - b.width - rand, links));
  let oben = r.bottom + 8;
  if (oben + b.height > innerHeight - rand) oben = r.top - b.height - 8;
  blase.style.left = `${links}px`;
  blase.style.top = `${Math.max(rand, oben)}px`;
  window.clearTimeout(blasenUhr);
  blasenUhr = window.setTimeout(versteckeBlase, dauer);
}
export function versteckeBlase(): void {
  blase?.classList.remove("sichtbar");
}
document.addEventListener("pointerdown", (e) => {
  if (blase?.classList.contains("sichtbar") && (e as PointerEvent).pointerType === "touch") window.setTimeout(versteckeBlase, 0);
});

/** Kleines Menü an einer Stelle (für langen Druck auf ein Spielfeld-Feld). */
export function zeigeDruckMenue(x: number, y: number, eintraege: { html: string; text: string; aktion: () => void }[]): void {
  document.querySelector(".druck-menue")?.remove();
  const menue = document.createElement("div");
  menue.className = "druck-menue";
  menue.setAttribute("role", "menu");
  for (const e of eintraege) {
    const k = document.createElement("button");
    k.type = "button";
    k.setAttribute("role", "menuitem");
    k.innerHTML = `<span class="dm-sym" aria-hidden="true">${e.html}</span><span>${e.text}</span>`;
    k.addEventListener("click", (ev) => {
      ev.stopPropagation();
      menue.remove();
      e.aktion();
    });
    menue.append(k);
  }
  ebene().append(menue);
  const b = menue.getBoundingClientRect();
  const rand = 8;
  menue.style.left = `${Math.max(rand, Math.min(innerWidth - b.width - rand, x - b.width / 2))}px`;
  menue.style.top = `${Math.max(rand, Math.min(innerHeight - b.height - rand, y + 14))}px`;
  const zu = (ev: Event) => {
    if (menue.contains(ev.target as Node)) return;
    menue.remove();
    document.removeEventListener("pointerdown", zu, true);
  };
  // erst nach dem Loslassen des langen Drucks schließen lassen
  window.setTimeout(() => document.addEventListener("pointerdown", zu, true), 0);
}

/**
 * Schwung beim Wischen: misst die Geschwindigkeit der letzten Bewegungen und lässt nach dem Loslassen auslaufen.
 * scrolle(dx, dy) verschiebt den Inhalt um so viele Pixel (positiv = Inhalt folgt dem Finger) und gibt zurück,
 * ob sich noch etwas bewegt hat (false am Rand).
 */
export function schwung(el: Element, scrolle: (dx: number, dy: number) => boolean, o: { nurSenkrecht?: boolean; darf?: (e: PointerEvent) => boolean } = {}): void {
  let punkte: { x: number; y: number; t: number }[] = [];
  let lauf = 0;
  const stopp = () => {
    cancelAnimationFrame(lauf);
    lauf = 0;
  };
  el.addEventListener("pointerdown", (ev) => {
    const e = ev as PointerEvent;
    if (e.pointerType !== "touch") return;
    stopp();
    punkte = aktiv.size === 1 && (!o.darf || o.darf(e)) ? [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] : [];
  }, { capture: true });
  el.addEventListener("pointermove", (ev) => {
    const e = ev as PointerEvent;
    if (e.pointerType !== "touch" || !punkte.length) return;
    punkte.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    while (punkte.length > 2 && e.timeStamp - punkte[0].t > 100) punkte.shift();
  }, { capture: true });
  const ende = (ev: Event) => {
    const e = ev as PointerEvent;
    if (e.pointerType !== "touch") return;
    if (punkte.length < 2 || aktiv.size > 0) return void (punkte = []);
    const a = punkte[0];
    const b = punkte[punkte.length - 1];
    const dt = Math.max(1, b.t - a.t);
    let vx = o.nurSenkrecht ? 0 : (b.x - a.x) / dt;
    let vy = (b.y - a.y) / dt;
    punkte = [];
    if (e.timeStamp - b.t > 60 || Math.hypot(vx, vy) < 0.15) return; // Finger stand zuletzt still
    let zuletzt = performance.now();
    const schritt = (jetzt: number) => {
      const d = Math.min(40, jetzt - zuletzt);
      zuletzt = jetzt;
      const bewegt = scrolle(vx * d, vy * d);
      const bremse = Math.pow(0.95, d / 16);
      vx *= bremse;
      vy *= bremse;
      if (!bewegt || Math.hypot(vx, vy) < 0.02) return stopp();
      lauf = requestAnimationFrame(schritt);
    };
    lauf = requestAnimationFrame(schritt);
  };
  el.addEventListener("pointerup", ende, { capture: true });
  el.addEventListener("pointercancel", ende, { capture: true });
}
