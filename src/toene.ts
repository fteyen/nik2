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
/** nur beim Ausmessen der Pegel gesetzt (messeTon) */
let messKontext: AudioContext | null = null;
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
  if (messKontext) return messKontext;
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
function hellSetzen(art: "mauer" | "ziel" | "scheibe" | "niki"): void {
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

function hellEntfernen(art: "mauer" | "ziel" | "scheibe"): void {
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
function hellHallo(): void {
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
function hellAufnehmen(anzahl = 1): void {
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
function hellZiel(): void {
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
function hellAnstossen(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  ton(ctx, t, 160, 0.16, "triangle", 70);
  ton(ctx, t + 0.22, 440, 0.22, "triangle", 415);
  ton(ctx, t + 0.48, 349, 0.4, "triangle", 294);
}

/** Dumpfes, kurzes „Bonk“: das geht hier nicht. */
function hellUngueltig(): void {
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
/** Fahrgeräusch im Spiel gegen die Zeit (F3 Trippelschritte): zwei helle Tipp-Töne pro Schritt, beim Drehen ein Ton, der nach oben rutscht. */
function hellTrippeln(dauer: number, dreh: boolean): void {
  const ctx = audio();
  if (!ctx || !ausgang) return;
  const t = ctx.currentTime;
  const tipp = (ti: number, von: number, bis: number, du: number, p: number) => {
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(von, ti);
    o.frequency.exponentialRampToValueAtTime(bis, ti + du);
    f.type = "lowpass";
    f.frequency.value = 2500;
    g.gain.setValueAtTime(0, ti);
    g.gain.linearRampToValueAtTime(p * LAUTSTAERKE, ti + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, ti + du);
    o.connect(f).connect(g).connect(ausgang!);
    o.start(ti);
    o.stop(ti + du + 0.02);
  };
  if (dreh) tipp(t + 0.02, 500, 900, Math.min(0.16, Math.max(0.12, dauer) * 0.6), 0.4);
  else {
    tipp(t + 0.02, 740, 620, 0.07, 0.45);
    tipp(t + Math.max(0.12, dauer) * 0.5, 620, 520, 0.07, 0.4);
  }
}
/** früheres Fahrgeräusch (Kettenklackern), nicht mehr in Gebrauch */
export function hellKetten(dauer: number, dreh: boolean): void {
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
function hellKlick(): void {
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
function hellWegpunkt(): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  wpRausch(ctx, t, 0.025, 3200, 2600, 0.9, 3);
  wpRausch(ctx, t + 0.018, 0.03, 1800, 1500, 0.6, 3);
  wpTon(ctx, 100, 100, t + 0.03, 0.35, 0.08, "sawtooth", 300);
  wpTon(ctx, 1400, 1600, t + 0.05, 0.12, 0.05);
}
/** Alle Wegpunkte grün: Hauptschalter, Brummen, die Lampen ploppen an */
function hellWegpunkteAlle(): void {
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
function hellWegpunkteAus(stoss: boolean): void {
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
function hellKnistern(aus: boolean): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  wpRausch(ctx, t, 0.03, 3400, 2800, aus ? 0.06 : 0.11, 4);
  if (!aus) wpTon(ctx, 1400, 1500, t + 0.01, 0.12, 0.02);
}

/** Aufstieg in einen neuen Kranz-Rang: Rattern, das schneller wird, dann ein Glocken-„Ding“ (Diamant mit Funkeln). */
function hellKranz(art: "silber" | "gold" | "diamant"): void {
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

// ---------- Gleiche Lautstärke für alle Töne und DOS-Piepser (Darstellung „Kontrast“) ----------
// Regel (Fabian 23.10.2026): Alle Töne klingen gleich laut wie heute „Ziel“ (mittlere Lautheit, RMS über die hörbare
// Dauer, nach dem gemeinsamen Ausgang); Zahnrad-Töne halb so laut (−6 dB). Die Faktoren sind einmal ausgemessen
// (rendere(), siehe unten) und hier als Konstanten eingetragen; zur Laufzeit wird nichts gemessen.
const PEGEL: Record<string, number> = {
  // ausgemessen am 23.10.2026 mit berechnePegel() (Spitze bleibt unter 0,9)
  "setzen:mauer": 0.714,
  "setzen:ziel": 1.012,
  "setzen:scheibe": 1.392,
  "setzen:niki": 1.005,
  "entfernen:mauer": 0.998,
  "entfernen:ziel": 1.013,
  "entfernen:scheibe": 1.017,
  "hallo": 1.236,
  "aufnehmen": 1.022,
  "ziel": 1,
  "anstossen": 1.337,
  "ungueltig": 0.843,
  "ketten": 0.587, // F3 Trippelschritte, −12 dB (24.10.2026)
  "klick": 1.638,
  "wegpunkt": 7.466,
  "wegpunkteAlle": 2.272,
  "wegpunkteAus": 1.574,
  "knistern": 16.368,
  "kranz:silber": 1.838,
  "kranz:gold": 1.733,
  "kranz:diamant": 1.882,
  "dos:klick": 0.163,
  "dos:hallo": 0.144,
  "dos:ketten": 0.247,
  "dos:zahnradAuf": 0.068,
  "dos:zahnradAb": 0.07,
  "dos:mauer": 0.163, // gegen die Mauer 3 dB leiser (Fabian 25.10.)
  "dos:ungueltig": 0.272,
  "dos:wegpunkt": 0.139,
  "dos:ziel": 0.138,
  "dos:kranz": 0.134,
  "dos:wegpunkteAus": 0.248,
  // R1 „Weicher Piepser“ (25.10.2026, nach Gehör gleich laut wie die übrigen Töne); DOS dabei leiser gemacht (nur leiser, nie lauter)
  "r1:klick": 0.52,
  "r1:hallo": 0.4,
  "r1:zahnradAuf": 0.175,
  "r1:zahnradAb": 0.201,
  "r1:mauer": 0.637, // gegen die Mauer 3 dB leiser (Fabian 25.10.)
  "r1:ungueltig": 0.881,
  "r1:wegpunkt": 0.379,
  "r1:wegpunkteAus": 0.718,
  "r1:ziel": 0.321,
  "r1:kranz": 0.286,
  // Erfolgs-Töne E2 (25.10.2026, mit messeTon gleich laut wie „Ziel“, nie lauter)
  "dos:erfolg-zeit": 0.138,
  "dos:erfolg-geschafft": 0.137,
  "dos:erfolg-silber": 0.138,
  "dos:erfolg-gold": 0.138,
  "r1:erfolg-zeit": 0.321,
  "r1:erfolg-geschafft": 0.321,
  "r1:erfolg-silber": 0.321,
  "r1:erfolg-gold": 0.317,
};
/** Töne, die halb so laut klingen sollen (Zahnräder, leise Rückmeldungen) */
const HALB = new Set(["setzen:scheibe", "entfernen:scheibe", "aufnehmen", "knistern", "dos:zahnradAuf", "dos:zahnradAb", "r1:zahnradAuf", "r1:zahnradAb"]);
/** Töne, die nur ein Viertel so laut klingen (−12 dB): das Fahrgeräusch im Spiel gegen die Zeit (Fabian 24.10.: „leise“) */
const VIERTEL = new Set(["ketten"]);
export const TON_NAMEN = [
  "setzen:mauer", "setzen:ziel", "setzen:scheibe", "setzen:niki", "entfernen:mauer", "entfernen:ziel", "entfernen:scheibe",
  "hallo", "aufnehmen", "ziel", "anstossen", "ungueltig", "ketten", "klick", "wegpunkt", "wegpunkteAlle", "wegpunkteAus", "knistern",
  "kranz:silber", "kranz:gold", "kranz:diamant",
  "dos:klick", "dos:hallo", "dos:ketten", "dos:zahnradAuf", "dos:zahnradAb", "dos:mauer", "dos:ungueltig", "dos:wegpunkt", "dos:ziel", "dos:kranz", "dos:wegpunkteAus",
  "r1:klick", "r1:hallo", "r1:zahnradAuf", "r1:zahnradAb", "r1:mauer", "r1:ungueltig", "r1:wegpunkt", "r1:ziel", "r1:kranz", "r1:wegpunkteAus",
  "dos:erfolg-zeit", "dos:erfolg-geschafft", "dos:erfolg-silber", "dos:erfolg-gold", "r1:erfolg-zeit", "r1:erfolg-geschafft", "r1:erfolg-silber", "r1:erfolg-gold",
] as const;

const kontrast = () => document.documentElement.classList.contains("dos"); // DOS-Töne in der Darstellung „Kontrast“
/** Töne in Hell und Dunkel: „r1“ = weicher Piepser mit derselben Tonfolge wie DOS (Fabian 25.10.), „klassisch“ = die früheren Klänge */
const HELL_STIL: "r1" | "klassisch" = "r1";

/** Spielt einen Ton mit seinem Pegelfaktor; in der Darstellung „Kontrast“ den DOS-Piepser (falls es einen gibt),
 *  in Hell und Dunkel dieselbe Tonfolge als weichen Piepser (R1). Das Fahrgeräusch bleibt bei den Trippelschritten. */
function klang(name: string, hell: () => void, dos?: [string, [number, number, number?][]] | null): void {
  const vorher = LAUTSTAERKE;
  try {
    if (kontrast() && dos !== undefined) {
      if (!dos) return; // im DOS-Modus still (z. B. Knistern)
      LAUTSTAERKE = PEGEL[dos[0]] ?? 0.35;
      piep(dos[1]);
    } else if (HELL_STIL === "r1" && dos !== undefined && name !== "ketten") {
      if (!dos) return; // wie DOS still (Knistern)
      LAUTSTAERKE = PEGEL[`r1:${dos[0].slice(4)}`] ?? 0.35;
      piep(dos[1], true);
    } else {
      LAUTSTAERKE = PEGEL[name] ?? 1;
      hell();
    }
  } finally {
    LAUTSTAERKE = vorher;
  }
}

/** DOS-Systempiepser: Rechtecktöne [Frequenz Hz, Dauer ms, Pause danach ms], je 2 ms Ein- und 3 ms Ausblenden.
 *  weich (R1): Dreieckston, über 500 Hz eine Oktave tiefer, mindestens 30 ms, 6 ms ein, 20 ms aus; Pausen wie DOS. */
function piep(folge: [number, number, number?][], weich = false): void {
  const ctx = audio();
  if (!ctx || !ausgang) return;
  let t = ctx.currentTime + 0.005;
  for (const [hz, ms, pause = 0] of folge) {
    const d = ms / 1000;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = weich ? "triangle" : "square";
    osc.frequency.setValueAtTime(weich && hz > 500 ? hz / 2 : hz, t);
    g.gain.setValueAtTime(0, t);
    let ende: number;
    if (weich) {
      const dd = Math.max(d, 0.03);
      g.gain.linearRampToValueAtTime(LAUTSTAERKE, t + 0.006);
      g.gain.setValueAtTime(LAUTSTAERKE, t + dd - 0.015);
      g.gain.linearRampToValueAtTime(0, t + dd + 0.02);
      ende = t + dd + 0.04;
    } else {
      g.gain.linearRampToValueAtTime(LAUTSTAERKE, t + 0.002);
      g.gain.setValueAtTime(LAUTSTAERKE, t + Math.max(0.002, d - 0.003));
      g.gain.linearRampToValueAtTime(0, t + d);
      ende = t + d + 0.01;
    }
    osc.connect(g).connect(ausgang);
    osc.start(t);
    osc.stop(ende);
    t += d + pause / 1000;
  }
}
const DOS_ZIEL: [number, number, number?][] = [[880, 80, 10], [1175, 80, 10], [1760, 160]];

export function tonSetzen(art: "mauer" | "ziel" | "scheibe" | "niki"): void {
  klang(`setzen:${art}`, () => hellSetzen(art), art === "scheibe" ? ["dos:zahnradAb", [[1320, 40]]] : ["dos:klick", [[1000, 14]]]);
}
export function tonEntfernen(art: "mauer" | "ziel" | "scheibe"): void {
  klang(`entfernen:${art}`, () => hellEntfernen(art), ["dos:klick", [[1000, 14]]]);
}
export function tonHallo(): void {
  klang("hallo", hellHallo, ["dos:hallo", [[880, 60, 20], [1320, 70]]]);
}
export function tonAufnehmen(anzahl = 1): void {
  klang("aufnehmen", () => hellAufnehmen(anzahl), ["dos:zahnradAuf", [[1760, 40]]]);
}
export function tonZiel(): void {
  klang("ziel", hellZiel, ["dos:ziel", DOS_ZIEL]);
}
/** Erfolgs-Töne E2 „Kurz“ (Fabian 25.10.): je Erfolg eine eigene kurze Folge (Hell/Dunkel als R1, DOS als Piepser) */
export type Erfolg = "zeit" | "geschafft" | "silber" | "gold";
const ERFOLG_FOLGE: Record<Erfolg, [number, number, number?][]> = {
  zeit: [[1568, 40, 40], [2093, 120]],
  geschafft: [[1175, 70, 10], [1760, 140]],
  silber: [[880, 70, 10], [1175, 70, 10], [1760, 160]],
  gold: [[1047, 80, 10], [1319, 80, 10], [1568, 80, 10], [2093, 240]],
};
export function tonErfolg(art: Erfolg): void {
  klang("ziel", hellZiel, [`dos:erfolg-${art}`, ERFOLG_FOLGE[art]]);
}
export function tonAnstossen(): void {
  klang("anstossen", hellAnstossen, ["dos:mauer", [[140, 180]]]);
}
export function tonUngueltig(): void {
  klang("ungueltig", hellUngueltig, ["dos:ungueltig", [[220, 70, 50], [220, 70]]]);
}
export function tonKetten(dauer: number, dreh: boolean): void {
  klang("ketten", () => hellTrippeln(dauer, dreh), ["dos:ketten", [[110, 22]]]);
}
export function tonKlick(): void {
  klang("klick", hellKlick, ["dos:klick", [[1000, 14]]]);
}
export function tonWegpunkt(): void {
  klang("wegpunkt", hellWegpunkt, ["dos:wegpunkt", [[1320, 50]]]);
}
export function tonWegpunkteAlle(): void {
  klang("wegpunkteAlle", hellWegpunkteAlle, ["dos:ziel", DOS_ZIEL]);
}
export function tonWegpunkteAus(stoss: boolean): void {
  klang("wegpunkteAus", () => hellWegpunkteAus(stoss), ["dos:wegpunkteAus", [[330, 60, 20], [220, 90]]]);
}
export function tonKnistern(aus: boolean): void {
  klang("knistern", () => hellKnistern(aus), null);
}
export function tonKranz(art: "silber" | "gold" | "diamant"): void {
  klang(`kranz:${art}`, () => hellKranz(art), ["dos:kranz", [[1047, 90, 10], [1319, 90, 10], [1568, 90, 10], [2093, 260]]]);
}

/** Nur zum Ausmessen der Pegel (Entwicklung): spielt einen Ton in einen OfflineAudioContext und liefert die
 *  mittlere Lautheit (RMS) über die hörbare Dauer, nach dem gemeinsamen Ausgang. faktor: Pegel ohne PEGEL-Tabelle. */
export async function messeTon(name: (typeof TON_NAMEN)[number], wiederholungen = 6): Promise<{ rms: number; spitze: number }> {
  let summe = 0;
  let hoechste = 0;
  for (let w = 0; w < wiederholungen; w++) {
    const offline = new OfflineAudioContext(1, 44100 * 3, 44100);
    const altK = kontext;
    const altA = ausgang;
    const altAn = an;
    const altP = PEGEL[name];
    messKontext = offline as unknown as AudioContext;
    ausgang = offline.createGain();
    ausgang.gain.value = GESAMT_LAUTSTAERKE;
    ausgang.connect(offline.destination);
    an = true;
    PEGEL[name] = 1;
    const dos = name.startsWith("dos:");
    document.documentElement.classList.toggle("dos", dos);
    try {
      spieleZumMessen(name);
    } finally {
      messKontext = null;
      kontext = altK;
      ausgang = altA;
      an = altAn;
      if (altP === undefined) delete PEGEL[name];
      else PEGEL[name] = altP;
    }
    const daten = (await offline.startRendering()).getChannelData(0);
    let spitze = 0;
    for (const x of daten) spitze = Math.max(spitze, Math.abs(x));
    hoechste = Math.max(hoechste, spitze);
    const schwelle = spitze * 0.01;
    let von = 0;
    let bis = daten.length - 1;
    while (von < bis && Math.abs(daten[von]) < schwelle) von++;
    while (bis > von && Math.abs(daten[bis]) < schwelle) bis--;
    let q = 0;
    for (let i = von; i <= bis; i++) q += daten[i] * daten[i];
    summe += Math.sqrt(q / Math.max(1, bis - von + 1));
  }
  return { rms: summe / wiederholungen, spitze: hoechste };
}
function spieleZumMessen(name: string): void {
  const [art, wert] = name.split(":");
  if (art === "setzen") return tonSetzen(wert as "mauer");
  if (art === "entfernen") return tonEntfernen(wert as "mauer");
  if (art === "kranz") return tonKranz(wert as "gold");
  if (art === "dos" || art === "r1") {
    const zu: Record<string, () => void> = {
      klick: tonKlick, hallo: tonHallo, ketten: () => tonKetten(0.2, false), zahnradAuf: () => tonAufnehmen(), zahnradAb: () => tonSetzen("scheibe"),
      mauer: tonAnstossen, ungueltig: tonUngueltig, wegpunkt: tonWegpunkt, ziel: tonZiel, kranz: () => tonKranz("gold"), wegpunkteAus: () => tonWegpunkteAus(false),
      "erfolg-zeit": () => tonErfolg("zeit"), "erfolg-geschafft": () => tonErfolg("geschafft"), "erfolg-silber": () => tonErfolg("silber"), "erfolg-gold": () => tonErfolg("gold"),
    };
    return zu[wert]?.();
  }
  const zu: Record<string, () => void> = {
    hallo: tonHallo, aufnehmen: () => tonAufnehmen(), ziel: tonZiel, anstossen: tonAnstossen, ungueltig: tonUngueltig, ketten: () => tonKetten(0.2, false),
    klick: tonKlick, wegpunkt: tonWegpunkt, wegpunkteAlle: tonWegpunkteAlle, wegpunkteAus: () => tonWegpunkteAus(true), knistern: () => tonKnistern(false),
  };
  zu[name]?.();
}
/** Entwicklung: misst alle Töne und gibt die Faktoren für die PEGEL-Tabelle aus (Ziel = heutiges „Ziel“).
 *  Kein Ton darf übersteuern: der Faktor wird so begrenzt, dass die Spitze unter 0,9 bleibt. */
export async function berechnePegel(): Promise<Record<string, number>> {
  const ziel = (await messeTon("ziel")).rms;
  const neu: Record<string, number> = {};
  for (const n of TON_NAMEN) {
    const { rms, spitze } = await messeTon(n);
    const f = rms > 0 ? (ziel * (VIERTEL.has(n) ? 0.25 : HALB.has(n) ? 0.5 : 1)) / rms : 1;
    neu[n] = Math.round(Math.min(f, 0.9 / Math.max(spitze, 1e-6)) * 1000) / 1000;
  }
  return neu;
}
