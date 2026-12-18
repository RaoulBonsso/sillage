import { jetonValide, type JetonLinkedin } from "@/domaine/linkedin-oauth";
import type { Depot } from "./port";

/** Ce que l'interface peut savoir de la connexion : jamais le jeton lui-même. */
export type EtatConnexion = { connecte: boolean; expireLe?: string };

async function jetonEnregistre(depot: Depot): Promise<JetonLinkedin | null> {
  const r = await depot.reglages.lire("linkedin");
  return r?.id === "linkedin" ? r.jeton : null;
}

/** Remplace le jeton de l'espace (réglage hors sauvegarde). */
export async function conserverJeton(depot: Depot, jeton: JetonLinkedin): Promise<void> {
  await depot.reglages.ecrire({ id: "linkedin", jeton });
}

/** Oublie le jeton : l'espace n'est plus connecté à LinkedIn. */
export async function oublierJeton(depot: Depot): Promise<void> {
  await depot.reglages.ecrire({ id: "linkedin", jeton: null });
}

/** Le jeton de l'espace s'il est encore valable, sinon null. */
export async function jetonActif(depot: Depot, maintenant: number): Promise<JetonLinkedin | null> {
  const jeton = await jetonEnregistre(depot);
  return jeton && jetonValide(jeton, maintenant) ? jeton : null;
}

export async function etatConnexion(depot: Depot, maintenant: number): Promise<EtatConnexion> {
  const jeton = await jetonEnregistre(depot);
  if (!jeton) return { connecte: false };
  return { connecte: jetonValide(jeton, maintenant), expireLe: jeton.expireLe };
}
