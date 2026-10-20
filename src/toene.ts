// Kurze Töne, direkt im Browser erzeugt (keine Audiodateien).

/** Gesamtlautstärke aller Töne (25 % der vollen Lautstärke). Jeder Ton läuft über den gemeinsamen
 *  Ausgang, deshalb gilt der Wert automatisch auch für künftige Töne. */
const GESAMT_LAUTSTAERKE = 0.25;
/** Spitzenpegel eines einzelnen Tons vor dem gemeinsamen Ausgang. */
let LAUTSTAERKE = 1;
/** Münz-Töne klingen halb so laut wie die übrigen Töne. */
const MUENZ_ANTEIL = 0.5;

/** Spielt die Töne in fn (alle sofort geplant) mit dem Münz-Anteil der Lautstärke. */
function alsMuenze(fn: () => void): void {
  const vorher = LAUTSTAERKE;
  LAUTSTAERKE = vorher * MUENZ_ANTEIL;
  try {
    fn();
  } finally {
    LAUTSTAERKE = vorher;
  }
}

let kontext: AudioContext | null = null;
let ausgang: GainNode | null = null;
let an = true;

export function setzeToene(ein: boolean): void {
  an = ein;
}

/** Browser spielen Töne erst nach einer Eingabe ab. Deshalb wird die Tonausgabe beim ersten Klick bzw.
 *  Tastendruck angelegt (entsperreToene); vorher bleibt alles still, statt Töne zu verschlucken. */
export function entsperreToene(): void {
  try {
    if (!kontext) {
      // iPad/iPhone: Töne auch bei eingeschaltetem Stummschalter abspielen (Safari ab iOS 17)
      const sitzung = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (sitzung) sitzung.type = "playback";
      const Kontext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      kontext = new Kontext();
      ausgang = kontext.createGain();
      ausgang.gain.value = GESAMT_LAUTSTAERKE;
      ausgang.connect(kontext.destination);
    }
    if (kontext.state !== "running") {
      void kontext.resume();
      // Safari gibt die Ausgabe erst frei, wenn innerhalb der Geste wirklich etwas abgespielt wird: ein stiller Ton.
      const leer = kontext.createBufferSource();
      leer.buffer = kontext.createBuffer(1, 1, 22050);
      leer.connect(kontext.destination);
      leer.start(0);
    }
  } catch {
    // Browser ohne Web Audio: einfach still
  }
}

function audio(): AudioContext | null {
  if (!an || !kontext || kontext.state !== "running") {
    if (an && kontext?.state === "suspended") void kontext.resume();
    return null;
  }
  return kontext;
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
  osc.connect(gain).connect(ausgang!);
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
  quelle.connect(filter).connect(gain).connect(ausgang!);
  quelle.start(start);
}

/** Metallisches „Kling“ einer Münze: mehrere unharmonische Teiltöne, die schnell verklingen.
 *  Die Teiltöne teilen sich die Lautstärke, damit der Klang nicht lauter ist als die anderen Töne. */
function kling(ctx: AudioContext, start: number, grund: number, dauer = 0.35): void {
  const teile: [number, number][] = [
    [1, 0.5],
    [2.76, 0.25],
    [5.4, 0.15],
    [8.93, 0.1],
  ];
  for (const [faktor, anteil] of teile) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(grund * faktor, start);
    const ende = start + dauer / Math.sqrt(faktor);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(LAUTSTAERKE * anteil, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, ende);
    osc.connect(gain).connect(ausgang!);
    osc.start(start);
    osc.stop(ende + 0.02);
  }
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
    alsMuenze(() => kling(ctx, t, 1400)); // Münze wird hingelegt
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
    // Münze wird weggenommen: etwas tiefer und kürzer
    alsMuenze(() => {
      kling(ctx, t, 1100, 0.25);
      ton(ctx, t + 0.05, 520, 0.05, "square", 330);
    });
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

