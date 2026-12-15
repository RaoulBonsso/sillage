/**
 * Connexion OAuth 2.0 à LinkedIn (flux « code d'autorisation ») :
 * adresse d'autorisation, lecture du retour, échange du code, validité du jeton.
 * Aucun appel réseau ici : les routes font les requêtes.
 */

export const PORTEES = ["openid", "profile", "w_member_social"] as const;

export interface ParamsAutorisation {
  clientId: string;
  redirectUri: string;
  state: string;
}

export function urlAutorisation({ clientId, redirectUri, state }: ParamsAutorisation): string {
  const p = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    scope: PORTEES.join(" "),
  });
  return `https://www.linkedin.com/oauth/v2/authorization?${p}`;
}

export type RetourAutorisation = { ok: true; code: string; state: string } | { ok: false; erreur: string };

export function retourAutorisation(params: URLSearchParams): RetourAutorisation {
  if (params.get("error")) return { ok: false, erreur: "Autorisation refusée sur LinkedIn." };
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return { ok: false, erreur: "Retour LinkedIn incomplet (code ou état manquant)." };
  return { ok: true, code, state };
}

export function corpsEchange(p: { code: string; clientId: string; clientSecret: string; redirectUri: string }): string {
  return new URLSearchParams({
    grant_type: "authorization_code",
    code: p.code,
    client_id: p.clientId,
    client_secret: p.clientSecret,
    redirect_uri: p.redirectUri,
  }).toString();
}

export interface JetonLinkedin {
  accessToken: string;
  expireLe: string; // ISO 8601
}

export interface ReponseJeton {
  access_token?: string;
  expires_in?: number;
  scope?: string;
}

export type JetonRetenu = { ok: true; jeton: JetonLinkedin } | { ok: false; erreur: string };

export function jetonConserve(r: ReponseJeton, maintenant: number): JetonRetenu {
  if (!r.access_token || !Number.isFinite(r.expires_in) || (r.expires_in ?? 0) <= 0) {
    return { ok: false, erreur: "Réponse LinkedIn inexploitable (jeton ou durée absents)." };
  }
  if (r.scope && !r.scope.split(/[,\s]+/).includes("w_member_social")) {
    return { ok: false, erreur: "La permission de publier (w_member_social) n'a pas été accordée." };
  }
  return {
    ok: true,
    jeton: { accessToken: r.access_token, expireLe: new Date(maintenant + (r.expires_in as number) * 1000).toISOString() },
  };
}

export function jetonValide(jeton: JetonLinkedin, maintenant: number): boolean {
  return Date.parse(jeton.expireLe) > maintenant;
}
