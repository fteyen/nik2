// Kurze Töne, direkt im Browser erzeugt (keine Audiodateien).

/** Alle Töne gleich laut: 50 % der vollen Lautstärke. */
const LAUTSTAERKE = 0.5;

let kontext: AudioContext | null = null;
let an = true;

export function setzeToene(ein: boolean): void {
  an = ein;
}

function audio(): AudioContext | null {
  if (!an) return null;
  try {
    kontext ??= new AudioContext();
    if (kontext.state === "suspended") void kontext.resume();
    return kontext;
  } catch {
    return null; // Browser ohne Web Audio: einfach still
  }
}

/** Ein einzelner Ton mit weichem Ein- und Ausklingen. */
function ton(ctx: AudioContext, start: number, frequenz: number, dauer: number, art: OscillatorType, zielFrequenz?: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = art;
  osc.frequency.setValueAtTime(frequenz, start);
  if (zielFrequenz) osc.frequency.exponentialRampToValueAtTime(zielFrequenz, start + dauer);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(LAUTSTAERKE, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dauer + 0.02);
}

/** Helles „Pling“ beim Aufnehmen. */
export function tonAufnehmen(): void {
  const ctx = audio();
  if (ctx) ton(ctx, ctx.currentTime, 880, 0.12, "sine", 1320);
}

/** Kleiner Dreiklang aufwärts, wenn die Aufgabe gelöst ist. */
export function tonZiel(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  // Die Töne folgen ohne Überlappung aufeinander, damit der Dreiklang nicht lauter wird als die anderen Töne.
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => ton(ctx, t + i * 0.11, f, i === 3 ? 0.3 : 0.1, "sine"));
}

/** Dumpfes „Plopp“ beim Anstoßen an Mauer oder Rand. */
export function tonAnstossen(): void {
  const ctx = audio();
  if (ctx) ton(ctx, ctx.currentTime, 160, 0.16, "triangle", 70);
}