/** Drei Münz-Klänge, von denen beim Aufsammeln zufällig einer gespielt wird; h hebt die Tonhöhe an. */
const MUENZ_KLAENGE: ((ctx: AudioContext, t: number, h: number) => void)[] = [
  // 1: zwei helle Klinge, dann Roboter-„Bip“
  (ctx, t, h) => {
    kling(ctx, t, 1250 * h);
    kling(ctx, t + 0.07, 1650 * h, 0.3);
    ton(ctx, t + 0.16, 660 * h, 0.06, "square", 990 * h);
  },
  // 2: Münze klimpert dreimal kurz, wie beim Hinfallen, dann ein tiefes „Bop“
  (ctx, t, h) => {
    kling(ctx, t, 1500 * h, 0.18);
    kling(ctx, t + 0.06, 1420 * h, 0.15);
    kling(ctx, t + 0.11, 1560 * h, 0.22);
    ton(ctx, t + 0.2, 440 * h, 0.07, "square", 330 * h);
  },
  // 3: ein voller, tieferer Klang, danach ein aufsteigendes Roboter-„Bi-dip“
  (ctx, t, h) => {
    kling(ctx, t, 980 * h, 0.45);
    ton(ctx, t + 0.12, 520 * h, 0.05, "square", 780 * h);
    ton(ctx, t + 0.18, 780 * h, 0.05, "square", 1170 * h);
  },
];

/** Beim Aufnehmen: zufällig einer von drei ähnlichen metallischen Klängen mit Roboter-Ton, immer in gleicher Tonhöhe.
 */
export function tonAufnehmen(anzahl = 1): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  void anzahl; // gleiche Tonhöhe, nur der Klang wechselt zufällig
  const h = 1;
  alsMuenze(() => MUENZ_KLAENGE[Math.floor(Math.random() * MUENZ_KLAENGE.length)](ctx, t, h));
}

/** Vier ähnliche Roboter-Fanfaren (Start, Zeit, Frequenz, Dauer) mit Glitzern am Ende; beim Erreichen des
 *  Ziels kommt zufällig eine davon. Die Töne folgen ohne Überlappung, damit es nicht lauter wird als die anderen Töne. */
const ZIEL_FANFAREN: { toene: [number, number, number][]; glitzer: [number, number][] }[] = [
  // 1: „ta-ta-taaa“ aufwärts (G C E G E G)
  { toene: [[0, 392, 0.1], [0.12, 523.25, 0.1], [0.24, 659.25, 0.1], [0.4, 783.99, 0.14], [0.58, 659.25, 0.1], [0.7, 783.99, 0.45]], glitzer: [[0.75, 2093], [0.9, 2637]] },
  // 2: Dreiklang hoch, kurzer Triller, Schluss auf der Oktave (C E G C')
  { toene: [[0, 523.25, 0.1], [0.12, 659.25, 0.1], [0.24, 783.99, 0.1], [0.38, 987.77, 0.07], [0.47, 1046.5, 0.07], [0.56, 987.77, 0.07], [0.66, 1046.5, 0.42]], glitzer: [[0.72, 2349], [0.86, 3136]] },
  // 3: „da-da-dam, da-daaa“ (F A C, A C')
  { toene: [[0, 349.23, 0.1], [0.12, 440, 0.1], [0.24, 523.25, 0.16], [0.46, 440, 0.1], [0.58, 698.46, 0.45]], glitzer: [[0.64, 1760], [0.8, 2793]] },
  // 4: Roboter-Hüpfer: tief, hoch, tief, ganz hoch (D A D' F#' A')
  { toene: [[0, 293.66, 0.08], [0.1, 440, 0.08], [0.2, 587.33, 0.08], [0.32, 739.99, 0.12], [0.5, 587.33, 0.08], [0.6, 880, 0.45]], glitzer: [[0.66, 2217], [0.82, 2960]] },
];
export function tonZiel(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const { toene, glitzer } = ZIEL_FANFAREN[Math.floor(Math.random() * ZIEL_FANFAREN.length)];
  for (const [ab, f, dauer] of toene) ton(ctx, t + ab, f, dauer, "square", f * 1.003);
  alsMuenze(() => {
    for (const [ab, f] of glitzer) kling(ctx, t + ab, f, 0.4);
  });
}

