import { describe, expect, it } from "vitest";
import { corpsEchange, jetonConserve, jetonValide, retourAutorisation, urlAutorisation } from "./linkedin-oauth";

describe("urlAutorisation", () => {
  it("demande le code avec la portée de publication et l'état", () => {
    const u = new URL(urlAutorisation({ clientId: "cid", redirectUri: "https://x.fr/api/linkedin/retour", state: "etat" }));
    expect(u.origin + u.pathname).toBe("https://www.linkedin.com/oauth/v2/authorization");
    expect(u.searchParams.get("response_type")).toBe("code");
    expect(u.searchParams.get("client_id")).toBe("cid");
    expect(u.searchParams.get("redirect_uri")).toBe("https://x.fr/api/linkedin/retour");
    expect(u.searchParams.get("state")).toBe("etat");
    expect(u.searchParams.get("scope")?.split(" ")).toEqual(["openid", "profile", "w_member_social"]);
  });
});

describe("retourAutorisation", () => {
  it("extrait le code et l'état", () => {
    expect(retourAutorisation(new URLSearchParams("code=abc&state=etat"))).toEqual({ ok: true, code: "abc", state: "etat" });
  });
  it("explique un refus de l'utilisateur", () => {
    const r = retourAutorisation(new URLSearchParams("error=user_cancelled_authorize&state=e"));
    expect(r).toEqual({ ok: false, erreur: "Autorisation refusée sur LinkedIn." });
  });
  it("refuse un retour sans code ou sans état", () => {
    expect(retourAutorisation(new URLSearchParams("state=e")).ok).toBe(false);
    expect(retourAutorisation(new URLSearchParams("code=abc")).ok).toBe(false);
  });
});

describe("corpsEchange", () => {
  it("construit l'échange du code contre un jeton", () => {
    const p = new URLSearchParams(corpsEchange({ code: "abc", clientId: "cid", clientSecret: "sec", redirectUri: "https://x.fr/r" }));
    expect(Object.fromEntries(p)).toEqual({
      grant_type: "authorization_code",
      code: "abc",
      client_id: "cid",
      client_secret: "sec",
      redirect_uri: "https://x.fr/r",
    });
  });
});

describe("jetonConserve", () => {
  const maintenant = Date.parse("2026-12-15T10:00:00Z");
  it("garde le jeton et sa date d'expiration", () => {
    const j = jetonConserve({ access_token: "tok", expires_in: 5184000, scope: "openid,profile,w_member_social" }, maintenant);
    expect(j).toEqual({ ok: true, jeton: { accessToken: "tok", expireLe: "2027-02-13T10:00:00.000Z" } });
  });
  it("refuse une réponse sans jeton ou sans durée valable", () => {
    expect(jetonConserve({ expires_in: 10 }, maintenant).ok).toBe(false);
    expect(jetonConserve({ access_token: "t", expires_in: 0 }, maintenant).ok).toBe(false);
    expect(jetonConserve({ access_token: "t" }, maintenant).ok).toBe(false);
  });
  it("refuse si la permission de publier n'a pas été accordée", () => {
    const r = jetonConserve({ access_token: "t", expires_in: 100, scope: "openid,profile" }, maintenant);
    expect(r).toEqual({ ok: false, erreur: "La permission de publier (w_member_social) n'a pas été accordée." });
  });
});

describe("jetonValide", () => {
  const jeton = { accessToken: "t", expireLe: "2027-01-01T00:00:00.000Z" };
  it("est valable avant l'expiration, pas après", () => {
    expect(jetonValide(jeton, Date.parse("2026-12-31T00:00:00Z"))).toBe(true);
    expect(jetonValide(jeton, Date.parse("2027-01-01T00:00:00Z"))).toBe(false);
  });
});
