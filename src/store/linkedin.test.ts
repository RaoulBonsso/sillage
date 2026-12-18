import { describe, expect, it } from "vitest";
import { depotMemoire } from "./memoire";
import { conserverJeton, etatConnexion, jetonActif, oublierJeton } from "./linkedin";

const MAINTENANT = Date.parse("2026-12-18T10:00:00.000Z");
const valide = { accessToken: "jeton-test", expireLe: "2026-12-18T11:00:00.000Z" };
const perime = { accessToken: "vieux-jeton", expireLe: "2026-12-18T09:00:00.000Z" };

describe("jeton LinkedIn d'un espace", () => {
  it("est absent tant qu'aucune connexion n'a eu lieu", async () => {
    const depot = depotMemoire();
    expect(await jetonActif(depot, MAINTENANT)).toBeNull();
    expect(await etatConnexion(depot, MAINTENANT)).toEqual({ connecte: false });
  });

  it("est conservé puis relu tant qu'il est valide", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, valide);
    expect(await jetonActif(depot, MAINTENANT)).toEqual(valide);
  });

  it("n'est plus actif une fois expiré", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, perime);
    expect(await jetonActif(depot, MAINTENANT)).toBeNull();
  });

  it("un nouveau jeton remplace l'ancien", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, perime);
    await conserverJeton(depot, valide);
    expect(await jetonActif(depot, MAINTENANT)).toEqual(valide);
  });

  it("reste propre à chaque espace", async () => {
    const a = depotMemoire();
    const b = depotMemoire();
    await conserverJeton(a, valide);
    expect(await jetonActif(b, MAINTENANT)).toBeNull();
  });

  it("n'écrase pas les autres réglages (clés MCP)", async () => {
    const depot = depotMemoire();
    await depot.reglages.ecrire({ id: "cles", version: 3 });
    await conserverJeton(depot, valide);
    expect(await depot.reglages.lire("cles")).toEqual({ id: "cles", version: 3 });
  });

  it("l'état de la connexion expose l'échéance, jamais le jeton", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, valide);
    const etat = await etatConnexion(depot, MAINTENANT);
    expect(etat).toEqual({ connecte: true, expireLe: valide.expireLe });
    expect(JSON.stringify(etat)).not.toContain("jeton-test");
  });

  it("l'état d'un jeton expiré est « non connecté » avec son échéance", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, perime);
    expect(await etatConnexion(depot, MAINTENANT)).toEqual({ connecte: false, expireLe: perime.expireLe });
  });

  it("oublier le jeton déconnecte l'espace", async () => {
    const depot = depotMemoire();
    await conserverJeton(depot, valide);
    await oublierJeton(depot);
    expect(await jetonActif(depot, MAINTENANT)).toBeNull();
    expect(await etatConnexion(depot, MAINTENANT)).toEqual({ connecte: false });
  });
});
