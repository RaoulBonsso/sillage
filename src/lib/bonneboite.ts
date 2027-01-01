import { lireCandidats, urlBonneBoite, type Candidat, type CriteresBonneBoite } from "@/domaine/bonneboite";

const URL_JETON = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const PORTEE = "api_labonneboitev2";
/** Le jeton est renouvelé un peu avant son échéance, pour ne pas expirer pendant un appel. */
const MARGE_MS = 60_000;

type Requeter = (url: string, init?: RequestInit) => Promise<Response>;

interface Options {
  env?: Record<string, string | undefined>;
  requeter?: Requeter;
  maintenant?: () => number;
}

export type ChercherRecruteurs = (c: CriteresBonneBoite) => Promise<Candidat[]>;

/** Client La Bonne Boîte : un jeton gardé en mémoire, des erreurs lisibles, aucun secret dans les messages. */
export function clientBonneBoite({ env = process.env, requeter = fetch, maintenant = Date.now }: Options = {}): ChercherRecruteurs {
  let jeton: { valeur: string; expire: number } | null = null;

  async function appeler(url: string, init: RequestInit): Promise<Response> {
    try {
      return await requeter(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new Error("France Travail est injoignable, réessayez.");
    }
  }

  async function lire(r: Response): Promise<unknown> {
    try {
      return await r.json();
    } catch {
      throw new Error("Réponse de France Travail illisible.");
    }
  }

  async function obtenirJeton(): Promise<string> {
    if (jeton && maintenant() < jeton.expire) return jeton.valeur;
    const id = env.FRANCE_TRAVAIL_CLIENT_ID;
    const secret = env.FRANCE_TRAVAIL_CLIENT_SECRET;
    if (!id || !secret) throw new Error("La Bonne Boîte n'est pas configurée : FRANCE_TRAVAIL_CLIENT_ID et FRANCE_TRAVAIL_CLIENT_SECRET.");
    const r = await appeler(URL_JETON, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret, scope: PORTEE }).toString(),
    });
    if (!r.ok) throw new Error(`France Travail a refusé les identifiants (${r.status}).`);
    const j = (await lire(r)) as { access_token?: string; expires_in?: number } | null;
    if (!j?.access_token) throw new Error("Réponse de France Travail illisible.");
    jeton = { valeur: j.access_token, expire: maintenant() + (j.expires_in ?? 0) * 1000 - MARGE_MS };
    return jeton.valeur;
  }

  return async (criteres) => {
    const url = urlBonneBoite(criteres);
    const r = await appeler(url, { headers: { Authorization: `Bearer ${await obtenirJeton()}`, Accept: "application/json" } });
    if (r.status === 401) jeton = null;
    if (r.status === 429) throw new Error("Trop de requêtes vers La Bonne Boîte (2 par seconde au plus), réessayez.");
    if (r.status === 404) throw new Error("API La Bonne Boîte introuvable : suspendue ou déplacée par France Travail.");
    if (!r.ok) throw new Error(`La Bonne Boîte est indisponible (${r.status}).`);
    return lireCandidats(await lire(r));
  };
}

export const chercherRecruteurs = clientBonneBoite();
