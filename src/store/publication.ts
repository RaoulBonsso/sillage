import { requetePublication, urlDuPost } from "@/domaine/publication";
import { jetonActif } from "./linkedin";
import type { Depot } from "./port";

export type ResultatPublication = { ok: true; url: string | null } | { ok: false; erreur: string };

type Requeter = (url: string, init?: RequestInit) => Promise<Response>;

const URL_IDENTITE = "https://api.linkedin.com/v2/userinfo";
const URL_PARTAGE = "https://api.linkedin.com/v2/ugcPosts";

/**
 * Publie un post sur LinkedIn avec le jeton de l'espace, puis le marque publié avec son adresse.
 * Rien n'est écrit si LinkedIn refuse. `requeter` est injecté pour les tests.
 */
export async function publierPost(depot: Depot, id: string, maintenant: number, requeter: Requeter = fetch): Promise<ResultatPublication> {
  const post = await depot.posts.lire(id);
  if (!post) return { ok: false, erreur: "Post introuvable." };
  const jeton = await jetonActif(depot, maintenant);
  if (!jeton) return { ok: false, erreur: "LinkedIn n'est pas connecté (ou la connexion a expiré)." };

  // Refus de la règle avant tout appel réseau (le membre n'est connu qu'après ; un identifiant fictif valide suffit ici).
  const prealable = requetePublication(post, "membre");
  if (!prealable.ok) return prealable;

  const entetes ={ Authorization: `Bearer ${jeton.accessToken}` };
  try {
    const identite = await requeter(URL_IDENTITE, { headers: entetes });
    if (!identite.ok) return { ok: false, erreur: "Identité LinkedIn illisible : reconnectez LinkedIn." };
    const { sub } = (await identite.json()) as { sub?: string };

    const requete = requetePublication(post, sub ?? "");
    if (!requete.ok) return requete;

    const res = await requeter(URL_PARTAGE, {
      method: "POST",
      headers: { ...entetes, "Content-Type": "application/json", "X-Restli-Protocol-Version": "2.0.0" },
      body: JSON.stringify(requete.corps),
    });
    if (!res.ok) return { ok: false, erreur: `LinkedIn a refusé la publication (${res.status}).` };

    const url = urlDuPost(res.headers.get("X-RestLi-Id"));
    await depot.posts.ecrire({ ...post, statut: "publie", publieLe: new Date(maintenant).toISOString(), url: url ?? post.url });
    return { ok: true, url };
  } catch {
    return { ok: false, erreur: "LinkedIn est injoignable, réessayez." };
  }
}
