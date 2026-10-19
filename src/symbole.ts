// Einheitliche Symbole im Stil „Linie mit Farbfläche“ (Entwurf C): Linie in currentColor, Fläche darunter ohne Kontur.
// Formen in einer 24er-Box um (0,0). AKZENT: [hell, dunkel] je Symbol, für die Farbfelder in den Menüs.
/* eslint-disable */
interface Form { d: string; f?: string; f2?: string; w?: number; w2?: number; k?: string; solid?: string; dot?: [number, number] }
export const AKZENT: Record<string, [string, string]> ={neu:['#3a7bf0','#6c9cf5'],ordner:['#e0a020','#f2bd4d'],sichern:['#3a7bf0','#6c9cf5'],start:['#4cc06c','#6fd98c'],pause:['#f2a33a','#ffbf66'],schritt:['#4cc06c','#6fd98c'],stopp:['#e8705d','#f08a79'],anfang:['#8fb3f5','#a9c4f7'],regler:['#8a94a8','#a9b1c2'],
 level:['#2cc4c0','#4fd6d2'],rechner:['#3a7bf0','#6c9cf5'],dateiHoch:['#b48cf0','#c6a6f5'],stern:['#ffab4d','#ffc06a'],download:['#3a7bf0','#6c9cf5'],dateiRunter:['#b48cf0','#c6a6f5'],wolke:['#2cc4c0','#4fd6d2'],
 tempo:['#ff6a55','#ff8a79'],ton:['#3a7bf0','#6c9cf5'],kreuz:['#f2a33a','#ffbf66'],mond:['#7b6cf0','#a69cf7'],figur:['#3a7bf0','#6c9cf5'],info:['#2cc4c0','#4fd6d2'],impressum:['#8a94a8','#a9b1c2'],muell:['#e8705d','#f08a79'],person:['#8a94a8','#a9b1c2'],zurueck:['#f0ad4e','#f5c27a'],bleiben:['#8a94a8','#a9b1c2']};
