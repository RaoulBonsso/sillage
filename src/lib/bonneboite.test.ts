import { describe, expect, it, vi } from "vitest";
import { clientBonneBoite } from "./bonneboite";

const ENV = { FRANCE_TRAVAIL_CLIENT_ID: "id-test", FRANCE_TRAVAIL_CLIENT_SECRET: "secret-test" };
const CRITERES = { romes: ["M1810"], lat: 47.21, lon: -1.55 };
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
const jeton = () => json({ access_token: "jeton-test", expires_in: 1499 });
const liste = () => json({ items: [{ siret: "12345678900012", name: "ACME" }] });

describe("clientBonneBoite", () => {
  it("demande un jeton client_credentials puis cherche avec ce jeton", async () => {
    const requeter = vi.fn().mockResolvedValueOnce(jeton()).mockResolvedValueOnce(liste());
    const r = await clientBonneBoite({ env: ENV, requeter, maintenant: () => 0 })(CRITERES);
    expect(r.map((c) => c.nom)).toEqual(["ACME"]);

    const [urlJeton, initJeton] = requeter.mock.calls[0];
    expect(urlJeton).toContain("realm=%2Fpartenaire");
    const corps = new URLSearchParams(initJeton.body);
    expect(corps.get("grant_type")).toBe("client_credentials");
    expect(corps.get("client_id")).toBe("id-test");
    expect(corps.get("scope")).toBe("api_labonneboitev2");
    expect(requeter.mock.calls[1][1].headers.Authorization).toBe("Bearer jeton-test");
  });

  it("réutilise le jeton tant qu'il est valable, le renouvelle ensuite", async () => {
    let t = 0;
    const requeter = vi.fn(async (url: string) => (url.includes("access_token") ? jeton() : liste()));
    const chercher = clientBonneBoite({ env: ENV, requeter, maintenant: () => t });
    await chercher(CRITERES);
    await chercher(CRITERES);
    const jetons = () => requeter.mock.calls.filter(([u]) => u.includes("access_token")).length;
    expect(jetons()).toBe(1);
    t = 1_499_000;
    await chercher(CRITERES);
    expect(jetons()).toBe(2);
  });

  it("dit quelles variables manquent, sans appel réseau", async () => {
    const requeter = vi.fn();
    await expect(clientBonneBoite({ env: {}, requeter })(CRITERES)).rejects.toThrow(/FRANCE_TRAVAIL_CLIENT_ID/);
    expect(requeter).not.toHaveBeenCalled();
  });

  it("refuse des critères invalides avant tout appel réseau", async () => {
    const requeter = vi.fn();
    await expect(clientBonneBoite({ env: ENV, requeter })({ ...CRITERES, romes: [] })).rejects.toThrow(/ROME/);
    expect(requeter).not.toHaveBeenCalled();
  });

  it("explique chaque panne, sans jamais citer le secret", async () => {
    const essai = async (...reponses: Response[]) => {
      const requeter = vi.fn();
      reponses.forEach((r) => requeter.mockResolvedValueOnce(r));
      return clientBonneBoite({ env: ENV, requeter })(CRITERES).then(() => "", (e: Error) => e.message);
    };
    const refus = await essai(json({ error: "invalid_client", detail: "secret-test" }, 401));
    expect(refus).toMatch(/refusé les identifiants/);
    expect(refus).not.toContain("secret-test");
    expect(await essai(jeton(), json({}, 429))).toMatch(/trop de requêtes/i);
    expect(await essai(jeton(), new Response("404 Not Found", { status: 404 }))).toMatch(/suspendue ou déplacée/);
    expect(await essai(jeton(), json({}, 500))).toMatch(/500/);
    expect(await essai(jeton(), new Response("<html>", { status: 200 }))).toMatch(/illisible/);
  });

  it("signale une coupure réseau", async () => {
    const requeter = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(clientBonneBoite({ env: ENV, requeter })(CRITERES)).rejects.toThrow(/injoignable/);
  });
});
