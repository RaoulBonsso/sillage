import { describe, expect, it } from "vitest";
import { VUE, projeter, rayonPoint, regrouperParVille } from "./carte";

describe("projeter", () => {
  it("place le nord-ouest de la France en haut à gauche et le sud-est en bas à droite", () => {
    const brest = projeter(48.39, -4.49)!;
    const nice = projeter(43.7, 7.26)!;
    expect(nice.x).toBeGreaterThan(brest.x);
    expect(nice.y).toBeGreaterThan(brest.y);
  });

  it("garde les villes dans la vue", () => {
    for (const [lat, lon] of [[48.85, 2.35], [51.05, 2.37], [42.95, -1.6], [41.4, 9.15], [47.2, -1.55]]) {
      const p = projeter(lat, lon)!;
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(VUE.largeur);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(VUE.hauteur);
    }
  });

  it("refuse ce qui est hors de la France métropolitaine ou invalide", () => {
    expect(projeter(-21.1, 55.5)).toBeNull(); // La Réunion
    expect(projeter(4.9, -52.3)).toBeNull(); // Cayenne
    expect(projeter(Number.NaN, 2)).toBeNull();
    expect(projeter(48, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("regrouperParVille", () => {
  const cibles = [
    { id: "a", nom: "Alpha", ville: "Nantes", lat: 47.2184, lon: -1.5536 },
    { id: "b", nom: "Bravo", ville: "nantes ", lat: 47.2284, lon: -1.5436 },
    { id: "c", nom: "Charlie", ville: "Paris", lat: 48.8566, lon: 2.3522 },
    { id: "d", nom: "Delta", ville: "Lyon" },
    { id: "e", nom: "Echo", ville: "Saint-Denis", lat: -20.88, lon: 55.45 },
  ];

  it("regroupe par ville sans tenir compte de la casse ni des espaces, avec le point moyen", () => {
    const { villes } = regrouperParVille(cibles);
    const n = villes.find((v) => v.ville === "Nantes")!;
    expect(n.effectif).toBe(2);
    expect(n.noms).toEqual(["Alpha", "Bravo"]);
    expect(n.lat).toBeCloseTo(47.2234, 4);
    expect(n.lon).toBeCloseTo(-1.5486, 4);
    expect(n.x).toBeGreaterThan(0);
    expect(n.y).toBeGreaterThan(0);
  });

  it("trie par effectif décroissant puis par nom de ville", () => {
    expect(regrouperParVille(cibles).villes.map((v) => v.ville)).toEqual(["Nantes", "Paris"]);
  });

  it("compte à part les cibles sans coordonnées et celles hors carte", () => {
    const r = regrouperParVille(cibles);
    expect(r.sansCoordonnees).toBe(1);
    expect(r.horsCarte).toBe(1);
  });

  it("range sous « Inconnue » une cible localisée sans nom de ville", () => {
    const r = regrouperParVille([{ id: "z", nom: "Zulu", ville: " ", lat: 45.76, lon: 4.83 }]);
    expect(r.villes[0].ville).toBe("Inconnue");
  });

  it("renvoie un résultat vide pour une liste vide", () => {
    expect(regrouperParVille([])).toEqual({ villes: [], sansCoordonnees: 0, horsCarte: 0 });
  });
});

describe("rayonPoint", () => {
  it("grandit avec le nombre de cibles, sans croître linéairement", () => {
    expect(rayonPoint(1)).toBeLessThan(rayonPoint(4));
    expect(rayonPoint(4)).toBeLessThan(rayonPoint(16));
    expect(rayonPoint(16) / rayonPoint(1)).toBeLessThan(16);
  });

  it("borne le rayon pour qu'un point reste lisible", () => {
    expect(rayonPoint(0)).toBe(rayonPoint(1));
    expect(rayonPoint(100000)).toBeLessThanOrEqual(24);
  });
});