// Formen in einer 24er-Box um (0,0): d = Linien, f = Fläche, k = Aussparung (nur gefüllt)
const star = ((): string => {let s = "";for(let i=0;i<10;i++){const r=i%2?4.2:9.5,a=-Math.PI/2+i*Math.PI/5;s+=(i?'L':'M')+(r*Math.cos(a)).toFixed(2)+' '+(r*Math.sin(a)+.6).toFixed(2)}return s+'Z'})();
const FILE='M-6 -9.5h8l5.5 5.5v12a1.5 1.5 0 0 1-1.5 1.5h-12a1.5 1.5 0 0 1-1.5-1.5v-16a1.5 1.5 0 0 1 1.5-1.5z';
const DOC='M-6 -9.5h12a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5h-12a1.5 1.5 0 0 1-1.5-1.5v-16a1.5 1.5 0 0 1 1.5-1.5z';
const FORMEN: Record<string, Form> = {
 neu:{d:'M0 -8v16M-8 0h16',f:'',w:2.4},
 ordner:{d:'M-9.5 7V-6.5a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5h7a1.5 1.5 0 0 1 1.5 1.5v1.5M-9.5 7l3-8h16l-3 8z',f:'M-9.5 7V-6.5a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5h7a1.5 1.5 0 0 1 1.5 1.5v1.5h-12.5l-3 8z',f2:'M-9.5 7l3-8h16l-3 8z',k:'M-6.5 -1l-3 8'},
 sichern:{d:'M-7.5 -9h11.5l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5h-15a1.5 1.5 0 0 1-1.5-1.5v-15a1.5 1.5 0 0 1 1.5-1.5zM-5 -9v5h8v-5M-5 9v-6h10v6',f:'M-7.5 -9h11.5l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5h-15a1.5 1.5 0 0 1-1.5-1.5v-15a1.5 1.5 0 0 1 1.5-1.5z',k:'M-4.5 -8.5v4h7.5v-4M-4.5 8.5v-5h9v5'},
 start:{d:'M-5.5 -8.5v17l13.5-8.5z',f:'M-5.5 -8.5v17l13.5-8.5z'},
 pause:{d:'M-6.5 -8h3.5v16h-3.5zM3 -8h3.5v16h-3.5z',f:'M-6.5 -8h3.5v16h-3.5zM3 -8h3.5v16h-3.5z'},
 schritt:{d:'M-7.5 -7.5v15l10.5-7.5zM7.5 -7.5v15',f:'M-7.5 -7.5v15l10.5-7.5z',w2:3},
 stopp:{d:'M-5.5 -7h11a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5v-11a1.5 1.5 0 0 1 1.5-1.5z',f:'M-5.5 -7h11a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5v-11a1.5 1.5 0 0 1 1.5-1.5z'},
 anfang:{d:'M-7.5 -8v16M8 -8v16l-11.5-8z',f:'M8 -8v16l-11.5-8z',w2:3},
 regler:{d:'M-9 -5h5M2 -5h7M-9 5h9M6 5h3M2 -5a3 3 0 1 1-6 0a3 3 0 1 1 6 0M6 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0',f:'M2 -5a3 3 0 1 1-6 0a3 3 0 1 1 6 0M6 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0'},
 level:{d:'M-7 -8.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-14a1.5 1.5 0 0 1-1.5-1.5v-14a1.5 1.5 0 0 1 1.5-1.5zM-8.5 -2.8h17M-8.5 2.8h17M-2.8 -8.5v17M2.8 -8.5v17',f:'M-2.8 -2.8h5.6v5.6h-5.6z',solid:'M-7 -8.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-14a1.5 1.5 0 0 1-1.5-1.5v-14a1.5 1.5 0 0 1 1.5-1.5z',k:'M-8.5 -2.8h17M-8.5 2.8h17M-2.8 -8.5v17M2.8 -8.5v17'},
 rechner:{d:'M-7 -7.5h14a1 1 0 0 1 1 1v9h-16v-9a1 1 0 0 1 1-1zM-10.5 2.5h21l-1.5 4.5h-18z',f:'M-7 -7.5h14a1 1 0 0 1 1 1v9h-16v-9a1 1 0 0 1 1-1z',f2:'M-10.5 2.5h21l-1.5 4.5h-18z',k:'M-8 2.5h16'},
 dateiHoch:{d:FILE+'M2 -9.5v5.5h5.5M0 6v-7M-3 2l3-3l3 3',f:FILE,k:'M0 6v-7M-3 2l3-3l3 3'},
 stern:{d:star,f:star},
 download:{d:'M0 -9.5v12M-4.5 -2L0 2.5l4.5-4.5M-9.5 3.5v4a1.5 1.5 0 0 0 1.5 1.5h16a1.5 1.5 0 0 0 1.5-1.5v-4',f:'M-9.5 5h19v2.5a1.5 1.5 0 0 1-1.5 1.5h-16a1.5 1.5 0 0 1-1.5-1.5z',w2:2.6},
 dateiRunter:{d:FILE+'M2 -9.5v5.5h5.5M0 -1v7M-3 3l3 3l3-3',f:FILE,k:'M0 -1v7M-3 3l3 3l3-3'},
 wolke:{d:'M-5 7.5h11a4.5 4.5 0 0 0 .8-8.9a6.5 6.5 0 0 0-12.6 1a4 4 0 0 0 .8 7.9zM0 5v-6.5M-3 1l3-3l3 3',f:'M-5 7.5h11a4.5 4.5 0 0 0 .8-8.9a6.5 6.5 0 0 0-12.6 1a4 4 0 0 0 .8 7.9z',k:'M0 5v-6.5M-3 1l3-3l3 3'},
 tempo:{d:'M-9 5a9 9 0 1 1 18 0zM0 5l4.5-6.5',f:'M-9 5a9 9 0 1 1 18 0z',k:'M0 5l4.5-6.5'},
 ton:{d:'M-9.5 -3.5h4l5.5-5v17l-5.5-5h-4zM4 -4a6 6 0 0 1 0 8M7 -7.5a10.5 10.5 0 0 1 0 15',f:'M-9.5 -3.5h4l5.5-5v17l-5.5-5h-4z'},
 kreuz:{d:'M-3 -9h6v6h6v6h-6v6h-6v-6h-6v-6h6z',f:'M-3 -9h6v6h6v6h-6v6h-6v-6h-6v-6h6z'},
 mond:{d:'M8.5 3A8.5 8.5 0 1 1-3 -8.5A6.8 6.8 0 0 0 8.5 3z',f:'M8.5 3A8.5 8.5 0 1 1-3 -8.5A6.8 6.8 0 0 0 8.5 3z'},
 figur:{d:'M-6.5 -4h13a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13a1.5 1.5 0 0 1-1.5-1.5v-9a1.5 1.5 0 0 1 1.5-1.5zM0 -4v-4M-3 1.5h.01M3 1.5h.01',f:'M-6.5 -4h13a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13a1.5 1.5 0 0 1-1.5-1.5v-9a1.5 1.5 0 0 1 1.5-1.5z',k:'M-3 1.5h.01M3 1.5h.01',dot:[0,-9]},
 info:{d:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM0 -1v6M0 -4.5h.01',f:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18z',k:'M0 -1v6M0 -4.5h.01'},
 impressum:{d:DOC+'M-3.5 -4h7M-3.5 0h7M-3.5 4h4.5',f:DOC,k:'M-3 -4h6M-3 0h6M-3 4h4'},
 muell:{d:'M-9 -5.5h18M-3 -5.5v-2.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.5M-6.5 -5.5l1 14h11l1-14M-1.8 -1v5.5M1.8 -1v5.5',f:'M-6.5 -5.5l1 14h11l1-14z',k:'M-1.8 -1v5.5M1.8 -1v5.5'},
 zurueck:{d:'M-3.5 -3h7a5.5 5.5 0 0 1 0 11H-2M-3.5 -8.5L-9.5 -3L-3.5 2.5z',f:'M-3.5 -8.5L-9.5 -3L-3.5 2.5z'},
 bleiben:{d:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM-3.5 -3.5l7 7M3.5 -3.5l-7 7',f:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18z'},
 person:{d:'M0 -1.5a4 4 0 1 0 0-8a4 4 0 1 0 0 8zM-7.5 9a7.5 7.5 0 0 1 15 0',f:'M0 -1.5a4 4 0 1 0 0-8a4 4 0 1 0 0 8zM-7.5 9a7.5 7.5 0 0 1 15 0z'}};

