import { describe, expect, it, vi } from "vitest";
import type { Post } from "@/domaine/types";
import { depotMemoire } from "./memoire";
import { conserverJeton } from "./linkedin";
import { publierPost } from "./publication";

const MAINTENANT = Date.parse("2026-12-18T10:00:00.000Z");
const jeton = { accessToken: "jeton-test", expireLe: "2026-12-18T11:00:00.000Z" };

const post: Post = {
  id: "p1",
  date: "2026-12-18",
  creneau: "matin",
  heure: "08:00",
  titre: "Titre",
  texte: "Bonjour LinkedIn",
  hashtags: ["#alternance"],
  sources: [],
  projet: null,
  statut: "a_publier",
  publieLe: null,
  url: null,
};

function reponses(opts: { userinfo?: Response; partage?: Response } = {}) {
  const userinfo = opts.userinfo ?? Response.json({ sub: "abc123" });
  const partage = opts.partage ?? new Response("{}", { status: 201, headers: { "X-RestLi-Id": "urn:li:share:7001" } });
  return vi.fn(async (url: string | URL | Request) => (String(url).includes("userinfo") ? userinfo : partage));
}

async function depotAvecPost(connecte = true, p: Post = post) {
  const depot = depotMemoire();
  await depot.posts.ecrire(p);
  if (connecte) await conserverJeton(depot, jeton);
  return depot;
}

describe("publierPost", () => {
  it("envoie le post, le marque publié avec son URL", async () => {
    const depot = await depotAvecPost();
    const f = reponses();
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r).toEqual({ ok: true, url: "https://www.linkedin.com/feed/update/urn:li:share:7001/" });
    const p = await depot.posts.lire("p1");
    expect(p).toMatchObject({ statut: "publie", url: "https://www.linkedin.com/feed/update/urn:li:share:7001/", publieLe: new Date(MAINTENANT).toISOString() });
    const [, init] = f.mock.calls[1] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jeton-test");
    expect(JSON.parse(init.body as string).author).toBe("urn:li:person:abc123");
  });

  it("refuse sans connexion LinkedIn, sans rien envoyer", async () => {
    const depot = await depotAvecPost(false);
    const f = reponses();
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r).toEqual({ ok: false, erreur: "LinkedIn n'est pas connecté (ou la connexion a expiré)." });
    expect(f).not.toHaveBeenCalled();
  });

  it("refuse un post introuvable", async () => {
    const depot = await depotAvecPost();
    expect(await publierPost(depot, "zzz", MAINTENANT, reponses())).toEqual({ ok: false, erreur: "Post introuvable." });
  });

  it("applique les refus de la règle (déjà publié) sans appel réseau", async () => {
    const depot = await depotAvecPost(true, { ...post, statut: "publie" });
    const f = reponses();
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r).toEqual({ ok: false, erreur: "Ce post est déjà publié." });
    expect(f).not.toHaveBeenCalled();
  });

  it("n'écrit rien si LinkedIn refuse la publication", async () => {
    const depot = await depotAvecPost();
    const f = reponses({ partage: new Response("{}", { status: 422 }) });
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r.ok).toBe(false);
    expect((await depot.posts.lire("p1"))?.statut).toBe("a_publier");
  });

  it("échoue proprement si l'identité du membre est illisible", async () => {
    const depot = await depotAvecPost();
    const f = reponses({ userinfo: new Response("{}", { status: 401 }) });
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r.ok).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("échoue proprement sur une erreur réseau", async () => {
    const depot = await depotAvecPost();
    const r = await publierPost(depot, "p1", MAINTENANT, vi.fn(async () => { throw new Error("réseau"); }));
    expect(r.ok).toBe(false);
    expect((await depot.posts.lire("p1"))?.statut).toBe("a_publier");
  });

  it("publie même si l'URL du post est inexploitable (statut publié, URL inchangée)", async () => {
    const depot = await depotAvecPost();
    const f = reponses({ partage: new Response("{}", { status: 201 }) });
    const r = await publierPost(depot, "p1", MAINTENANT, f);
    expect(r).toEqual({ ok: true, url: null });
    expect(await depot.posts.lire("p1")).toMatchObject({ statut: "publie", url: null });
  });
});
