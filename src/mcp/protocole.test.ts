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
    const r = (await traiter({ jsonrpc: "2.0", id: 9, method: "sampling/createMessage" }, ctx())) as { error: { code: number } };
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

describe("ressources et invites MCP", () => {
  const demander = async (method: string, params: Record<string, unknown> | undefined, c = ctx()) =>
    (await traiter({ jsonrpc: "2.0", id: 1, method, params }, c)) as { result: Record<string, never>; error?: { code: number; message: string } };

  it("annonce ressources et invites à l'initialisation", async () => {
    const r = await demander("initialize", {});
    expect(Object.keys(r.result.capabilities)).toEqual(expect.arrayContaining(["tools", "resources", "prompts"]));
  });

  it("liste les journaux du plus récent au plus ancien et publie le modèle d'adresse", async () => {
    const c = ctx();
    for (const date of ["2026-10-11", "2026-10-13", "2026-10-12"]) await traiter(appel("sillage_ecrire_rapport", { date, resume: `# ${date}` }), c);
    const r = await demander("resources/list", {}, c);
    expect((r.result.resources as { uri: string }[]).map((x) => x.uri)).toEqual(["sillage://journal/2026-10-13", "sillage://journal/2026-10-12", "sillage://journal/2026-10-11"]);
    const m = await demander("resources/templates/list", {}, c);
    expect((m.result.resourceTemplates as { uriTemplate: string }[])[0].uriTemplate).toBe("sillage://journal/{date}");
  });

  it("lit un journal en markdown et refuse une adresse inconnue", async () => {
    const c = ctx();
    await traiter(appel("sillage_ecrire_rapport", { date: "2026-10-13", resume: "# Bilan" }), c);
    const r = await demander("resources/read", { uri: "sillage://journal/2026-10-13" }, c);
    expect((r.result.contents as unknown[])[0]).toEqual({ uri: "sillage://journal/2026-10-13", mimeType: "text/markdown", text: "# Bilan" });
    expect((await demander("resources/read", { uri: "sillage://journal/2026-01-01" }, c)).error?.code).toBe(-32002);
    expect((await demander("resources/read", { uri: "file:///etc/passwd" }, c)).error?.code).toBe(-32002);
  });

  it("propose « préparer ma journée » et le complète avec les arguments", async () => {
    const l = await demander("prompts/list", {});
    expect((l.result.prompts as { name: string }[]).map((p) => p.name)).toContain("preparer_ma_journee");
    const r = await demander("prompts/get", { name: "preparer_ma_journee", arguments: { ville: "Rennes" } });
    const message = (r.result.messages as { role: string; content: { text: string } }[])[0];
    expect(message.role).toBe("user");
    expect(message.content.text).toContain("2026-10-13");
    expect(message.content.text).toContain("Rennes");
    expect((await demander("prompts/get", { name: "inconnu" })).error?.code).toBe(-32602);
  });

  it("ne cite dans l'invite que des outils qui existent", async () => {
    const r = await demander("prompts/get", { name: "preparer_ma_journee" });
    const cites = (r.result.messages as { content: { text: string } }[])[0].content.text.match(/sillage_[a-z_]+/g) ?? [];
    const outils = ((await demander("tools/list", {})).result.tools as { name: string }[]).map((t) => t.name);
    expect(cites.length).toBeGreaterThan(2);
    for (const c of cites) expect(outils).toContain(c);
  });
});
