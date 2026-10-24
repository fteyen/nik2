import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anweisungsName, ersetzeWoerter, namensanfang, pruefeVorname, sichererAnfang, type Namensliste } from "../src/namen";

// Nur die öffentliche Beispiel-Liste mit harmlosen Wörtern
const liste = JSON.parse(readFileSync("public/api/namensliste-beispiel.json", "utf8")) as Namensliste;

describe("Vorname", () => {
  it("nur Buchstaben, erster Buchstabe groß", () => {
    expect(pruefeVorname("ANNA")).toBe("Anna");
    expect(pruefeVorname("  anna-lena  ")).toBe("Anna-Lena");
    expect(pruefeVorname("zoé")).toBe("Zoé");
    expect(pruefeVorname("Max1")).toBeNull();
    expect(pruefeVorname("<b>")).toBeNull();
    expect(pruefeVorname("A")).toBeNull();
    expect(pruefeVorname("anna maria Keiner")).toBe("Anna"); // nur der erste Name
    expect(pruefeVorname("Li​sa")).toBe("Lisa");
  });
  it("Akzente im Benutzernamen umgeschrieben", () => {
    expect(namensanfang("Zoé")).toBe("zoe");
    expect(namensanfang("Çelik")).toBe("cel");
    expect(namensanfang("Jürgen")).toBe("jue");
    expect(namensanfang("Al")).toBe("alx");
  });
});

describe("Namen ersetzen (Beispiel-Liste)", () => {
  it("ersetzt Treffer und Abwandlungen", () => {
    expect(ersetzeWoerter("Testwort", liste)).toBe("Sonne");
    expect(ersetzeWoerter("T3stw0rt", liste)).toBe("Sonne");
    expect(ersetzeWoerter("B e i s p i e l w o r t", liste)).not.toBe("B e i s p i e l w o r t");
    expect(ersetzeWoerter("Sperrtester", liste)).not.toBe("Sperrtester");
    expect(ersetzeWoerter("Schnick", liste)).not.toBe("Schnick");
  });
  it("lässt harmlose und erlaubte Namen stehen", () => {
    expect(ersetzeWoerter("Anna", liste)).toBe("Anna");
    expect(ersetzeWoerter("Quarkus", liste)).toBe("Quarkus");
    expect(ersetzeWoerter("Schnickel", liste)).toBe("Schnickel"); // =schnick nur als ganzes Wort
  });
  it("gleiches Wort immer gleicher Ersatz", () => {
    expect(ersetzeWoerter("blubb", liste)).toBe(ersetzeWoerter("Blubb", liste));
  });
  it("unpassende Anfänge des Benutzernamens", () => {
    expect(sichererAnfang("Tstella", liste)).toBe("tim");
    expect(sichererAnfang("Anna", liste)).toBe("ann");
  });
});

describe("Name einer eigenen Anweisung", () => {
  it("nur Buchstaben, höchstens 15", () => {
    expect(anweisungsName("drehe um")).toBe("dreheum");
    expect(anweisungsName("sammle_alles_ein!")).toBe("sammleallesein");
    expect(anweisungsName("sammle_alle_Zahnraeder")).toBe("sammlealleZahnr");
    expect(anweisungsName("Gänge2")).toBe("Gänge");
  });
});
