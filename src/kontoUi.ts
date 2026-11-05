// Oberfläche für Benutzer, Statistik und „Meine Level“: Zeilen im Einstellungsmenü und ein Dialog.
import * as konto from "./konto";
import { pruefeVorname } from "./namen";
import { erkenneDatei } from "./worldFile";
import { symbol } from "./symbole";
import { kranz, miniBand, rang } from "./lesezeichen";
import { feiereKranz } from "./feier";
import { freigabe } from "./freigaben";
import { urkundeFrei } from "./urkunde";
import { zeigeUrkunde } from "./urkundeFenster";
import { pruefeText } from "./eingabe";

type Art = "info" | "erfolg" | "fehler" | "statistik" | "begruessung" | "tipp";

export interface KontoUmgebung {
  melde(text: string, art?: Art): void;
  /** Begrüßung mit Winken und Ton */
  begruesse(text: string): void;
  oeffneWelt(text: string, name: string): void;
  /** aktuelle Welt samt Programm im Dateiformat und ihr Name */
  aktuellerStand(): { text: string; name: string };
  herunterladen(): void;
  /** Level wurde online unter diesem Namen gespeichert: wird zum Dateinamen beim Herunterladen */
  gespeichertAls(name: string): void;
  anzahlAnweisungen(): number;
  sichereAnweisungen(): void;
  /** alle eigenen Anweisungen im Arbeitsbereich als Blockly-XML */
  anweisungenXml(): string;
  /** gespeicherte Anweisungen (XML) in den Arbeitsbereich laden */
  ladeAnweisungen(xml: string, name: string): void;
  /** eigene Anweisungen im Arbeitsbereich durch die des aktuellen Benutzers (bzw. des Geräts) ersetzen */
  tauscheAnweisungen(): void;
  schliesseEinstellungen(): void;
  /** Farben der gewählten Figur: [hell, dunkel, Linie] */
  figurFarben(): [string, string, string];
  zeigeDatenschutz(): void;
  /** Ist die Welt noch die unveränderte neue Welt vom Start? Dann darf die zuletzt geöffnete sie ersetzen. */
  istUnberuehrt(): boolean;
  oeffneZuletzt(z: konto.ZuletztWelt): void | Promise<void>;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, eigenschaften: Partial<HTMLElementTagNameMap[K]> & { klasse?: string } = {}, ...kinder: (Node | string)[]): HTMLElementTagNameMap[K] {
  const { klasse, ...rest } = eigenschaften;
  const e = Object.assign(document.createElement(tag), rest);
  if (klasse) e.className = klasse;
  e.append(...kinder);
  return e;
}
const fehlerText = (e: unknown) => (e instanceof konto.ServerFehler ? e.message : "Etwas hat nicht geklappt.");

