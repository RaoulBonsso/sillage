import { describe, expect, it } from "vitest";
import { LIMITE_POST, requetePublication, texteComplet, urlDuPost } from "./publication";
import type { Post } from "./types";

const post = (p: Partial<Post> = {}): Post => ({
  id: "2026-10-13-midi",
  date: "2026-10-13",
  creneau: "midi",
  heure: "12:30",
  titre: "Titre interne",
  texte: "Ce que j'ai construit (et appris).",
  hashtags: ["#nextjs", "#mcp"],
  sources: [],
  projet: null,
  statut: "a_publier",
  publieLe: null,
  url: null,
  ...p,
});

describe("texteComplet", () => {
  it("ajoute les hashtags après une ligne vide", () => {
    expect(texteComplet(post())).toBe("Ce que j'ai construit (et appris).\n\n#nextjs #mcp");
  });

  it("laisse le texte seul sans hashtag", () => {
    expect(texteComplet(post({ hashtags: [] }))).toBe("Ce que j'ai construit (et appris).");
  });
});

describe("requetePublication", () => {
  it("construit un partage public en texte seul au nom du membre", () => {
    expect(requetePublication(post(), "abc_123-X")).toEqual({
      ok: true,
      corps: {
        author: "urn:li:person:abc_123-X",
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text: "Ce que j'ai construit (et appris).\n\n#nextjs #mcp" },
            shareMediaCategory: "NONE",
          },
        },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      },
    });
  });

  it("refuse un post déjà publié, pour ne jamais le publier deux fois", () => {
    expect(requetePublication(post({ statut: "publie" }), "abc")).toEqual({ ok: false, erreur: "Ce post est déjà publié." });
  });

  it("refuse un post écarté", () => {
    expect(requetePublication(post({ statut: "ignore" }), "abc")).toEqual({ ok: false, erreur: "Ce post a été écarté." });
  });

  it("refuse un texte vide, même accompagné de hashtags", () => {
    expect(requetePublication(post({ texte: "  \n " }), "abc")).toEqual({ ok: false, erreur: "Le texte est vide." });
  });

  it("accepte la longueur limite et refuse un caractère de plus, hashtags compris", () => {
    const hashtags = ["#a"]; // la ligne vide et le hashtag ajoutent 4 caractères
    expect(requetePublication(post({ hashtags, texte: "x".repeat(LIMITE_POST - 4) }), "abc").ok).toBe(true);
    expect(requetePublication(post({ hashtags, texte: "x".repeat(LIMITE_POST - 3) }), "abc")).toEqual({
      ok: false,
      erreur: `Le post dépasse ${LIMITE_POST} caractères (hashtags compris).`,
    });
  });

  it("refuse un identifiant de membre absent ou mal formé", () => {
    const refus = { ok: false, erreur: "Identifiant de membre LinkedIn invalide." };
    expect(requetePublication(post(), "")).toEqual(refus);
    expect(requetePublication(post(), "urn:li:person:abc")).toEqual(refus);
  });
});

describe("urlDuPost", () => {
  it("construit l'adresse publique à partir de l'identifiant renvoyé", () => {
    expect(urlDuPost("urn:li:share:6844")).toBe("https://www.linkedin.com/feed/update/urn:li:share:6844/");
    expect(urlDuPost("urn:li:ugcPost:6844")).toBe("https://www.linkedin.com/feed/update/urn:li:ugcPost:6844/");
  });

  it("renvoie null si l'identifiant manque ou n'est pas celui d'un post", () => {
    expect(urlDuPost(null)).toBeNull();
    expect(urlDuPost("../ailleurs")).toBeNull();
  });
});
