// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { emettre, espaceDe, verifier } from "@/lib/jeton";

const cookie = vi.hoisted(() => ({ valeur: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valeur ? { value: cookie.valeur } : undefined) }),
}));

const SECRET = "t".repeat(40);
const email = "linkedin@exemple.invalid";
const esp = espaceDe(email);
const now = () => Math.floor(Date.now() / 1000);

const appeler = async () => {
  const { GET } = await import("./route");
  return GET(new Request("http://localhost/api/linkedin/connexion"));
};

beforeAll(() => {
  process.env.SILLAGE_SECRET = SECRET;
});
beforeEach(() => {
  cookie.valeur = emettre({ u: "session", email, esp, exp: now() + 3600 }, SECRET);
  process.env.LINKEDIN_CLIENT_ID = "client-test";
});

describe("GET /api/linkedin/connexion", () => {
  it("redirige vers LinkedIn avec un état signé lié à l'espace, valable 10 minutes", async () => {
    const r = await appeler();
    expect(r.status).toBe(303);
    const url = new URL(r.headers.get("location") ?? "");
    expect(url.origin + url.pathname).toBe("https://www.linkedin.com/oauth/v2/authorization");
    expect(url.searchParams.get("client_id")).toBe("client-test");
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost/api/linkedin/retour");
    const etat = verifier(url.searchParams.get("state") ?? "", "oauth", SECRET);
    expect(etat).toMatchObject({ email, esp });
    expect(etat!.exp).toBeGreaterThan(now() + 500);
    expect(etat!.exp).toBeLessThanOrEqual(now() + 600);
  });

  it("renvoie vers la connexion sans session valide", async () => {
    cookie.valeur = undefined;
    const r = await appeler();
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("http://localhost/connexion");
  });

  it("renvoie vers Intégrations si LINKEDIN_CLIENT_ID n'est pas configuré", async () => {
    delete process.env.LINKEDIN_CLIENT_ID;
    const r = await appeler();
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("http://localhost/integrations?erreur=linkedin");
  });
});