/** Beim Anstoßen an Mauer oder Rand: dumpfes „Plopp“, danach ein leises, trauriges Roboter-„Oh-oh“ abwärts. */
export function tonAnstossen(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  ton(ctx, t, 160, 0.16, "triangle", 70);
  ton(ctx, t + 0.22, 440, 0.22, "triangle", 415);
  ton(ctx, t + 0.48, 349, 0.4, "triangle", 294);
}

/** Dumpfes, kurzes „Bonk“: das geht hier nicht. */
export function tonUngueltig(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  ton(ctx, t, 200, 0.1, "square", 140);
  ton(ctx, t + 0.11, 150, 0.14, "square", 100);
}

/** Kettenklackern beim Fahren (nur im Spiel gegen die Zeit): Klicks aus gefiltertem Rauschen im Takt, darunter ein leises Rollen.
 *  dauer in Sekunden (so lange wie die Bewegung), dreh: Drehung statt Schritt. */
let rauschPuffer: AudioBuffer | null = null;
function kettenRauschen(ctx: AudioContext): AudioBuffer {
  if (rauschPuffer && rauschPuffer.sampleRate === ctx.sampleRate) return rauschPuffer;
  rauschPuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = rauschPuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return rauschPuffer;
}
export function tonKetten(dauer: number, dreh: boolean): void {
  const ctx = audio();
  if (!ctx || !ausgang) return;
  const t = ctx.currentTime;
  dauer = Math.max(0.12, dauer);
  // Der gemeinsame Ausgang hat schon 0.25 (wie die Vorlage), hier kein weiterer Abschlag; leicht verstärkt, weil der Bandpass viel schluckt
  const pegel = ctx.createGain();
  pegel.gain.value = 1.6 * LAUTSTAERKE;
  pegel.connect(ausgang);
  const n = dreh ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const ti = t + (i * dauer) / n + (i % 2 ? 0.012 : 0);
    s.buffer = kettenRauschen(ctx);
    f.type = "bandpass";
    f.frequency.value = (dreh ? 900 : 1300) + (i % 2 ? 220 : 0);
    f.Q.value = 6;
    g.gain.setValueAtTime(0, ti);
    g.gain.linearRampToValueAtTime(0.55, ti + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, ti + 0.05);
    s.connect(f);
    f.connect(g);
    g.connect(pegel);
    s.start(ti, Math.random() * 0.5, 0.07);
  }
  // Rollen: tiefes Rauschen mit weicher Hüllkurve
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = kettenRauschen(ctx);
  f.type = "lowpass";
  f.frequency.value = 260;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.25, t + 0.05);
  g.gain.setValueAtTime(0.25, t + Math.max(0.05, dauer - 0.07));
  g.gain.linearRampToValueAtTime(0, t + dauer);
  s.connect(f);
  f.connect(g);
  g.connect(pegel);
  s.start(t, 0, dauer + 0.05);
}

/** Leiser, kurzer Klick: langer Druck hat ausgelöst. */
export function tonKlick(): void {
  const ctx = audio();
  if (!ctx) return;
  alsMuenze(() => ton(ctx, ctx.currentTime, 1400, 0.04, "sine", 900));
}

