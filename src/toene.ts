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

/** Kurzes Rauschen, z. B. für das Einreißen einer Mauer. */
function rauschen(ctx: AudioContext, start: number, dauer: number, filterFrequenz: number): void {
  const puffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dauer), ctx.sampleRate);
  const daten = puffer.getChannelData(0);
  for (let i = 0; i < daten.length; i++) daten[i] = (Math.random() * 2 - 1) * (1 - i / daten.length);
  const quelle = ctx.createBufferSource();
  quelle.buffer = puffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(filterFrequenz, start);
  filter.frequency.exponentialRampToValueAtTime(150, start + dauer);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(LAUTSTAERKE, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
  quelle.connect(filter).connect(gain).connect(ctx.destination);
  quelle.start(start);
}

/** Töne im Welt-Editor: Setzen klingt aufwärts, Entfernen abwärts; Mauern klacken bzw. krachen. */
export function tonSetzen(art: "mauer" | "ziel" | "scheibe" | "niki"): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (art === "mauer") {
    ton(ctx, t, 220, 0.09, "square", 110);
    rauschen(ctx, t, 0.06, 2500);
  } else if (art === "ziel") {
    ton(ctx, t, 660, 0.08, "sine");
    ton(ctx, t + 0.09, 990, 0.12, "sine");
  } else if (art === "scheibe") {
    ton(ctx, t, 600, 0.08, "sine", 900);
  } else {
    ton(ctx, t, 400, 0.12, "triangle", 800);
  }
}

export function tonEntfernen(art: "mauer" | "ziel" | "scheibe"): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (art === "mauer") {
    rauschen(ctx, t, 0.45, 1800);
    ton(ctx, t, 120, 0.25, "triangle", 50);
  } else if (art === "ziel") {
    ton(ctx, t, 990, 0.08, "sine");
    ton(ctx, t + 0.09, 660, 0.12, "sine");
  } else {
    ton(ctx, t, 900, 0.1, "sine", 500);
  }
}

/** Freundliches „Hal-lo“ zur Begrüßung: zwei Töne aufwärts. */
export function tonHallo(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  ton(ctx, t, 523.25, 0.14, "triangle", 587.33);
  ton(ctx, t + 0.16, 783.99, 0.22, "triangle", 880);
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