export function richteKontoEin(u: KontoUmgebung): void {
  const dialog = $<HTMLDialogElement>("konto");
  const titel = $("konto-titel");
  const inhalt = $("konto-inhalt");
  dialog.querySelector(".schliessen")!.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());

  function zeige(t: string, ...teile: Node[]): void {
    titel.textContent = t;
    inhalt.replaceChildren(...teile);
    if (!dialog.open) dialog.showModal();
    inhalt.querySelector<HTMLInputElement>("input")?.focus();
  }

  // ---------- Benutzer-Knopf mit Avatar und eigenem Menü ----------
  const knopf = $<HTMLButtonElement>("konto-knopf");
  const menue = $("konto-menue");
  const zeigeMenue = (offen: boolean) => {
    menue.hidden = !offen;
    knopf.setAttribute("aria-expanded", String(offen));
  };
  knopf.addEventListener("click", (e) => {
    e.stopPropagation();
    const auf = menue.hidden;
    if (auf) document.dispatchEvent(new CustomEvent("menue-auf", { detail: "konto" }));
    zeigeMenue(auf);
  });
  document.addEventListener("menue-auf", (e) => (e as CustomEvent).detail !== "konto" && zeigeMenue(false));
  menue.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => zeigeMenue(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && zeigeMenue(false));

  /** Avatar: angemeldet der Anfangsbuchstabe auf den Farben der gewählten Figur, sonst ein allgemeiner Benutzer. */
  function zeigeAvatar(): void {
    const k = konto.angemeldet();
    const [hell, dunkel, linie] = u.figurFarben();
    const avatar = $("avatar");
    avatar.style.setProperty("--avatar-hell", hell);
    avatar.style.setProperty("--avatar-dunkel", dunkel);
    avatar.style.setProperty("--avatar-linie", linie);
    avatar.classList.toggle("angemeldet", !!k);
    avatar.innerHTML = k
      ? `<span>${(k.vorname.trim()[0] ?? k.name[0]).toUpperCase().replace(/[<>&]/g, "")}</span>`
      : `<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4.5 20.5c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6"/></svg>`;
    // Zahnradkranz als Rang (aus Gold und Silber); bei einem Rangwechsel ploppt er herein
    let huelle = avatar.parentElement!;
    if (!huelle.classList.contains("kranz")) {
      huelle = el("span", { klasse: "kranz" });
      avatar.replaceWith(huelle);
      huelle.append(avatar);
    }
    const { gold, silber } = konto.baender();
    const r = rang(gold, silber);
    const stufen = freigabe().stufen === "an"; // Werkstatt: Ränge und Feier
    huelle.querySelector(".kranz-svg")?.remove();
    huelle.classList.toggle("mit-kranz", stufen && !!r.art);
    if (stufen && r.art) huelle.insertAdjacentHTML("afterbegin", kranz(r));
    // Aufstieg feiern, je Rang nur einmal (gemerkt je Benutzer bzw. Gerät); erst wenn die Level-Liste bekannt ist
    if (konto.vorgegebeneBekannt()) {
      const merkName = `niki.kranz.${k?.name ?? "geraet"}`;
      let gefeiert = -1;
      try {
        gefeiert = Number(localStorage.getItem(merkName) ?? -1);
      } catch {
        /* ohne Speicher */
      }
      if (gefeiert < 0) gefeiert = r.stufe; // zum ersten Mal: der heutige Rang gilt als schon gefeiert
      else if (r.stufe > gefeiert) {
        if (stufen) feiereKranz(huelle, r);
        gefeiert = r.stufe;
      }
      try {
        localStorage.setItem(merkName, String(Math.max(gefeiert, r.stufe)));
      } catch {
        /* ohne Speicher */
      }
    }
    $("konto-knopf-text").textContent = k ? k.vorname : "Anmelden";
    const titel = k ? `Angemeldet als ${k.vorname} (${k.name})` : "Benutzer: anmelden oder anlegen";
    knopf.title = titel;
    knopf.setAttribute("aria-label", titel);
  }
  // für main.ts: nach Figurwechsel neu einfärben, nach neuen Lesezeichen den Kranz prüfen
  document.addEventListener("niki-figur", zeigeAvatar);
  document.addEventListener("niki-lesezeichen", () => {
    zeigeAvatar();
    zeigeZeilen();
  });
  document.addEventListener("niki-freigaben", () => {
    zeigeAvatar();
    zeigeZeilen();
  });

  // ---------- Zeilen im Benutzer-Menü ----------
  const zeilen = $("konto-zeilen");
  function zeile(text: string, rechts: string, aktion: () => void, klasse = ""): HTMLButtonElement {
    const k = el("button", { type: "button", klasse: `zeile figur-zeile ${klasse}` }, el("span", {}, text), el("span", {}, rechts));
    k.addEventListener("click", (e) => {
      e.stopPropagation();
      zeigeMenue(false);
      aktion();
    });
    return k;
  }
  // M3 (Fabian 02.11.): ANMELDUNG und FORTSCHRITT; „Meine Level“ und „Meine Anweisungen“ stehen nur im Öffnen-Menü
  function zeigeZeilen(): void {
    const k = konto.angemeldet();
    const gruppe = (t: string) => el("div", { klasse: "menue-gruppe" }, t);
    const teile: Node[] = [gruppe("Anmeldung")];
    if (konto.verfuegbar()) {
      if (k) {
        // U1 (Fabian 05.11.): der Name öffnet „Mein Benutzer“ mit Daten, Datenschutz und Löschen
        const name = el("div", { klasse: "zeile konto-name" }, el("span", {}, k.vorname), el("strong", {}, k.name));
        teile.push(klickbar(name, "Mein Benutzer öffnen", zeigeMeinBenutzer));
        teile.push(zeile("Abmelden", "", () => void abmelden()));
      } else {
        teile.push(zeile("Anmelden …", "", zeigeAnmelden));
        if (freigabe().anmeldung === "an") teile.push(zeile("Benutzer anlegen …", "", zeigeAnlegen));
      }
    }
    else teile.push(el("p", { klasse: "zeile konto-klein" }, "Anmelden geht nur auf der Website mit Server."));
    teile.push(el("div", { klasse: "menue-trenner" }), gruppe("Fortschritt"));
    // Gold, Silber und Rang führen wie „Statistik und Urkunde …“ zur Statistik (Fabian 02.11.)
    // „Statistik und Urkunde …“ als eigene Zeile entfällt (U1)
    for (const z of rangZeilen()) teile.push(klickbar(z, "Statistik und Urkunde öffnen", zeigeStatistik));
    zeilen.replaceChildren(...teile);
    zeigeAvatar();
  }
  /** Eine Menüzeile anklickbar machen (Maus und Tastatur), z. B. Name, Gold und Silber, Rang */
  function klickbar(z: HTMLElement, titel: string, aktion: () => void): HTMLElement {
    z.classList.add("konto-klick");
    z.setAttribute("role", "button");
    z.tabIndex = 0;
    z.title = titel;
    const oeffne = (e: Event) => {
      e.stopPropagation();
      zeigeMenue(false);
      aktion();
    };
    z.addEventListener("click", oeffne);
    z.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), oeffne(e)));
    return z;
  }
  /** Fenster „Mein Benutzer“: Benutzername groß, darunter Daten herunterladen, Datenschutz und Löschen */
  function zeigeMeinBenutzer(): void {
    const k = konto.angemeldet();
    if (!k) return;
    const daten = el("button", { type: "button", klasse: "konto-zweit" }, "Meine Daten herunterladen");
    daten.addEventListener("click", () => void ladeAuskunft());
    const schutz = el("button", { type: "button", klasse: "konto-zweit" }, "Datenschutz ansehen");
    schutz.addEventListener("click", () => u.zeigeDatenschutz());
    const loeschen = el("button", { type: "button", klasse: "konto-haupt gefahr" }, "Benutzer löschen …");
    loeschen.addEventListener("click", zeigeLoeschen);
    zeige(
      "Mein Benutzer",
      el("p", {}, `Hallo ${k.vorname}! Dein Benutzername zum Anmelden:`),
      el("p", { klasse: "konto-gross" }, k.name),
      daten,
      schutz,
      loeschen,
    );
  }
  konto.wennAbgemeldet(() => {
    u.melde("Du bist nicht mehr angemeldet. Deine Arbeit bleibt hier, melde dich zum Speichern wieder an.", "fehler");
    u.tauscheAnweisungen();
    zeigeZeilen();
  });

  // ---------- Anmelden ----------
  let sperrTimer: number | undefined;
  function zeigeAnmelden(): void {
    const feld = el("input", { type: "text", autocomplete: "username", placeholder: "z. B. fab123456", maxLength: 9, klasse: "konto-eingabe" });
    feld.dataset.ohnePruefung = ""; // Benutzername: nur Buchstaben und Ziffern
    feld.setAttribute("autocapitalize", "off");
    feld.setAttribute("spellcheck", "false");
    const meldung = el("p", { klasse: "konto-meldung" });
    const knopf = el("button", { type: "submit", klasse: "konto-haupt" }, "Anmelden");
    const anlegenLink = el("button", { type: "button", klasse: "konto-link" }, "Noch keinen Benutzer? Hier anlegen");
    anlegenLink.addEventListener("click", zeigeAnlegen);
    const form = el("form", { klasse: "konto-form" }, el("label", {}, "Dein Benutzername", feld), knopf, meldung, ...(freigabe().anmeldung === "an" ? [anlegenLink] : []));
    const sperre = () => {
      window.clearInterval(sperrTimer);
      const rest = konto.sperreRest();
      knopf.disabled = rest > 0;
      if (rest <= 0) return;
      const zeigeRest = () => {
        const r = konto.sperreRest();
        if (r <= 0) {
          window.clearInterval(sperrTimer);
          knopf.disabled = false;
          meldung.textContent = "Du kannst es jetzt wieder versuchen.";
          return;
        }
        meldung.textContent = `Zu viele falsche Versuche. Warte noch ${r < 60 ? `${r} Sekunden` : `${Math.ceil(r / 60)} Minuten`}. Niki kannst du so lange ohne Anmeldung benutzen.`;
      };
      zeigeRest();
      sperrTimer = window.setInterval(zeigeRest, 1000);
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!feld.value.trim()) return;
      knopf.disabled = true;
      try {
        const r = await konto.anmelden(feld.value);
        if (!r.ok) {
          meldung.textContent = r.fehler;
          knopf.disabled = false;
          sperre();
          return;
        }
        nachAnmeldung(r.konto, r.vorher);
      } catch (fehler) {
        meldung.textContent = fehlerText(fehler);
        knopf.disabled = false;
      }
    });
    zeige("Anmelden", form);
    sperre();
  }

  // ---------- Anlegen ----------
  function zeigeAnlegen(): void {
    const feld = el("input", { type: "text", autocomplete: "given-name", placeholder: "Vorname", maxLength: 40, klasse: "konto-eingabe" });
    const vorschau = el("p", { klasse: "konto-klein" }, "Dein Benutzername besteht aus den ersten drei Buchstaben und sechs Ziffern.");
    feld.addEventListener("input", () => {
      const ok = !feld.value.trim() || pruefeVorname(feld.value) !== null;
      vorschau.textContent = !feld.value.trim()
        ? "Dein Benutzername besteht aus den ersten drei Buchstaben und sechs Ziffern."
        : ok
          ? `Dein Benutzername wird so aussehen: ${konto.namensanfang(feld.value)} und sechs Ziffern.`
          : "Bitte nur Buchstaben verwenden (mindestens 2, höchstens 30).";
      vorschau.classList.toggle("konto-fehler", !ok);
    });
    const meldung = el("p", { klasse: "konto-meldung" });
    const knopf = el("button", { type: "submit", klasse: "konto-haupt", disabled: true }, "Benutzer anlegen");
    // Einwilligung (Fabian 05.11.): erst mit Häkchen lässt sich der Benutzer anlegen
    const haken = el("input", { type: "checkbox" });
    haken.addEventListener("change", () => (knopf.disabled = !haken.checked));
    const datenschutz = el("button", { type: "button", klasse: "konto-link" }, "Was wird gespeichert?");
    datenschutz.addEventListener("click", () => {
      // Datenschutz liegt über dem Fenster; nach dem Schließen ist „Benutzer anlegen“ wieder da (Fabian 05.11.)
      u.zeigeDatenschutz();
    });
    const form = el(
      "form",
      { klasse: "konto-form" },
      el("label", {}, "Dein Vorname", feld),
      el("p", { klasse: "konto-klein" }, "Gib nur deinen Vornamen oder einen Spitznamen ein, keine weiteren Angaben. Gespeichert werden dann deine Level, eigenen Anweisungen und deine Statistik."),
      vorschau,
      einwilligungsZeile(haken),
      knopf,
      meldung,
      datenschutz,
    );
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!feld.value.trim() || !haken.checked) return;
      if (pruefeVorname(feld.value) === null) {
        meldung.textContent = "Bitte nur Buchstaben verwenden (mindestens 2, höchstens 30).";
        return;
      }
      knopf.disabled = true;
      try {
        const r = await konto.anlegen(feld.value);
        if (!r.ok) {
          meldung.textContent = r.fehler;
          knopf.disabled = false;
          return;
        }
        const weiter = el("button", { type: "button", klasse: "konto-haupt" }, "Aufgeschrieben, weiter");
        weiter.addEventListener("click", () => nachAnmeldung(r.konto));
        zeige(
          "Dein Benutzername",
          el("p", {}, "Schreib dir deinen Benutzernamen auf. Damit meldest du dich an, auch auf anderen Geräten:"),
          el("p", { klasse: "konto-gross" }, r.konto.name),
          el("p", { klasse: "konto-klein" }, "Behalte ihn für dich: Wer ihn kennt, kann deine Level sehen und ändern."),
          weiter,
        );
      } catch (fehler) {
        meldung.textContent = fehlerText(fehler);
        knopf.disabled = false;
      }
    });
    zeige("Benutzer anlegen", form);
  }

  /** Nach Anmelden oder Anlegen: Daten vom Gerät übernehmen, Anweisungen tauschen, begrüßen. */
  function nachAnmeldung(k: konto.Konto, vorher?: number): void {
    if (!k.einwilligung) return frageEinwilligung(() => nachAnmeldung(k, vorher));
    const fertig = () => {
      dialog.close();
      u.tauscheAnweisungen();
      zeigeZeilen();
      u.begruesse(konto.begruessung(k, vorher));
      // Die zuletzt geöffnete Welt kommt wieder, solange hier noch nichts verändert wurde.
      if (k.zuletzt && u.istUnberuehrt()) u.oeffneZuletzt(k.zuletzt);
    };
    const lokal = konto.lokaleDaten();
    // nur fragen, wenn auf dem Gerät Silber oder Gold erspielt wurde; sonst bleibt alles auf dem Gerät und der Benutzer, wie er ist
    if (!lokal.baender) return fertig();
    const teile = [
      lokal.level ? `${lokal.level} ${lokal.level === 1 ? "eigenes Level" : "eigene Level"}` : "",
      lokal.anweisungen ? `${lokal.anweisungen} ${lokal.anweisungen === 1 ? "eigene Anweisung" : "eigene Anweisungen"}` : "",
      lokal.statistik ? "eine Statistik" : "",
    ].filter(Boolean);
    const ja = el("button", { type: "button", klasse: "konto-haupt" }, "Ja, übernehmen");
    const nein = el("button", { type: "button", klasse: "konto-zweit" }, "Nein, auf dem Gerät lassen");
    ja.addEventListener("click", async () => {
      ja.disabled = nein.disabled = true;
      try {
        const r = await konto.uebernimmLokaleDaten();
        if (r.level) u.melde(`${r.level} ${r.level === 1 ? "Level" : "Level"} in deinen Benutzer übernommen.`, "erfolg");
        for (const f of r.fehler) u.melde(f, "fehler");
      } catch (fehler) {
        u.melde(fehlerText(fehler), "fehler");
      }
      fertig();
    });
    nein.addEventListener("click", fertig);
    zeige(
      "Daten übernehmen?",
      el("p", {}, `Auf diesem Gerät gibt es ohne Anmeldung ${teile.join(", ").replace(/, ([^,]*)$/, " und $1")}. Sollen sie in deinen Benutzer übernommen werden? Danach sind sie nur noch dort gespeichert.`),
      el("div", { klasse: "konto-knoepfe" }, ja, nein),
    );
  }

  async function abmelden(): Promise<void> {
    await konto.abmelden();
    u.tauscheAnweisungen();
    zeigeZeilen();
    u.melde("Du bist abgemeldet. Niki speichert jetzt wieder nur auf diesem Gerät.");
  }

  // ---------- Löschen ----------
  function zeigeLoeschen(): void {
    const k = konto.angemeldet();
    if (!k) return;
    const feld = el("input", { type: "text", placeholder: "Vorname", maxLength: 40, klasse: "konto-eingabe" });
    feld.dataset.ohnePruefung = ""; // nur zum Vergleich mit dem gespeicherten Vornamen
    const meldung = el("p", { klasse: "konto-meldung" });
    const knopf = el("button", { type: "submit", klasse: "konto-haupt gefahr" }, "Alles endgültig löschen");
    const form = el(
      "form",
      { klasse: "konto-form" },
      el("p", {}, `Damit werden dein Benutzer ${k.name}, deine Level, eigenen Anweisungen und deine Statistik sofort und endgültig vom Server gelöscht.`),
      // der vollständige Vorname hervorgehoben; Groß- und Kleinschreibung zählen nicht
      el("p", { klasse: "konto-bestaetigung" }, "Gib zur Bestätigung deinen Vornamen ein: ", el("strong", { klasse: "konto-vorname" }, k.vorname)),
      el("label", {}, "Vorname", feld),
      knopf,
      meldung,
    );
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (feld.value.trim().replace(/s+/g, " ").toLocaleLowerCase("de") !== k.vorname.trim().toLocaleLowerCase("de")) {
        meldung.textContent = "Der Vorname stimmt nicht. Es wurde nichts gelöscht.";
        return;
      }
      knopf.disabled = true;
      try {
        const r = await konto.loeschen(k.vorname);
        if (!r.ok) {
          meldung.textContent = r.fehler ?? "";
          knopf.disabled = false;
          return;
        }
        dialog.close();
        u.tauscheAnweisungen();
        zeigeZeilen();
        u.melde("Dein Benutzer und alle seine Daten sind gelöscht.", "erfolg");
      } catch (fehler) {
        meldung.textContent = fehlerText(fehler);
        knopf.disabled = false;
      }
    });
    zeige("Benutzer löschen", form);
  }

  // ---------- Statistik ----------
  function zeigeStatistik(): void {
    const s = konto.statistik();
    const k = konto.angemeldet();
    const stunden = s.sekunden / 3600;
    const zeit = stunden >= 1 ? `${stunden.toFixed(1).replace(".", ",")} Stunden` : `${Math.floor(s.sekunden / 60)} Minuten`;
    const km = s.meter >= 1000 ? `${(s.meter / 1000).toFixed(2).replace(".", ",")} km` : `${s.meter} m`;
    const reihe = (name: string, wert: string) => el("div", { klasse: "statistik-reihe" }, el("span", {}, name), el("strong", {}, wert));
    const fakt = konto.spassFakt(s);
    zeige(
      "Meine Statistik",
      el("p", { klasse: "konto-klein" }, k ? `Gespeichert für ${k.name}.` : "Ohne Anmeldung, nur auf diesem Gerät gespeichert."),
      reihe("Geschaffte Level", String(s.level.length)),
      reihe("Aktive Zeit", zeit),
      reihe("Gesetzte Blöcke", String(s.bloecke)),
      reihe("Eingesammelte Zahnräder", String(s.zahnraeder)),
      reihe("Gefahrene Strecke (1 Feld = 1 m)", km),
      baenderReihe(),
      ...(fakt ? [el("p", { klasse: "konto-fakt" }, fakt)] : []),
      ...urkundeTeil(),
      zuruecksetzenKnopf(),
    );
  }

  /** Urkunde zum Ausdrucken (ab dem Rang aus der Werkstatt, Standard Schrauber); ohne Anmeldung mit selbst eingetipptem Vornamen */
  function urkundeTeil(): HTMLElement[] {
    const { frei, hinweis } = urkundeFrei();
    if (freigabe().urkunde === "aus") return [];
    const knopf = el("button", { type: "button", klasse: "konto-haupt urkunde-knopf" }, "Urkunde drucken");
    if (!frei) {
      knopf.disabled = true;
      return [el("div", { klasse: "urkunde-teil" }, knopf, el("p", { klasse: "konto-klein" }, hinweis))];
    }
    const k = konto.angemeldet();
    const feld = el("input", { type: "text", maxLength: 30, autocomplete: "off", placeholder: "Vorname" });
    const meldung = el("p", { klasse: "konto-klein" });
    knopf.addEventListener("click", async () => {
      let vorname = k ? k.vorname : pruefeVorname(feld.value);
      if (!vorname) {
        meldung.textContent = "Bitte gib deinen Vornamen ein (nur Buchstaben).";
        feld.focus();
        return;
      }
      // ohne Anmeldung: dieselbe Eingabeprüfung wie beim Anlegen (auf dem Server)
      if (!k && konto.verfuegbar()) {
        knopf.disabled = true;
        const p = await konto.vornamePruefen(vorname);
        knopf.disabled = false;
        if (!p || !p.ok) {
          meldung.textContent = p ? p.fehler : "Der Server ist nicht erreichbar. Bitte versuche es gleich noch einmal.";
          feld.focus();
          return;
        }
        vorname = p.vorname;
      }
      zeigeMenue(false);
      dialog.close(); // das Statistik-Fenster läge sonst über der Urkunde
      void zeigeUrkunde(vorname, __BUILDNUMMER__);
    });
    return [el("div", { klasse: "urkunde-teil" }, ...(k ? [] : [el("label", {}, "Vorname für die Urkunde", feld)]), knopf, meldung)];
  }

  /** „Gold 4 · Silber 7“ mit kleinen Bändern */
  function baenderText(): HTMLSpanElement {
    const { gold, silber } = konto.baender();
    const dunkel = document.documentElement.dataset.thema === "dunkel";
    const t = el("span", { klasse: "baender-text" });
    t.innerHTML = `${miniBand("gold", dunkel)} Gold ${gold} · ${miniBand("silber", dunkel)} Silber ${silber}`;
    return t;
  }
  /** Gold, Silber, Rang und Fortschritt zum nächsten Rang (im Benutzer-Menü unter „Meine Statistik“) */
  function rangZeilen(): HTMLElement[] {
    const { gold, silber } = konto.baender();
    const r = rang(gold, silber);
    // M3: Gold und Silber in einer Zeile
    const baender = el("div", { klasse: "zeile rang-zeile baender-zeile" });
    baender.innerHTML = `<span>Gold <b>${gold}</b> · Silber <b>${silber}</b></span>`;
    if (freigabe().stufen === "aus") return [baender];
    const rz = el("div", { klasse: "zeile rang-zeile rang-name" }, el("b", {}, r.stufe ? `Rang: ${r.name}` : r.name));
    if (r.weiter) {
      const [jetzt, ziel, hinweis] = r.weiter;
      const leiste = el("div", { klasse: "rang-leiste" });
      const fuell = el("div", { klasse: "rang-fuellung" });
      fuell.style.width = `${Math.min(100, (jetzt / ziel) * 100)}%`;
      fuell.style.background = r.art === null ? "#a3adbb" : "#d39a12";
      const voll = Math.min(10, Math.round((jetzt / ziel) * 10));
      leiste.dataset.dos = `[${"#".repeat(voll)}${".".repeat(10 - voll)}]  ${jetzt}/${ziel}`; // Retro-DOS: Textbalken
      leiste.append(fuell);
      rz.append(leiste, el("small", {}, hinweis));
    }
    return [baender, rz];
  }
  function baenderReihe(): HTMLDivElement {
    return el("div", { klasse: "statistik-reihe" }, el("span", {}, "Silber und Gold"), el("strong", {}, baenderText()));
  }
  /** Wie „Zum Anfang“: erster Klick fragt nach (rot, pulsierend), erst der zweite setzt zurück. */
  function zuruecksetzenKnopf(): HTMLButtonElement {
    const k = el("button", { type: "button", klasse: "konto-zweit statistik-zurueck" }, "Statistik zurücksetzen");
    let timer: number | undefined;
    k.addEventListener("click", async () => {
      if (!k.classList.contains("nachfragen")) {
        k.classList.add("nachfragen");
        k.textContent = "Wirklich alles auf 0? Noch einmal drücken";
        timer = window.setTimeout(() => {
          k.classList.remove("nachfragen");
          k.textContent = "Statistik zurücksetzen";
        }, 4000);
        return;
      }
      window.clearTimeout(timer);
      k.disabled = true;
      try {
        await konto.statistikZuruecksetzen();
        u.melde("Deine Statistik steht wieder auf 0.", "info");
        document.dispatchEvent(new Event("niki-lesezeichen"));
        zeigeStatistik();
      } catch (fehler) {
        k.disabled = false;
        u.melde(fehlerText(fehler), "fehler");
      }
    });
    return k;
  }

  // ---------- Meine Level und Meine Anweisungen ----------
  const ART = {
    level: { titel: "Meine Level", leer: "Noch keine eigenen Level. Speichere eines über das Menü „Sichern“." },
    anweisungen: { titel: "Meine Anweisungen", leer: "Noch keine gespeicherten Anweisungen. Speichere sie über das Menü „Sichern“." },
  } as const;
  async function zeigeMeine(art: konto.Sammlung): Promise<void> {
    const k = konto.angemeldet();
    const liste = el("ul", { klasse: "meine-level" });
    const ort = el("p", { klasse: "konto-klein" }, k ? `Gespeichert für ${k.name}, auf jedem Gerät verfügbar.` : "Ohne Anmeldung nur auf diesem Gerät gespeichert.");
    zeige(ART[art].titel, ort, liste);
    let eintraege: konto.LevelEintrag[];
    try {
      eintraege = await konto.sammlungListe(art);
    } catch (fehler) {
      liste.replaceChildren(el("li", { klasse: "konto-meldung" }, fehlerText(fehler)));
      return;
    }
    if (!eintraege.length) {
      liste.replaceChildren(el("li", { klasse: "konto-klein" }, ART[art].leer));
      return;
    }
    liste.replaceChildren(
      ...eintraege.map((l) => {
        const oeffnen = el("button", { type: "button", klasse: "meine-level-name" }, l.name, el("small", {}, new Date(l.geaendert * 1000).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })));
        oeffnen.addEventListener("click", async () => {
          try {
            const text = await konto.sammlungLaden(art, l.name);
            if (art === "anweisungen") {
              dialog.close();
              u.ladeAnweisungen(text, l.name);
              return;
            }
            if (erkenneDatei(text).art !== "welt") throw new konto.ServerFehler("Dieses Level ist beschädigt.");
            dialog.close();
            u.oeffneWelt(text, `${l.name}.xml`);
          } catch (fehler) {
            u.melde(fehlerText(fehler), "fehler");
          }
        });
        const weg = el("button", { type: "button", klasse: "meine-level-weg", title: `„${l.name}“ löschen` });
        weg.innerHTML = symbol("muell", 19);
        weg.setAttribute("aria-label", `„${l.name}“ löschen`);
        weg.addEventListener("click", async () => {
          if (!weg.classList.contains("nachfragen")) {
            weg.classList.add("nachfragen");
            weg.textContent = "Löschen?";
            window.setTimeout(() => {
              weg.classList.remove("nachfragen");
              weg.innerHTML = symbol("muell", 19);
            }, 3000);
            return;
          }
          try {
            await konto.sammlungLoeschen(art, l.name);
            u.melde(`„${l.name}“ gelöscht.`);
            void zeigeMeine(art);
          } catch (fehler) {
            u.melde(fehlerText(fehler), "fehler");
          }
        });
        return el("li", {}, oeffnen, weg);
      }),
    );
  }
  $("oeffnen-meine").addEventListener("click", () => void zeigeMeine("level"));
  $("oeffnen-meine-anweisungen").addEventListener("click", () => void zeigeMeine("anweisungen"));
  document.addEventListener("niki-meine-anweisungen", () => void zeigeMeine("anweisungen"));

  // ---------- Sichern ----------
  function zeigeSichern(art: konto.Sammlung = "level"): void {
    const { name } = u.aktuellerStand();
    const k = konto.angemeldet();
    const anw = art === "anweisungen";
    const ziel = anw ? "In Meine Anweisungen speichern" : "In Meine Level speichern";
    const feld = el("input", { type: "text", value: anw ? "Meine Anweisungen" : name.replace(/\.xml$/i, ""), maxLength: 80, klasse: "konto-eingabe" });
    const meldung = el("p", { klasse: "konto-meldung" });
    const knopf = el("button", { type: "submit", klasse: "konto-haupt" }, ziel);
    let ueberschreiben = false;
    feld.addEventListener("input", () => {
      ueberschreiben = false;
      knopf.textContent = ziel;
    });
    const form = el(
      "form",
      { klasse: "konto-form" },
      el("label", {}, anw ? `Name für deine ${u.anzahlAnweisungen() === 1 ? "eigene Anweisung" : `${u.anzahlAnweisungen()} eigenen Anweisungen`}` : "Name des Levels", feld),
      el("p", { klasse: "konto-klein" }, k ? `Wird für ${k.name} auf dem Server gespeichert.` : "Ohne Anmeldung nur auf diesem Gerät."),
      knopf,
      meldung,
    );
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      knopf.disabled = true;
      const levelName = (await pruefeText(feld.value)).trim();
      feld.value = levelName;
      if (!levelName) {
        knopf.disabled = false;
        return;
      }
      try {
        const r = await konto.sammlungSpeichern(art, levelName, anw ? u.anweisungenXml() : u.aktuellerStand().text, ueberschreiben);
        knopf.disabled = false;
        if (r.vorhanden) {
          ueberschreiben = true;
          knopf.textContent = "Überschreiben";
          meldung.textContent = `„${levelName}“ gibt es schon. Noch einmal drücken zum Überschreiben.`;
          return;
        }
        if (!r.ok) {
          meldung.textContent = r.fehler ?? "";
          return;
        }
        dialog.close();
        if (!anw && konto.angemeldet()) u.gespeichertAls(r.name ?? levelName);
        u.melde(`„${r.name ?? levelName}“ in ${anw ? "Meine Anweisungen" : "Meine Level"} gespeichert.`, "erfolg");
      } catch (fehler) {
        knopf.disabled = false;
        meldung.textContent = `${fehlerText(fehler)} Lade ${anw ? "die Anweisungen" : "das Level"} zur Sicherheit als Datei herunter.`;
      }
    });
    zeige(anw ? (k ? "Eigene Anweisungen online speichern" : "Eigene Anweisungen speichern") : k ? "Level online speichern" : "Level speichern", form);
  }

  // „Sichern“ ist ein Aufklappmenü wie „Öffnen“
  const sichernKnopf = $<HTMLButtonElement>("sichern");
  const sichernMenue = $("sichern-menue");
  const zeigeSichernMenue = (offen: boolean) => {
    if (offen) {
      const n = u.anzahlAnweisungen();
      const anw = $<HTMLButtonElement>("sichern-anweisungen");
      anw.disabled = !n;
      anw.title = n ? "" : "Es gibt noch keine eigene Anweisung.";
      const anwOnline = $<HTMLButtonElement>("sichern-anweisungen-online");
      anwOnline.disabled = !n;
      anwOnline.title = n ? "" : "Es gibt noch keine eigene Anweisung.";
    }
    sichernMenue.hidden = !offen;
    sichernKnopf.setAttribute("aria-expanded", String(offen));
  };
  sichernKnopf.addEventListener("click", (e) => {
    e.stopPropagation();
    const auf = sichernMenue.hidden;
    if (auf) document.dispatchEvent(new CustomEvent("menue-auf", { detail: "sichern" }));
    zeigeSichernMenue(auf);
  });
  document.addEventListener("menue-auf", (e) => (e as CustomEvent).detail !== "sichern" && zeigeSichernMenue(false));
  // O1: der Hinweis unter „Online“ nur ohne Anmeldung (in beiden Menüs)
  document.addEventListener("menue-auf", () => {
    for (const h of document.querySelectorAll<HTMLElement>(".menue-hinweis")) h.hidden = !!konto.angemeldet();
  });
  document.addEventListener("click", () => zeigeSichernMenue(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && zeigeSichernMenue(false));
  $("sichern-datei").addEventListener("click", () => u.herunterladen());
  $("sichern-anweisungen").addEventListener("click", () => u.sichereAnweisungen());
  $("sichern-anweisungen-online").addEventListener("click", () => zeigeSichern("anweisungen"));
  $("sichern-online").addEventListener("click", () => zeigeSichern("level"));

  /** Häkchen mit Text und Link zum Datenschutz (beim Anlegen und beim Nachholen) */
  function einwilligungsZeile(haken: HTMLInputElement): HTMLElement {
    const link = el("button", { type: "button", klasse: "konto-link" }, "Datenschutz");
    link.addEventListener("click", () => {
      // Datenschutz liegt über dem Fenster; nach dem Schließen ist „Benutzer anlegen“ wieder da (Fabian 05.11.)
      u.zeigeDatenschutz();
    });
    return el(
      "div",
      { klasse: "konto-einwilligung" },
      el("label", {}, haken, " Ich bin einverstanden, dass mein Vorname, meine Level, eigenen Anweisungen und meine Statistik auf dem Server von Niki Neo gespeichert werden. "),
      link,
      el("p", { klasse: "konto-klein" }, "Bist du jünger als 16, frag vorher deine Eltern oder deine Lehrkraft."),
    );
  }
  /** Benutzer von vor dem 05.11.2026: Einwilligung einmal bestätigen, sonst abmelden */
  function frageEinwilligung(weiter: () => void): void {
    const haken = el("input", { type: "checkbox" });
    const ja = el("button", { type: "button", klasse: "konto-haupt", disabled: true }, "Weiter");
    const nein = el("button", { type: "button", klasse: "konto-zweit" }, "Nicht einverstanden, abmelden");
    haken.addEventListener("change", () => (ja.disabled = !haken.checked));
    ja.addEventListener("click", async () => {
      ja.disabled = nein.disabled = true;
      try {
        await konto.einwilligen();
        weiter();
      } catch (fehler) {
        u.melde(fehlerText(fehler), "fehler");
        ja.disabled = nein.disabled = false;
      }
    });
    nein.addEventListener("click", () => {
      dialog.close();
      void abmelden();
    });
    zeige(
      "Einverstanden?",
      el("p", {}, "Bitte bestätige einmal, dass deine Daten auf dem Server gespeichert werden dürfen. Möchtest du das nicht, kannst du dich abmelden oder deinen Benutzer löschen."),
      einwilligungsZeile(haken),
      ja,
      nein,
    );
  }
  /** DSGVO-Auskunft als txt herunterladen */
  async function ladeAuskunft(): Promise<void> {
    try {
      const { datei, text } = await konto.auskunft();
      const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), download: datei });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      u.melde(`Deine Daten sind als „${datei}“ heruntergeladen.`, "erfolg");
    } catch (fehler) {
      u.melde(fehlerText(fehler), "fehler");
    }
  }

  // Beim Start: Server prüfen, ggf. noch angemeldet (Sitzung)
  zeigeZeilen();
  void konto.pruefeServer().then((k) => {
    zeigeZeilen();
    if (k) {
      if (!k.einwilligung) frageEinwilligung(() => dialog.close());
      u.tauscheAnweisungen();
      u.melde(`Angemeldet als ${k.name}.`, "info");
      if (k.zuletzt && u.istUnberuehrt()) u.oeffneZuletzt(k.zuletzt);
    }
  });
}