// ---------- Wegpunkte (Kontroll-LEDs): Lichtschalter, Hauptschalter, Ausschalten, Knistern ----------
function wpRausch(ctx: AudioContext, t: number, d: number, f1: number, f2: number, p: number, q = 1.5): void {
  const puffer = ctx.createBuffer(1, Math.max(1, Math.ceil(ctx.sampleRate * d)), ctx.sampleRate);
  const a = puffer.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  const fl = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = puffer;
  fl.type = "bandpass";
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f1, t);
  fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(p * LAUTSTAERKE, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(fl).connect(g).connect(ausgang!);
  s.start(t);
}
function wpTon(ctx: AudioContext, f1: number, f2: number, t: number, d: number, p: number, typ: OscillatorType = "sine", tiefpass = 4000): void {
  const o = ctx.createOscillator();
  const fl = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = typ;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.8);
  fl.type = "lowpass";
  fl.frequency.value = tiefpass;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(p * LAUTSTAERKE, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(fl).connect(g).connect(ausgang!);
  o.start(t);
  o.stop(t + d + 0.05);
}
/** Wegpunkt betreten: Lichtschalter, kurzes Doppel-Klicken, leises Anlaufen der Lampe */
export function tonWegpunkt(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  wpRausch(ctx, t, 0.025, 3200, 2600, 0.9, 3);
  wpRausch(ctx, t + 0.018, 0.03, 1800, 1500, 0.6, 3);
  wpTon(ctx, 100, 100, t + 0.03, 0.35, 0.08, "sawtooth", 300);
  wpTon(ctx, 1400, 1600, t + 0.05, 0.12, 0.05);
}
/** Alle Wegpunkte grün: Hauptschalter, Brummen, die Lampen ploppen an */
export function tonWegpunkteAlle(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  wpRausch(ctx, t, 0.05, 1200, 900, 1, 2.5);
  wpTon(ctx, 120, 55, t, 0.25, 0.7);
  wpRausch(ctx, t + 0.07, 0.06, 700, 500, 0.8, 2.5);
  wpTon(ctx, 50, 100, t + 0.12, 1.2, 0.12, "sawtooth", 260);
  wpTon(ctx, 100, 200, t + 0.12, 1.2, 0.06, "sawtooth", 500);
  for (let i = 0; i < 3; i++) {
    wpRausch(ctx, t + 0.35 + i * 0.13, 0.02, 3500, 3000, 0.6, 3);
    wpTon(ctx, 1800 + i * 300, 1900 + i * 300, t + 0.36 + i * 0.13, 0.15, 0.06);
  }
}
/** Wegpunkte erlöschen: Ausschalt-Klick und Absinken; stoss: vorher ein dumpfer Schlag */
export function tonWegpunkteAus(stoss: boolean): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  if (stoss) {
    wpRausch(ctx, t, 0.08, 500, 300, 1, 1.2);
    wpTon(ctx, 90, 45, t, 0.25, 0.6);
  }
  wpRausch(ctx, t + 0.05, 0.025, 2600, 2200, 0.7, 3);
  wpTon(ctx, 300, 60, t + 0.06, 0.35, 0.12, "sawtooth", 500);
}
/** Maus über einer LED: leises Knistern (ausgeschaltet leiser) */
export function tonKnistern(aus: boolean): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  wpRausch(ctx, t, 0.03, 3400, 2800, aus ? 0.12 : 0.22, 4);
  if (!aus) wpTon(ctx, 1400, 1500, t + 0.01, 0.12, 0.04);
}

/** Aufstieg in einen neuen Kranz-Rang: Rattern, das schneller wird, dann ein Glocken-„Ding“ (Diamant mit Funkeln). */
export function tonKranz(art: "silber" | "gold" | "diamant"): void {
  const ctx = audio();
  if (!ctx || !ausgang) return;
  const t = ctx.currentTime + 0.05;
  const n = { silber: 10, gold: 14, diamant: 22 }[art];
  let z = t;
  for (let i = 0; i < n; i++) {
    const s = ctx.createBufferSource();
    const fl = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = kettenRauschen(ctx);
    fl.type = "bandpass";
    fl.frequency.value = i % 2 ? 1500 : 1250;
    fl.Q.value = 7;
    g.gain.setValueAtTime(0, z);
    g.gain.linearRampToValueAtTime(0.8 * LAUTSTAERKE, z + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, z + 0.045);
    s.connect(fl).connect(g).connect(ausgang);
    s.start(z, Math.random() * 0.1, 0.06);
    z += 0.1 - (0.07 * i) / n;
  }
  const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);
  const glocke = (f: number, t0: number, d: number, p: number) => {
    for (const [k, a] of [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(p * a * LAUTSTAERKE, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + d / k ** 0.3);
      o.connect(g).connect(ausgang!);
      o.start(t0);
      o.stop(t0 + d + 0.05);
    }
  };
  glocke(midi(art === "silber" ? 91 : 96), z + 0.05, 1.5, 0.55);
  if (art !== "silber") glocke(midi(art === "diamant" ? 103 : 100), z + 0.05, 1.5, 0.3);
  if (art === "diamant") for (let i = 0; i < 6; i++) glocke(3000 + Math.random() * 1500, z + 0.2 + i * 0.08, 0.4, 0.1);
}
