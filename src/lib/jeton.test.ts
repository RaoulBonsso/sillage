import { describe, expect, it } from "vitest";
import { autorise, cleActive, emettre, espaceDe, verifier } from "./jeton";

const S = "secret-de-test";
const charge = { u: "session" as const, email: "a@b.fr", esp: espaceDe("a@b.fr"), exp: 2_000_000_000 };

describe("jetons", () => {
  it("vérifie un jeton bien signé", () => {
    expect(verifier(emettre(charge, S), "session", S)?.email).toBe("a@b.fr");
  });
  it("refuse une signature altérée ou un autre secret", () => {
    const j = emettre(charge, S);
    expect(verifier(j.slice(0, -2) + "xx", "session", S)).toBeNull();
    expect(verifier(j, "session", "autre")).toBeNull();
  });
  it("refuse un usage différent (un lien n'est pas une session)", () => {
    expect(verifier(emettre({ ...charge, u: "lien" }, S), "session", S)).toBeNull();
  });
  it("refuse un jeton expiré, accepte exp=0", () => {
    expect(verifier(emettre({ ...charge, exp: 10 }, S), "session", S)).toBeNull();
    expect(verifier(emettre({ ...charge, exp: 0 }, S), "session", S)).not.toBeNull();
  });
  it("refuse une charge forgée", () => {
    const faux = Buffer.from(JSON.stringify({ ...charge, email: "pirate@x.fr" })).toString("base64url");
    const [, sig] = emettre(charge, S).split(".");
    expect(verifier(`${faux}.${sig}`, "session", S)).toBeNull();
  });
});

describe("usage oauth (état anti-CSRF)", () => {
  it("n'est accepté que comme oauth", () => {
    const j = emettre({ ...charge, u: "oauth" }, S);
    expect(verifier(j, "oauth", S)?.esp).toBe(charge.esp);
    expect(verifier(j, "session", S)).toBeNull();
    expect(verifier(emettre(charge, S), "oauth", S)).toBeNull();
  });
});

describe("cleActive", () => {
  const cle = { u: "mcp" as const, email: "a@b.fr", esp: "e", exp: 0 };
  it("accepte une clé dont la version est celle de l'espace", () => {
    expect(cleActive({ ...cle, v: 2 }, 2)).toBe(true);
  });
  it("refuse une clé périmée ou venue d'une version future", () => {
    expect(cleActive({ ...cle, v: 1 }, 2)).toBe(false);
    expect(cleActive({ ...cle, v: 3 }, 2)).toBe(false);
  });
  it("traite une clé sans version comme la version 0 (clés déjà émises)", () => {
    expect(cleActive(cle, 0)).toBe(true);
    expect(cleActive(cle, 1)).toBe(false);
  });
});

describe("espaceDe / autorise", () => {
  it("dérive le même espace quelle que soit la casse", () => {
    expect(espaceDe(" A@B.fr ")).toBe(espaceDe("a@b.fr"));
  });
  it("applique la liste blanche", () => {
    expect(autorise("A@b.fr", "x@y.fr, a@b.fr")).toBe(true);
    expect(autorise("c@d.fr", "a@b.fr")).toBe(false);
    expect(autorise("c@d.fr", "*")).toBe(true);
    expect(autorise("c@d.fr", undefined)).toBe(false);
  });
});
