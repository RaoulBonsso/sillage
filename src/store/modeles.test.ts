import { describe, expect, it } from "vitest";
import { MODELES_PAR_DEFAUT } from "@/domaine/modeles";
import { depotMemoire } from "./memoire";
import { enregistrerModeles, modelesDeLEspace, modelesEnregistres, relancePreparee } from "./modeles";
import { revoquerCles, versionCles } from "./reglages";

const perso = [{ objet: "A", corps: "a" }, { objet: "B", corps: "b" }];

describe("modèles de relance d'un espace", () => {
  it("sont ceux par défaut tant que rien n'est enregistré", async () => {
    const d = depotMemoire();
    expect(await modelesEnregistres(d)).toBeNull();
    expect(await modelesDeLEspace(d)).toEqual(MODELES_PAR_DEFAUT);
  });

  it("sont relus après enregistrement, sans toucher à la version des clés", async () => {
    const d = depotMemoire();
    await revoquerCles(d);
    expect(await enregistrerModeles(d, perso)).toEqual({ ok: true, modeles: perso });
    expect(await modelesDeLEspace(d)).toEqual(perso);
    expect(await versionCles(d)).toBe(1);
  });

  it("n'écrivent rien quand un modèle est invalide", async () => {
    const d = depotMemoire();
    expect((await enregistrerModeles(d, [perso[0], { objet: "", corps: "b" }])).ok).toBe(false);
    expect(await modelesEnregistres(d)).toBeNull();
  });
});

describe("relance préremplie pour une candidature", () => {
  const cible = { relancesEnvoyees: 0, contact: "Mme Durand", objetCandidature: "Alternance développeur", signature: "Joyboy" };

  it("utilise le modèle par défaut de l'étape, variables remplies", async () => {
    const r = await relancePreparee(depotMemoire(), cible);
    expect(r.objet).toBe("Re: Alternance développeur");
    expect(r.corps).toContain("Bonjour Mme Durand,");
    expect(r.corps).toContain("« Alternance développeur »");
    expect(r.corps.endsWith("Joyboy")).toBe(true);
    expect(r.corps).not.toContain("{{");
  });

  it("passe au modèle suivant après une relance envoyée", async () => {
    const r = await relancePreparee(depotMemoire(), { ...cible, relancesEnvoyees: 1 });
    expect(r.corps).toContain("Un dernier mot");
  });

  it("préfère les modèles enregistrés de l'espace", async () => {
    const d = depotMemoire();
    await enregistrerModeles(d, [{ objet: "Suite : {{objet}}", corps: "Salut {{contact}}, {{signature}}" }, perso[1]]);
    expect(await relancePreparee(d, cible)).toEqual({ objet: "Suite : Alternance développeur", corps: "Salut Mme Durand, Joyboy" });
  });

  it("sans contact, ne laisse ni variable ni espace avant la virgule", async () => {
    const r = await relancePreparee(depotMemoire(), { ...cible, contact: "" });
    expect(r.corps.startsWith("Bonjour,")).toBe(true);
  });
});
