import { lireModeles, modeleDeRelance, MODELES_PAR_DEFAUT, remplirModele, type LectureModeles, type ModeleEmail } from "@/domaine/modeles";
import type { Depot } from "./port";

/** Les modèles de relance personnalisés de l'espace, ou null s'il n'en a pas enregistré. */
export async function modelesEnregistres(depot: Depot): Promise<ModeleEmail[] | null> {
  const r = await depot.reglages.lire("modeles");
  return r?.id === "modeles" ? r.modeles : null;
}

/** Les modèles à utiliser : ceux de l'espace, sinon ceux par défaut. */
export async function modelesDeLEspace(depot: Depot): Promise<readonly ModeleEmail[]> {
  return (await modelesEnregistres(depot)) ?? MODELES_PAR_DEFAUT;
}

/** La relance à proposer pour une candidature : modèle de l'étape (celui de l'espace, sinon par défaut), variables remplies. */
export async function relancePreparee(
  depot: Depot,
  c: { relancesEnvoyees: number; contact: string; entreprise?: string; objetCandidature: string; signature: string },
): Promise<ModeleEmail> {
  const modele = modeleDeRelance(c.relancesEnvoyees, await modelesDeLEspace(depot));
  return remplirModele(modele, { contact: c.contact, entreprise: c.entreprise ?? "", objet: c.objetCandidature, signature: c.signature });
}

/** Valide puis enregistre ; un jeu invalide n'écrit rien. */
export async function enregistrerModeles(depot: Depot, valeur: unknown): Promise<LectureModeles> {
  const l = lireModeles(valeur);
  if (l.ok) await depot.reglages.ecrire({ id: "modeles", modeles: l.modeles });
  return l;
}
