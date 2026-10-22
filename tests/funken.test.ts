// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { Funkenschweif } from "../src/funken";

describe("Funkenschweif", () => {
  it("sprüht beim Fahren Funken hinter Niki und lässt sie nach 900 ms verlöschen", () => {
    let jetzt = 0;
    const warte: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockImplementation(() => jetzt);
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => (warte.push(f), warte.length));
    const tick = (ms: number) => {
      jetzt += ms;
      const f = warte.splice(0);
      for (const g of f) g(jetzt);
    };
    const ebene = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const f = new Funkenschweif(ebene, () => ({ x: 100, y: 100, winkel: 0 }));
    f.an = true;
    f.fahre(300);
    for (let i = 0; i < 15; i++) tick(20); // 300 ms Fahrt
    const anzahl = ebene.childElementCount;
    expect(anzahl).toBeGreaterThan(4); // etwa alle 45 ms ein Teilchen
    // alle hinter Niki (er schaut nach Osten, also links von x = 100)
    for (const el of ebene.children) {
      const x = Number(/translate\(([-\d.]+)/.exec(el.getAttribute("transform") ?? "")?.[1]);
      expect(x).toBeLessThan(100);
    }
    for (let i = 0; i < 60; i++) tick(20);
    expect(ebene.childElementCount).toBe(0);
    vi.unstubAllGlobals();
  });
  it("aus: keine Funken", () => {
    const ebene = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const f = new Funkenschweif(ebene, () => ({ x: 0, y: 0, winkel: 0 }));
    f.fahre(300);
    expect(ebene.childElementCount).toBe(0);
  });
});
