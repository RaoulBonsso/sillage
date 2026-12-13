import { LIBELLES_CANAUX, type Candidature, type Entreprise, type TypeEvenement } from "./types";

/** Un retour de l'entreprise, quel qu'il soit (même un refus) : la candidature a reçu une réponse. */
const TYPES_REPONSE: readonly TypeEvenement[] = ["reponse", "entretien", "offre", "signature", "refus"];

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;
const ORDRE_SEMAINE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export interface LigneStat {
  cle: string;
  envoyees: number;
  reponses: number;
  /** Part des candidatures envoyées qui ont reçu une réponse (0 à 1). */
  taux: number;
}

export interface StatistiquesReponses {
  total: Omit<LigneStat, "cle">;
  parSecteur: LigneStat[];
  parVille: LigneStat[];
  parJour: LigneStat[];
  parCanal: LigneStat[];
}

const taux = (reponses: number, envoyees: number) => (envoyees === 0 ? 0 : reponses / envoyees);

function regrouper(
  items: { cle: string; repondue: boolean }[],
  tri: (a: LigneStat, b: LigneStat) => number,
): LigneStat[] {
  const groupes = new Map<string, { envoyees: number; reponses: number }>();
  for (const { cle, repondue } of items) {
    const g = groupes.get(cle) ?? { envoyees: 0, reponses: 0 };
    g.envoyees += 1;
    if (repondue) g.reponses += 1;
    groupes.set(cle, g);
  }
  return [...groupes.entries()]
    .map(([cle, g]) => ({ cle, ...g, taux: taux(g.reponses, g.envoyees) }))
    .sort(tri);
}

const parEnvoisPuisNom = (a: LigneStat, b: LigneStat) => b.envoyees - a.envoyees || a.cle.localeCompare(b.cle, "fr");
const parSemaine = (a: LigneStat, b: LigneStat) => ORDRE_SEMAINE.indexOf(a.cle) - ORDRE_SEMAINE.indexOf(b.cle);

/** Taux de réponse des candidatures envoyées, par secteur, ville, canal et jour d'envoi (UTC). */
export function statistiquesReponses(candidatures: Candidature[], entreprises: Entreprise[]): StatistiquesReponses {
  const parId = new Map(entreprises.map((e) => [e.id, e]));
  const envoyees = candidatures.filter((c) => c.envoyeeLe !== null);
  const lignes = envoyees.map((c) => {
    const e = parId.get(c.entrepriseId);
    return {
      secteur: e?.secteur || "Inconnu",
      ville: e?.ville || "Inconnu",
      canal: c.canal ? LIBELLES_CANAUX[c.canal] : "Inconnu",
      jour: JOURS[new Date(c.envoyeeLe as string).getUTCDay()],
      repondue: c.historique.some((h) => TYPES_REPONSE.includes(h.type)),
    };
  });
  const reponses = lignes.filter((l) => l.repondue).length;

  return {
    total: { envoyees: lignes.length, reponses, taux: taux(reponses, lignes.length) },
    parSecteur: regrouper(lignes.map((l) => ({ cle: l.secteur, repondue: l.repondue })), parEnvoisPuisNom),
    parVille: regrouper(lignes.map((l) => ({ cle: l.ville, repondue: l.repondue })), parEnvoisPuisNom),
    parCanal: regrouper(lignes.map((l) => ({ cle: l.canal, repondue: l.repondue })), parEnvoisPuisNom),
    parJour: regrouper(lignes.map((l) => ({ cle: l.jour, repondue: l.repondue })), parSemaine),
  };
}
