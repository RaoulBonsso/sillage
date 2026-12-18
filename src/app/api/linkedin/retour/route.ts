import { verifier } from "@/lib/jeton";
import { depot, secret, session } from "@/lib/serveur";
import { corpsEchange, jetonConserve, retourAutorisation, type ReponseJeton } from "@/domaine/linkedin-oauth";
import { conserverJeton } from "@/store/linkedin";

const URL_JETON = "https://www.linkedin.com/oauth/v2/accessToken";

/**
 * Retour de LinkedIn : contrôle de l'état signé (même espace que la session), échange du code,
 * validation du jeton, conservation dans les réglages de l'espace (hors sauvegarde).
 */
export async function GET(req: Request) {
  const racine = new URL(req.url);
  const vers = (chemin: string) => Response.redirect(new URL(chemin, racine), 303);
  const echec = () => vers("/integrations?erreur=linkedin");

  const s = await session();
  if (!s) return vers("/connexion");

  const retour = retourAutorisation(racine.searchParams);
  if (!retour.ok) return echec();
  const etat = verifier(retour.state, "oauth", secret());
  if (!etat || etat.esp !== s.esp || etat.email !== s.email) return echec();

  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  if (!clientId || !clientSecret) return echec();

  try {
    const res = await fetch(URL_JETON, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: corpsEchange({
        code: retour.code,
        clientId,
        clientSecret,
        redirectUri: new URL("/api/linkedin/retour", racine).toString(),
      }),
    });
    if (!res.ok) return echec();
    const jeton = jetonConserve((await res.json()) as ReponseJeton, Date.now());
    if (!jeton.ok) return echec();
    await conserverJeton(depot(s.esp), jeton.jeton);
  } catch {
    return echec();
  }
  return vers("/integrations?linkedin=ok");
}
