// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Nachgebauter Server (verhält sich wie public/api/niki.php, nur im Speicher). */
function fakeServer() {
  const benutzer = new Map<string, { vorname: string; statistik: Record<string, unknown>; anweisungen: Record<string, string>; level: Map<string, string>; sammlung: Map<string, string> }>();
  let angemeldet: string | null = null;
  let fehler = 0;
  benutzer.set("fab123456", { vorname: "Fabian", statistik: { level: ["AB2/niki1.xml"], sekunden: 0, bloecke: 2, zahnraeder: 5, meter: 200 }, anweisungen: { Ecke: "<block/>" }, level: new Map(), sammlung: new Map() });
  const daten = (name: string) => ({ name, vorname: benutzer.get(name)!.vorname, statistik: benutzer.get(name)!.statistik, anweisungen: benutzer.get(name)!.anweisungen });
  const fetchFake = vi.fn(async (_url: string, init: RequestInit) => {
    const a = JSON.parse(String(init.body)) as Record<string, unknown>;
    let r: Record<string, unknown>;
    switch (a.aktion) {
      case "anmelden":
        if (benutzer.has(String(a.name))) {
          fehler = 0;
          angemeldet = String(a.name);
          r = { ok: true, vorher: 1_760_000_000, ...daten(angemeldet) };
        } else r = { ok: false, fehler: "Diesen Benutzernamen gibt es nicht.", gesperrt: ++fehler >= 3 ? 10 : 0 };
        break;
      case "level_liste":
        r = { ok: true, level: [...benutzer.get(angemeldet!)!.level.keys()].map((name) => ({ name, geaendert: 1 })) };
        break;
      case "level_speichern":
        benutzer.get(angemeldet!)!.level.set(String(a.name), String(a.inhalt));
        r = { ok: true };
        break;
      case "anweisungen_liste":
        r = { ok: true, level: [...benutzer.get(angemeldet!)!.sammlung.keys()].map((name) => ({ name, geaendert: 1 })) };
        break;
      case "anweisungen_speichern": {
        const m = benutzer.get(angemeldet!)!.sammlung;
        if (m.has(String(a.name)) && !a.ueberschreiben) r = { ok: false, vorhanden: true };
        else {
          m.set(String(a.name), String(a.inhalt));
          r = { ok: true };
        }
        break;
      }
      case "speichern": {
        const s = benutzer.get(angemeldet!)!.statistik as Record<string, number>;
        const z = a.statistik as Record<string, number>;
        for (const f of ["sekunden", "bloecke", "zahnraeder", "meter"]) s[f] += z[f];
        if (a.anweisungen) benutzer.get(angemeldet!)!.anweisungen = a.anweisungen as Record<string, string>;
        r = { ok: true };
        break;
      }
      default:
        r = { ok: true };
    }
    return new Response(JSON.stringify(r));
  });
  return { benutzer, fetchFake };
}

describe("Benutzer", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it("bildet den Anfang des Benutzernamens wie der Server", async () => {
    const k = await import("../src/konto");
    expect(k.namensanfang("Fabian")).toBe("fab");
    expect(k.namensanfang("Jörg")).toBe("joe");
    expect(k.namensanfang("Al")).toBe("alx");
    expect(k.namensanfang("Ömer-Ünal")).toBe("oem");
  });

  it("sperrt die Anmeldung auf dem Gerät nach drei Fehlversuchen", async () => {
    const { fetchFake } = fakeServer();
    vi.stubGlobal("fetch", fetchFake);
    const k = await import("../src/konto");
    for (let i = 0; i < 3; i++) expect((await k.anmelden("abc000000")).ok).toBe(false);
    expect(k.sperreRest()).toBeGreaterThan(0);
    const r = await k.anmelden("fab123456");
    expect(r).toMatchObject({ ok: false, gesperrt: expect.any(Number) });
    expect(fetchFake).toHaveBeenCalledTimes(3); // während der Sperre wird der Server gar nicht gefragt
  });

  it("übernimmt Level, Anweisungen und Statistik vom Gerät", async () => {
    const { benutzer, fetchFake } = fakeServer();
    vi.stubGlobal("fetch", fetchFake);
    const k = await import("../src/konto");
    k.zaehle("meter", 7);
    k.geschafft("AB2/niki5.xml");
    await k.levelSpeichern("Mein Gang", "<xml></xml>{}", false);
    k.setzeAnweisungen({ Hin: "<block/>", Ecke: "<lokal/>" });
    const r = await k.anmelden("fab123456");
    expect(r.ok).toBe(true);
    expect(k.lokaleDaten()).toEqual({ level: 1, anweisungen: 1, statistik: true, baender: 0 }); // bisherige Anweisungen zählen als eine Sammlung
    const u = await k.uebernimmLokaleDaten();
    expect(u.level).toBe(1);
    const b = benutzer.get("fab123456")!;
    expect([...b.level.keys()]).toEqual(["Mein Gang"]);
    expect(b.statistik.meter).toBe(207);
    // Die bisher automatisch mitgeführten Anweisungen (Benutzer und Gerät) liegen jetzt als Sammlungen in „Meine Anweisungen“
    expect([...b.sammlung.keys()].sort()).toEqual(["Bisherige Anweisungen", "Bisherige Anweisungen (2)"]);
    expect(b.sammlung.get("Bisherige Anweisungen (2)")).toContain("<lokal/>");
    expect(k.statistik().level).toContain("AB2/niki5.xml");
    expect(k.lokaleDaten()).toEqual({ level: 0, anweisungen: 0, statistik: false, baender: 0 });
  });

  it("begrüßt mit Datum und einem Fakt aus der eigenen Statistik", async () => {
    const k = await import("../src/konto");
    const konto = { name: "fab123456", vorname: "Fabian", zuletzt: null, statistik: { level: [], sekunden: 0, bloecke: 0, zahnraeder: 0, meter: 210 }, anweisungen: {}, einwilligung: 0 };
    expect(k.begruessung(konto)).toBe("Willkommen bei Niki, Fabian! Niki ist für dich schon 210 m gefahren, das sind 2,0 Fußballfelder (je 105 m).");
    expect(k.begruessung(konto, Date.UTC(2026, 9, 19, 12) / 1000)).toMatch(/^Hallo Fabian! Du warst zuletzt am Montag, 19\. Oktober 2026 hier\./);
  });
});

describe("Zuletzt geöffnete Welt", () => {
  it("wird angemeldet mit dem nächsten Speichern übertragen", async () => {
    localStorage.clear();
    vi.resetModules();
    const gesendet: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      const a = JSON.parse(String(init.body)) as Record<string, unknown>;
      gesendet.push(a);
      const antwort = a.aktion === "anmelden"
        ? { ok: true, name: "fab123456", vorname: "Fabian", statistik: {}, anweisungen: {}, zuletzt: { name: "niki5.xml", pfad: "AB2/niki5.xml", inhalt: "<xml></xml>{}" } }
        : { ok: true };
      return new Response(JSON.stringify(antwort));
    }));
    const k = await import("../src/konto");
    k.setzeZuletzt({ name: "x.xml", pfad: "", inhalt: "<xml></xml>{}" }); // ohne Anmeldung: nichts
    const r = await k.anmelden("fab123456");
    expect(r.ok && r.konto.zuletzt?.pfad).toBe("AB2/niki5.xml");
    k.setzeZuletzt({ name: "welt.xml", pfad: "", inhalt: "<xml></xml>{\"felder\":[]}" });
    await k.sende();
    expect(gesendet.at(-1)).toMatchObject({ aktion: "speichern", zuletzt: { name: "welt.xml" } });
  });
});
