/**
 * Publication LinkedIn (produit « Share on LinkedIn », POST /v2/ugcPosts) :
 * ce qui part, à quelles conditions, et l'adresse du post publié.
 */
import type { Post } from "./types";

export const LIMITE_POST = 3000;

/** Le texte tel qu'il paraît sur LinkedIn, qu'il soit copié-collé ou envoyé par l'API. */
export function texteComplet(post: Pick<Post, "texte" | "hashtags">): string {
  return post.hashtags.length ? `${post.texte}\n\n${post.hashtags.join(" ")}` : post.texte;
}

export interface CorpsPartage {
  author: string;
  lifecycleState: "PUBLISHED";
  specificContent: {
    "com.linkedin.ugc.ShareContent": { shareCommentary: { text: string }; shareMediaCategory: "NONE" };
  };
  visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" };
}

export type RequetePublication = { ok: true; corps: CorpsPartage } | { ok: false; erreur: string };

/** `membre` est le champ `sub` renvoyé par LinkedIn (OpenID Connect). */
export function requetePublication(post: Post, membre: string): RequetePublication {
  const refus = (erreur: string) => ({ ok: false, erreur }) as const;
  if (post.statut === "publie") return refus("Ce post est déjà publié.");
  if (post.statut === "ignore") return refus("Ce post a été écarté.");
  if (post.texte.trim() === "") return refus("Le texte est vide.");
  const text = texteComplet(post);
  if (text.length > LIMITE_POST) return refus(`Le post dépasse ${LIMITE_POST} caractères (hashtags compris).`);
  if (!/^[\w-]+$/.test(membre)) return refus("Identifiant de membre LinkedIn invalide.");
  return {
    ok: true,
    corps: {
      author: `urn:li:person:${membre}`,
      lifecycleState: "PUBLISHED",
      specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text }, shareMediaCategory: "NONE" } },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    },
  };
}

/** Adresse publique à partir de l'en-tête `X-RestLi-Id` de la réponse ; null s'il est inexploitable. */
export function urlDuPost(id: string | null): string | null {
  return id && /^urn:li:(share|ugcPost):\d+$/.test(id) ? `https://www.linkedin.com/feed/update/${id}/` : null;
}
