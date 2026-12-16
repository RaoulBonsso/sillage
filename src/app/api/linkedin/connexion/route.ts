import { emettre } from "@/lib/jeton";
import { secret, session } from "@/lib/serveur";
import { urlAutorisation } from "@/domaine/linkedin-oauth";

const VALIDITE_ETAT_S = 600;

/** Envoie l'utilisateur connecté vers LinkedIn ; l'état signé (lié à son espace) sera contrôlé au retour. */
export async function GET(req: Request) {
  const racine = new URL(req.url);
  const s = await session();
  if (!s) return Response.redirect(new URL("/connexion", racine), 303);
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  if (!clientId) return Response.redirect(new URL("/integrations?erreur=linkedin", racine), 303);
  const state = emettre({ u: "oauth", email: s.email, esp: s.esp, exp: Math.floor(Date.now() / 1000) + VALIDITE_ETAT_S }, secret());
  const redirectUri = new URL("/api/linkedin/retour", racine).toString();
  return Response.redirect(urlAutorisation({ clientId, redirectUri, state }), 303);
}
