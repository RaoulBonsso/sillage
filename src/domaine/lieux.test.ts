import { describe, expect, it } from "vitest";
import { METIERS, trouverVille, VILLES } from "./lieux";

describe("trouverVille", () => {
  it("ignore casse, accents et tirets", () => {
    expect(trouverVille("nantes")?.nom).toBe("Nantes");
    expect(trouverVille("SAINT ETIENNE")?.nom).toBe("Saint-Étienne");
    expect(trouverVille("  Orleans ")?.nom).toBe("Orléans");
  });

  it("rend null pour une ville absente de la liste", () => {
    expect(trouverVille("Atlantide")).toBeNull();
    expect(trouverVille("")).toBeNull();
  });
});

describe("listes de référence", () => {
  it("place chaque ville en France métropolitaine", () => {
    for (const v of VILLES) {
      expect(v.lat, v.nom).toBeGreaterThan(41);
      expect(v.lat, v.nom).toBeLessThan(51.5);
      expect(v.lon, v.nom).toBeGreaterThan(-5.5);
      expect(v.lon, v.nom).toBeLessThan(10);
    }
  });

  it("n'a que des codes ROME bien formés, sans doublon", () => {
    expect(METIERS.every((m) => /^[A-N]\d{4}$/.test(m.rome))).toBe(true);
    expect(new Set(METIERS.map((m) => m.rome)).size).toBe(METIERS.length);
  });
});
