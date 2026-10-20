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

// Bildhafte Symbole (Knöpfe und Menüs für Kinder)
const OKT = ((): string => {let s = "";for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;s+=(i?'L':'M')+(9.5*Math.cos(a)).toFixed(2)+' '+(9.5*Math.sin(a)).toFixed(2)}return s+'Z'})();
Object.assign(FORMEN, {
 ordnerHoch:{d:'M-9.5 7.5V-6.5a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5h9.5a1.5 1.5 0 0 1 1.5 1.5v10.5a1.5 1.5 0 0 1-1.5 1.5h-16a1.5 1.5 0 0 1-1.5-1.5zM0 5.5v-7M-3 1.5l3-3l3 3',f:'M-9.5 7.5V-6.5a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5h9.5a1.5 1.5 0 0 1 1.5 1.5v10.5a1.5 1.5 0 0 1-1.5 1.5h-16a1.5 1.5 0 0 1-1.5-1.5z'},
 globus:{d:'M-1.5 -6a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM-9 1.5h15M-1.5 -6c-3.2 4-3.2 11 0 15c3.2-4 3.2-11 0-15M7.5 -10.5v6M4.5 -7.5h6',f:'M-1.5 -6a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15z'},
 globusLevel:{d:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM-9 0h18M0 -9c-3.8 5-3.8 13 0 18c3.8-5 3.8-13 0-18M-7.8 -4.5h15.6M-7.8 4.5h15.6',f:'M0 -9a9 9 0 1 1 0 18a9 9 0 1 1 0-18z'},
 fuesse:{d:'M-4.5 -9.5c-2.4 0-3.4 3-3 5.7s1.4 3.8 3 3.8s2.5-1.4 2.5-3.8s-.4-5.7-2.5-5.7zM-6.8 2.5h4.4v2a2.2 2.2 0 0 1-4.4 0zM4.5 -5c2.4 0 3.4 3 3 5.7s-1.4 3.8-3 3.8s-2.5-1.4-2.5-3.8s.4-5.7 2.5-5.7zM2.3 7h4.4v.3a2.2 2.2 0 0 1-4.4 0z',f:'M-4.5 -9.5c-2.4 0-3.4 3-3 5.7s1.4 3.8 3 3.8s2.5-1.4 2.5-3.8s-.4-5.7-2.5-5.7zM-6.8 2.5h4.4v2a2.2 2.2 0 0 1-4.4 0zM4.5 -5c2.4 0 3.4 3 3 5.7s-1.4 3.8-3 3.8s-2.5-1.4-2.5-3.8s.4-5.7 2.5-5.7zM2.3 7h4.4v.3a2.2 2.2 0 0 1-4.4 0z'},
 schild:{d:OKT+'M-4.5 0h9',f:OKT,w:1.9},
 flagge:{d:'M-6.5 9.5v-19M-6.5 -8.5h13l-3 4.5l3 4.5h-13',f:'M-6.5 -8.5h13l-3 4.5l3 4.5h-13z'},
 hase:{d:'M0 -0.5a6.5 5.5 0 1 1 0 11a6.5 5.5 0 1 1 0-11zM-2.5 0c-2.2-4-2.6-9-.9-10.2s3.2 4 2.9 9.6M2.5 0c2.2-4 2.6-9 .9-10.2s-3.2 4-2.9 9.6M-2.3 4.3h.01M2.3 4.3h.01M-.8 6.6h1.6',f:'M0 -0.5a6.5 5.5 0 1 1 0 11a6.5 5.5 0 1 1 0-11zM-2.5 0c-2.2-4-2.6-9-.9-10.2s3.2 4 2.9 9.6zM2.5 0c2.2-4 2.6-9 .9-10.2s-3.2 4-2.9 9.6z'},
 kroete:{d:'M-8.5 4a7.5 7.5 0 0 1 15 0zM-3.5 4l1.5-6.5M2.5 4l-1-6.5M-7.5 0h13.5M6.5 2.5a2.5 2.5 0 1 1 2.5 1.5h-2M-5.5 4v3M3.5 4v3',f:'M-8.5 4a7.5 7.5 0 0 1 15 0z'},
 konsole:{d:'M-6 -5h12a5 5 0 0 1 4.8 3.6l1.5 6.4a2.8 2.8 0 0 1-4.8 2.5l-2.5-3h-10l-2.5 3a2.8 2.8 0 0 1-4.8-2.5l1.5-6.4A5 5 0 0 1-6 -5zM-6 -2v4M-8 0h4M5 -1.5h.01M7.5 1h.01',f:'M-6 -5h12a5 5 0 0 1 4.8 3.6l1.5 6.4a2.8 2.8 0 0 1-4.8 2.5l-2.5-3h-10l-2.5 3a2.8 2.8 0 0 1-4.8-2.5l1.5-6.4A5 5 0 0 1-6 -5z'},
 blase:{d:'M-7.5 -8.5h15a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 4v-4h-2.5a1.5 1.5 0 0 1-1.5-1.5v-10a1.5 1.5 0 0 1 1.5-1.5zM0 -2v4.5M0 -5h.01',f:'M-7.5 -8.5h15a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 4v-4h-2.5a1.5 1.5 0 0 1-1.5-1.5v-10a1.5 1.5 0 0 1 1.5-1.5z'},
 buch:{d:'M0 -6c-2.5-2-6-2.5-9-2v15c3-.5 6.5 0 9 2c2.5-2 6-2.5 9-2v-15c-3-.5-6.5 0-9 2zM0 -6v15',f:'M0 -6c-2.5-2-6-2.5-9-2v15c3-.5 6.5 0 9 2c2.5-2 6-2.5 9-2v-15c-3-.5-6.5 0-9 2z'},
});
Object.assign(FORMEN, {
 terminal:{d:'M-9 -7h18a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-18a1.5 1.5 0 0 1-1.5-1.5v-11a1.5 1.5 0 0 1 1.5-1.5zM-6 -2.5l3.5 3-3.5 3M0 4h5',f:'M-9 -7h18a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-18a1.5 1.5 0 0 1-1.5-1.5v-11a1.5 1.5 0 0 1 1.5-1.5z'},
 gamepad:{d:'M-5 -5.5h10a5.5 5.5 0 0 1 0 11h-10a5.5 5.5 0 0 1 0-11zM-7.5 0h4M-5.5 -2v4M3.5 -1h.01M6 1.5h.01',f:'M-5 -5.5h10a5.5 5.5 0 0 1 0 11h-10a5.5 5.5 0 0 1 0-11z',w:1.9},
 wellen:{d:'M-9 -4c3-3 6 3 9 0s6-3 9 0M-9 2c3-3 6 3 9 0s6-3 9 0M-7 8h14',f:''},
});
Object.assign(AKZENT, {terminal:['#2cc4c0','#4fd6d2'],gamepad:['#f2a33a','#ffbf66'],wellen:['#c2477a','#e07aa4'],ordnerHoch:['#e0a020','#f2bd4d'],globus:['#3a7bf0','#6c9cf5'],schild:['#e8705d','#f08a79'],globusLevel:['#2cc4c0','#4fd6d2'],fuesse:['#4cc06c','#6fd98c'],flagge:['#8fb3f5','#a9c4f7'],hase:['#ff6a55','#ff8a79'],kroete:['#4cc06c','#6fd98c'],konsole:['#f2a33a','#ffbf66'],blase:['#2cc4c0','#4fd6d2'],buch:['#8a94a8','#a9b1c2']});

/** Kopfleiste H1: einheitliche weiße Symbole (24er-Box, Linie 2.2, nur Dreiecke und Stopp-Quadrat gefüllt). */
const KOPF: Record<string, { d: string; s?: string }> = {
 neu:{d:'M-5.5 -9.5h7l5 5v13a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM1.5 -9.5v5h5M0 -1v7M-3.5 2.5h7'},
 oeffnen:{d:'M-9.5 7.5v-14a1 1 0 0 1 1-1h5l2 2.5h8a1 1 0 0 1 1 1v2M-9.5 7.5l3-8.5h16.5l-3 8.5z'},
 sichern:{d:'M0 -9.5v11M-4.5 -3l4.5 4.5l4.5-4.5M-9.5 4v4a1 1 0 0 0 1 1h17a1 1 0 0 0 1-1v-4'},
 start:{s:'M-6 -8.5v17l14-8.5z',d:'M-6 -8.5v17l14-8.5z'},
 pause:{s:'M-6.5 -8h3.5v16h-3.5zM3 -8h3.5v16h-3.5z',d:'M-6.5 -8h3.5v16h-3.5zM3 -8h3.5v16h-3.5z'},
 schritt:{s:'M-8 -7.5v15l10.5-7.5z',d:'M-8 -7.5v15l10.5-7.5zM7 -7.5v15'},
 stopp:{s:'M-6.5 -7h13a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 .5-.5z',d:'M-6.5 -7h13a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 .5-.5z'},
 anfang:{s:'M8 -7.5v15l-10.5-7.5z',d:'M-7 -7.5v15M8 -7.5v15l-10.5-7.5z'},
 zurueck:{d:'M-8 -3h10a5.5 5.5 0 0 1 0 11h-5M-4 -7.5l-4 4.5l4 4.5'},
 bleiben:{d:'M0 -9.5a5 5 0 0 1 5 5c0 4-5 10-5 10s-5-6-5-10a5 5 0 0 1 5-5zM0 9.5h.01M0 -4.5h.01'},
 regler:{d:'M-9 -5h6M3 -5h6M-9 5h11M8 5h1M0 -5a3 3 0 1 1-6 0a3 3 0 1 1 6 0M8 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0'},
};
/** Altes Zeichen der Kopfleiste → Symbol des Satzes H1 */
export const KOPF_ZEICHEN: Record<string, string> = { "✚": "neu", "📂": "oeffnen", "💾": "sichern", "▶": "start", "❚❚": "pause", "⏯": "schritt", "■": "stopp", "⏮": "anfang", "↶": "zurueck", "✕": "bleiben", "⚙": "regler" };
export function kopfSymbol(name: string, groesse = 20): string {
  const I = KOPF[name];
  if (!I) return "";
  return `<svg class="sym-svg kopf-sym" viewBox="-12 -12 24 24" width="${groesse}" height="${groesse}" aria-hidden="true">${I.s ? `<path d="${I.s}" fill="currentColor"/>` : ""}<path d="${I.d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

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
export const ZEICHEN: Record<string, string> = { "✚": "globus", "📂": "ordnerHoch", "💾": "download", "▶": "start", "❚❚": "pause", "⏯": "fuesse", "■": "schild", "⏮": "flagge", "↶": "zurueck", "✕": "bleiben", "⚙": "regler" };
