// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "@/domaine/types";
import { conserverJeton } from "@/store/linkedin";
import { depotMemoire } from "@/store/memoire";

const ctx = vi.hoisted(() => ({ depot: null as unknown }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/serveur", () => ({
  COOKIE: "c",
  secret: () => "s".repeat(40),
  exigerSession: async () => ({ email: "t@exemple.invalid", esp: "e", depot: ctx.depot }),
}));

const post: Post = {
  id: "p1",
  date: "2026-12-22",
  creneau: "matin",
  heure: "08:30",
  titre: "T",
  texte: "Bonjour",
  hashtags: [],
  sources: [],
  projet: null,
  statut: "a_publier",
  publieLe: null,
  url: null,
};

beforeEach(() => vi.unstubAllGlobals());

describe("publierSurLinkedin", () => {
  it("refuse sans connexion LinkedIn et n'écrit rien", async () => {
    const d = depotMemoire();
    await d.posts.ecrire(post);
    ctx.depot = d;
    const { publierSurLinkedin } = await import("./actions");
    const r = await publierSurLinkedin("p1");
    expect(r.ok).toBe(false);
    expect((await d.posts.lire("p1"))?.statut).toBe("a_publier");
  });

  it("publie avec le jeton de l'espace et marque le post publié", async () => {
    const d = depotMemoire();
    await d.posts.ecrire(post);
    await conserverJeton(d, { accessToken: "jeton-test", expireLe: new Date(Date.now() + 86_400_000).toISOString() });
    ctx.depot = d;
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ sub: "membre1" }))
        .mockResolvedValueOnce(new Response("{}", { status: 201, headers: { "X-RestLi-Id": "urn:li:share:42" } })),
    );
    const { publierSurLinkedin } = await import("./actions");
    const r = await publierSurLinkedin("p1");
    expect(r.ok).toBe(true);
    expect((await d.posts.lire("p1"))?.statut).toBe("publie");
  });
});
