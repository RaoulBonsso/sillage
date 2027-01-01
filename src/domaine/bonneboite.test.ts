import { describe, expect, it } from "vitest";
import { API_BONNE_BOITE, lireCandidats, sirenDuSiret, urlBonneBoite } from "./bonneboite";

describe("sirenDuSiret", () => {
  it("garde les 9 premiers chiffres d'un SIRET", () => {
    expect(sirenDuSiret("12345678900012")).toBe("123456789");
    expect(sirenDuSiret("123 456 789 00012")).toBe("123456789");
  });

  it("refuse ce qui n'est pas un SIRET", () => {
    expect(sirenDuSiret("123")).toBeNull();
    expect(sirenDuSiret(undefined)).toBeNull();
  });
});

describe("urlBonneBoite", () => {
  const base = { romes: ["M1805"], lat: 47.21, lon: -1.55 };

  it("compose la requête avec codes ROME, point, rayon et page", () => {
    const u = new URL(urlBonneBoite({ ...base, rayonKm: 30, page: 2 }));
    expect(u.origin + u.pathname).toBe(API_BONNE_BOITE);
    expect(u.searchParams.get("rome_codes")).toBe("M1805");
    expect(u.searchParams.get("latitude")).toBe("47.21");
    expect(u.searchParams.get("longitude")).toBe("-1.55");
    expect(u.searchParams.get("distance")).toBe("30");
    expect(u.searchParams.get("page")).toBe("2");
  });

  it("applique un rayon et une page par défaut, joint plusieurs codes ROME", () => {
    const u = new URL(urlBonneBoite({ ...base, romes: ["M1805", "M1810"] }));
    expect(u.searchParams.get("rome_codes")).toBe("M1805,M1810");
    expect(u.searchParams.get("distance")).toBe("20");
    expect(u.searchParams.get("page")).toBe("1");
  });

  it("refuse les critères invalides", () => {
    expect(() => urlBonneBoite({ ...base, romes: [] })).toThrow(/ROME/);
    expect(() => urlBonneBoite({ ...base, romes: ["abc"] })).toThrow(/ROME/);
    expect(() => urlBonneBoite({ ...base, lat: 120 })).toThrow(/coordonn/i);
    expect(() => urlBonneBoite({ ...base, lon: Number.NaN })).toThrow(/coordonn/i);
    expect(() => urlBonneBoite({ ...base, rayonKm: 0 })).toThrow(/rayon/i);
    expect(() => urlBonneBoite({ ...base, rayonKm: 500 })).toThrow(/rayon/i);
    expect(() => urlBonneBoite({ ...base, page: 0 })).toThrow(/page/i);
  });
});

describe("lireCandidats", () => {
  it("lit les entreprises, avec SIREN dérivé du SIRET", () => {
    const r = lireCandidats({
      items: [{ siret: "12345678900012", name: "ACME SARL", naf: "62.01Z", naf_label: "Programmation", city: "NANTES", latitude: 47.2, longitude: -1.5 }],
    });
    expect(r).toEqual([
      { siren: "123456789", siret: "12345678900012", nom: "ACME SARL", naf: "62.01Z", libelleNaf: "Programmation", ville: "Nantes", lat: 47.2, lon: -1.5 },
    ]);
  });

  it("écarte les entrées sans SIRET valide et les doublons de SIREN", () => {
    const r = lireCandidats({
      items: [
        { siret: "x", name: "Sans siret" },
        { siret: "12345678900012", name: "A" },
        { siret: "12345678900020", name: "A (autre établissement)" },
      ],
    });
    expect(r.map((c) => c.nom)).toEqual(["A"]);
  });

  it("accepte aussi la liste sous « companies » et l'activité sous « naf_text »", () => {
    const [c] = lireCandidats({ companies: [{ siret: "12345678900012", name: "ACME", naf_text: "Programmation" }] });
    expect(c).toMatchObject({ siren: "123456789", nom: "ACME", libelleNaf: "Programmation" });
  });

  it("tolère champs manquants, coordonnées illisibles et réponses vides ou inattendues", () => {
    const [c] = lireCandidats({ items: [{ siret: "12345678900012", latitude: "n/a" }] });
    expect(c).toMatchObject({ nom: "", naf: "", libelleNaf: "", ville: "", lat: null, lon: null });
    expect(lireCandidats({})).toEqual([]);
    expect(lireCandidats(null)).toEqual([]);
    expect(lireCandidats({ items: "oups" })).toEqual([]);
  });
});