/** SVG-Symbol: Linie in currentColor, Fläche in var(--sym-fuell). */
export function symbol(name: string, groesse = 20): string {
  const I = FORMEN[name];
  if (!I) return "";
  const flaeche = I.f ? `<path class="sym-f" d="${I.f}${I.f2 ?? ""}"/>` : "";
  const punkt = I.dot ? `<circle class="sym-p" cx="${I.dot[0]}" cy="${I.dot[1]}" r="1.6"/>` : "";
  return `<svg class="sym-svg" viewBox="-12 -12 24 24" width="${groesse}" height="${groesse}" aria-hidden="true">${flaeche}<path class="sym-l" d="${I.d}" stroke-width="${I.w ?? 1.9}"/>${punkt}</svg>`;
}

/** Pfeil nach unten für Aufklappmenüs. */
export const CHEVRON = `<svg class="chevron" viewBox="-6 -4 12 8" width="10" height="8" aria-hidden="true"><path d="M-4 -2l4 4l4-4"/></svg>`;

/** Bisherige Zeichen → Symbolname */
export const ZEICHEN: Record<string, string> = { "✚": "neu", "📂": "ordner", "💾": "sichern", "▶": "start", "❚❚": "pause", "⏯": "schritt", "■": "stopp", "⏮": "anfang", "↶": "zurueck", "✕": "bleiben", "⚙": "regler" };
