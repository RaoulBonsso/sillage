// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { emettre, espaceDe } from "@/lib/jeton";

const cookie = vi.hoisted(() => ({ valeur: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valeur ? { value: cookie.valeur } : undefined) }),
}));

const SECRET = "t".repeat(40);
const email = "linkedin@exemple.invalid";
const esp = espaceDe(email);
const now = () => Math.floor(Date.now() / 1000);
const etat = (o: Partial<{ u: "oauth" | "lien"; email: string; esp: string; exp: number }> = {}) =>
  emettre({ u: "oauth", email, esp, exp: now() + 300, ...o }, SECRET);

const fetchMock = vi.fn();
const appeler = async (query: string) => {
  const { GET } = await import("./route");
  return GET(new Request(`http://localhost/api/linkedin/retour?${query}`));
};
const lieu = (r: Response) => r.headers.get("location");
const ERREUR = "http://localhost/integrations?erreur=linkedin";

beforeAll(() => {
  process.env.SILLAGE_SECRET = SECRET;
});
beforeEach(() => {
  cookie.valeur = emettre({ u: "session", email, esp, exp: now() + 3600 }, SECRET);
  process.env.LINKEDIN_CLIENT_ID = "client-test";
  process.env.LINKEDIN_CLIENT_SECRET = "secret-test";
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ access_token: "jeton-test", expires_in: 3600, scope: "openid,profile,w_member_social" })),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/linkedin/retour", () => {
  it("échange le code contre un jeton et renvoie vers Intégrations", async () => {
    const r = await appeler(`code=abc&state=${etat()}`);
    expect(r.status).toBe(303);
    expect(lieu(r)).toBe("http://localhost/integrations?linkedin=ok");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://www.linkedin.com/oauth/v2/accessToken");
    expect(init.method).toBe("POST");
    const corps = new URLSearchParams(init.body);
    expect(corps.get("code")).toBe("abc");
    expect(corps.get("client_secret")).toBe("secret-test");
    expect(corps.get("redirect_uri")).toBe("http://localhost/api/linkedin/retour");
  });

  it("conserve le jeton dans l'espace de la session, pas dans un autre", async () => {
    const { depot } = await import("@/lib/serveur");
    const { jetonActif } = await import("@/store/linkedin");
    await appeler(`code=abc&state=${etat()}`);
    const jeton = await jetonActif(depot(esp), Date.now());
    expect(jeton?.accessToken).toBe("jeton-test");
    expect(await jetonActif(depot("autre-espace"), Date.now())).toBeNull();
  });

  it("ne conserve rien quand l'échange échoue", async () => {
    const { depot } = await import("@/lib/serveur");
    const { jetonActif } = await import("@/store/linkedin");
    const espace = "espace-echec";
    cookie.valeur = emettre({ u: "session", email, esp: espace, exp: now() + 3600 }, SECRET);
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 400 }));
    await appeler(`code=abc&state=${etat({ esp: espace })}`);
    expect(await jetonActif(depot(espace), Date.now())).toBeNull();
  });

  it("renvoie vers la connexion sans session", async () => {
    cookie.valeur = undefined;
    const r = await appeler(`code=abc&state=${etat()}`);
    expect(lieu(r)).toBe("http://localhost/connexion");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["état falsifié", () => "n-importe-quoi.signature"],
    ["état expiré", () => etat({ exp: now() - 10 })],
    ["état d'un autre usage", () => etat({ u: "lien" })],
    ["état d'un autre espace", () => etat({ esp: "autre", email: "autre@exemple.invalid" })],
  ])("refuse un %s sans appeler LinkedIn", async (_nom, fabrique) => {
    const r = await appeler(`code=abc&state=${fabrique()}`);
    expect(lieu(r)).toBe(ERREUR);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse un retour en erreur ou incomplet", async () => {
    expect(lieu(await appeler("error=access_denied"))).toBe(ERREUR);
    expect(lieu(await appeler(`state=${etat()}`))).toBe(ERREUR);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse si LINKEDIN_CLIENT_SECRET manque", async () => {
    delete process.env.LINKEDIN_CLIENT_SECRET;
    const r = await appeler(`code=abc&state=${etat()}`);
    expect(lieu(r)).toBe(ERREUR);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse si LinkedIn répond en erreur, réseau coupé ou sans permission de publier", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 400 }));
    expect(lieu(await appeler(`code=abc&state=${etat()}`))).toBe(ERREUR);
    fetchMock.mockRejectedValueOnce(new Error("réseau"));
    expect(lieu(await appeler(`code=abc&state=${etat()}`))).toBe(ERREUR);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "x", expires_in: 60, scope: "openid" })));
    expect(lieu(await appeler(`code=abc&state=${etat()}`))).toBe(ERREUR);
  });
});
