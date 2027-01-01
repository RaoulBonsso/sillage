import { describe, expect, it } from "vitest";
import { traiter } from "./protocole";
import { depotMemoire } from "@/store/memoire";

const ctx = () => ({ depot: depotMemoire(), maintenant: () => "2026-10-13T09:00:00.000Z" });
const appel = (name: string, args: unknown, id = 1) => ({ jsonrpc: "2.0" as const, id, method: "tools/call", params: { name, arguments: args } });
const texte = (r: unknown) => JSON.parse((r as { result: { content: { text: string }[] } }).result.content[0].text);

const cible = { id: "acme", nom: "Acme BTP", ville: "Nantes", secteur: "BTP", score: 80, signal: { texte: "devis sur papier", source: "https://acme.fr" }, contacts: [{ nom: "Jo", role: "DG" }] };

describe("protocole MCP", () => {
  it("répond à initialize et ignore les notifications", async () => {
    const c = ctx();
    const r = (await traiter({ jsonrpc: "2.0", id: 0, method: "initialize" }, c)) as { result: { serverInfo: { name: string } } };
    expect(r.result.serverInfo.name).toBe("sillage");
    expect(await traiter({ jsonrpc: "2.0", method: "notifications/initialized" }, c)).toBeNull();
  });

  it("expose des schémas JSON pour chaque outil", async () => {
    const r = (await traiter({ jsonrpc: "2.0", id: 1, method: "tools/list" }, ctx())) as { result: { tools: { name: string; inputSchema: { type: string } }[] } };
    expect(r.result.tools.length).toBeGreaterThanOrEqual(9);
    expect(r.result.tools.every((t) => t.inputSchema.type === "object")).toBe(true);
  });

  it("déroule cible → candidature → envoi avec relance planifiée", async () => {
    const c = ctx();
    expect(texte(await traiter(appel("sillage_ajouter_cible", cible), c)).nouvelle).toBe(true);
    await traiter(appel("sillage_preparer_candidature", { entrepriseId: "acme", dossier: { email: { objet: "o", corps: "c" } } }), c);
    const r = texte(await traiter(appel("sillage_avancer_candidature", { id: "acme", etape: "envoyee" }), c));
    expect(r.prochaineRelance).toBe("2026-10-20");
    const t = texte(await traiter(appel("sillage_tableau", {}), c));
    expect(t.bilan.objectifs.find((o: { cle: string }) => o.cle === "candidatures").valeur).toBe(1);
  });

  it("signale une erreur métier sans casser le protocole", async () => {
    const r = (await traiter(appel("sillage_avancer_candidature", { id: "nope", etape: "envoyee" }), ctx())) as { result: { isError: boolean } };
    expect(r.result.isError).toBe(true);
  });

  it("rejette des arguments invalides", async () => {
    const r = (await traiter(appel("sillage_ajouter_cible", { nom: "sans id" }), ctx())) as { result: { isError: boolean } };
    expect(r.result.isError).toBe(true);
  });

  it("répond -32601 à une méthode inconnue", async () => {
    const r = (await traiter({ jsonrpc: "2.0", id: 9, method: "resources/list" }, ctx())) as { error: { code: number } };
    expect(r.error.code).toBe(-32601);
  });
});

describe("outils des sources officielles", () => {
  const fiche = { siren: "807728126", nom: "LONESTONE", naf: "62.01Z", effectif: "20 à 49 salariés", trancheEffectif: "12", categorie: "PME", creation: "2014-10-30", active: true, adresse: "", ville: "Nantes", codePostal: "44200", lat: null, lon: null, dirigeants: [], finances: null };
  const officiel = {
    rechercher: async () => ({ total: 1, fiches: [fiche] }),
    fiche: async (s: string) => (s === fiche.siren ? fiche : null),
    annonces: async () => [{ date: "2024-12-26", famille: "Modifications diverses", type: "", url: "https://www.bodacc.fr/x" }],
  };

  it("signale les entreprises déjà ciblées", async () => {
    const c = { ...ctx(), officiel };
    await traiter(appel("sillage_ajouter_cible", { ...cible, id: "807728126" }), c);
    const r = texte(await traiter(appel("sillage_rechercher_entreprises", { departement: "44", taille: "pe" }), c));
    expect(r.entreprises[0].dejaCiblee).toBe(true);
  });

  it("assemble fiche, annonces BODACC et sources", async () => {
    const r = texte(await traiter(appel("sillage_fiche_officielle", { siren: "807728126" }), { ...ctx(), officiel }));
    expect(r.bodacc).toHaveLength(1);
    expect(r.sources[0].url).toContain("annuaire-entreprises.data.gouv.fr");
  });

  it("refuse un SIREN mal formé et dit clairement quand les registres sont indisponibles", async () => {
    const mauvais = (await traiter(appel("sillage_fiche_officielle", { siren: "12" }), { ...ctx(), officiel })) as { result: { isError: boolean } };
    expect(mauvais.result.isError).toBe(true);
    const sans = (await traiter(appel("sillage_fiche_officielle", { siren: "807728126" }), ctx())) as { result: { isError: boolean; content: { text: string }[] } };
    expect(sans.result.content[0].text).toMatch(/indisponibles/);
  });
});

describe("outil des entreprises qui recrutent", () => {
  const candidat = { siren: "807728126", siret: "80772812600012", nom: "LONESTONE", naf: "62.01Z", libelleNaf: "Programmation", ville: "Nantes", lat: 47.2, lon: -1.5 };

  it("cherche autour de la ville et signale les entreprises déjà ciblées", async () => {
    const appels: unknown[] = [];
    const c = { ...ctx(), recruteurs: async (x: unknown) => (appels.push(x), [candidat]) };
    await traiter(appel("sillage_ajouter_cible", { ...cible, id: "807728126" }), c);
    const r = texte(await traiter(appel("sillage_entreprises_qui_recrutent", { ville: "nantes", rayonKm: 30 }), c));
    expect(appels[0]).toMatchObject({ romes: ["M1805"], lat: 47.218, lon: -1.553, rayonKm: 30 });
    expect(r.entreprises[0]).toMatchObject({ siren: "807728126", dejaCiblee: true });
  });

  it("explique une ville inconnue et un serveur non configuré", async () => {
    const message = async (args: unknown, c: Parameters<typeof traiter>[1]) =>
      ((await traiter(appel("sillage_entreprises_qui_recrutent", args), c)) as { result: { isError: boolean; content: { text: string }[] } }).result.content[0].text;
    expect(await message({ ville: "Atlantide" }, { ...ctx(), recruteurs: async () => [] })).toMatch(/Ville inconnue.*Nantes/);
    expect(await message({ ville: "Nantes" }, ctx())).toMatch(/indisponible/);
  });
});
