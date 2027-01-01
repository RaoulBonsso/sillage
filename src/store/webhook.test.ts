import { describe, expect, it } from "vitest";
import { depotMemoire } from "./memoire";
import { adresseWebhook, enregistrerWebhook, supprimerWebhook } from "./webhook";

describe("webhook d'un espace", () => {
  it("est absent tant qu'aucune adresse n'est enregistrée", async () => {
    expect(await adresseWebhook(depotMemoire())).toBeNull();
  });

  it("conserve une adresse valide avec son format", async () => {
    const depot = depotMemoire();
    const r = await enregistrerWebhook(depot, "https://hooks.slack.com/services/T0/B0/xyz");
    expect(r).toEqual({ ok: true, url: "https://hooks.slack.com/services/T0/B0/xyz", format: "slack" });
    expect(await adresseWebhook(depot)).toEqual({ url: "https://hooks.slack.com/services/T0/B0/xyz", format: "slack" });
  });

  it("refuse une adresse invalide sans rien écraser", async () => {
    const depot = depotMemoire();
    await enregistrerWebhook(depot, "https://n8n.exemple.fr/webhook/abc");
    const r = await enregistrerWebhook(depot, "http://127.0.0.1/x");
    expect(r.ok).toBe(false);
    expect(await adresseWebhook(depot)).toEqual({ url: "https://n8n.exemple.fr/webhook/abc", format: "json" });
  });

  it("supprime l'adresse", async () => {
    const depot = depotMemoire();
    await enregistrerWebhook(depot, "https://n8n.exemple.fr/webhook/abc");
    await supprimerWebhook(depot);
    expect(await adresseWebhook(depot)).toBeNull();
  });

  it("n'écrase pas les autres réglages", async () => {
    const depot = depotMemoire();
    await depot.reglages.ecrire({ id: "cles", version: 2 });
    await enregistrerWebhook(depot, "https://n8n.exemple.fr/webhook/abc");
    expect(await depot.reglages.lire("cles")).toEqual({ id: "cles", version: 2 });
  });

  it("reste propre à chaque espace", async () => {
    const a = depotMemoire();
    await enregistrerWebhook(a, "https://n8n.exemple.fr/webhook/abc");
    expect(await adresseWebhook(depotMemoire())).toBeNull();
  });
});
