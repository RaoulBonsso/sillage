import { describe, expect, it, vi } from "vitest";
import type { ChangementEtape } from "@/domaine/webhook";
import { depotMemoire } from "./memoire";
import { enregistrerWebhook } from "./webhook";
import { envoyerWebhook } from "./webhook-envoi";

const changement: ChangementEtape = { entreprise: "Acme", de: "preparee", vers: "envoyee", le: "2027-01-02T10:00:00.000Z" };
const publique = async () => ["93.184.216.34"];
const echec = async () => {
  throw new Error("boom https://hooks.exemple.fr/abc");
};

async function depotAvec(url = "https://hooks.exemple.fr/abc") {
  const depot = depotMemoire();
  await enregistrerWebhook(depot, url);
  return depot;
}

describe("envoyerWebhook", () => {
  it("envoie l'événement en POST JSON sans suivre les redirections", async () => {
    const f = vi.fn(async () => new Response("ok"));
    const r = await envoyerWebhook(await depotAvec(), changement, { requeter: f, resoudre: publique });
    expect(r).toEqual({ ok: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://hooks.exemple.fr/abc");
    expect(init).toMatchObject({ method: "POST", redirect: "manual" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body as string)).toMatchObject({ type: "candidature.etape", entreprise: "Acme", vers: "envoyee" });
  });

  it("utilise le format Slack pour hooks.slack.com", async () => {
    const f = vi.fn(async () => new Response("ok"));
    await envoyerWebhook(await depotAvec("https://hooks.slack.com/services/T/B/x"), changement, { requeter: f, resoudre: publique });
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toHaveProperty("text");
  });

  it("n'envoie rien sans webhook enregistré", async () => {
    const f = vi.fn();
    const r = await envoyerWebhook(depotMemoire(), changement, { requeter: f, resoudre: publique });
    expect(r).toEqual({ ok: false, erreur: "Aucun webhook enregistré." });
    expect(f).not.toHaveBeenCalled();
  });

  it("refuse un domaine qui pointe vers une adresse privée", async () => {
    const f = vi.fn();
    const r = await envoyerWebhook(await depotAvec(), changement, { requeter: f, resoudre: async () => ["93.184.216.34", "10.0.0.5"] });
    expect(r.ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("refuse un domaine qui ne se résout pas", async () => {
    const f = vi.fn();
    const r = await envoyerWebhook(await depotAvec(), changement, { requeter: f, resoudre: async () => [] });
    expect(r.ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("ne lève jamais : erreur réseau, résolution en échec, statut HTTP, redirection", async () => {
    const depot = await depotAvec();
    expect((await envoyerWebhook(depot, changement, { requeter: echec, resoudre: publique })).ok).toBe(false);
    expect((await envoyerWebhook(depot, changement, { requeter: vi.fn(), resoudre: echec })).ok).toBe(false);
    expect(await envoyerWebhook(depot, changement, { requeter: async () => new Response("", { status: 500 }), resoudre: publique })).toEqual({ ok: false, erreur: "Le webhook a répondu 500." });
    expect((await envoyerWebhook(depot, changement, { requeter: async () => new Response("", { status: 302 }), resoudre: publique })).ok).toBe(false);
  });

  it("ne divulgue pas l'adresse dans l'erreur", async () => {
    const r = await envoyerWebhook(await depotAvec(), changement, { requeter: echec, resoudre: publique });
    expect(JSON.stringify(r)).not.toContain("hooks.exemple.fr");
  });
});
