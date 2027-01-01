/** Repères de recherche : grandes villes (centre) et métiers ROME proposés d'office. */

export interface Ville {
  nom: string;
  lat: number;
  lon: number;
}

export const VILLES: readonly Ville[] = [
  { nom: "Angers", lat: 47.478, lon: -0.563 },
  { nom: "Bordeaux", lat: 44.838, lon: -0.579 },
  { nom: "Brest", lat: 48.39, lon: -4.486 },
  { nom: "Clermont-Ferrand", lat: 45.777, lon: 3.087 },
  { nom: "Dijon", lat: 47.322, lon: 5.041 },
  { nom: "Grenoble", lat: 45.188, lon: 5.724 },
  { nom: "Le Mans", lat: 48.006, lon: 0.199 },
  { nom: "Lille", lat: 50.629, lon: 3.057 },
  { nom: "Lyon", lat: 45.764, lon: 4.836 },
  { nom: "Marseille", lat: 43.296, lon: 5.37 },
  { nom: "Montpellier", lat: 43.611, lon: 3.877 },
  { nom: "Nantes", lat: 47.218, lon: -1.553 },
  { nom: "Nice", lat: 43.71, lon: 7.262 },
  { nom: "Orléans", lat: 47.903, lon: 1.909 },
  { nom: "Paris", lat: 48.857, lon: 2.352 },
  { nom: "Reims", lat: 49.258, lon: 4.032 },
  { nom: "Rennes", lat: 48.117, lon: -1.678 },
  { nom: "Rouen", lat: 49.443, lon: 1.099 },
  { nom: "Saint-Étienne", lat: 45.44, lon: 4.387 },
  { nom: "Saint-Nazaire", lat: 47.274, lon: -2.214 },
  { nom: "Strasbourg", lat: 48.573, lon: 7.752 },
  { nom: "Toulouse", lat: 43.605, lon: 1.444 },
  { nom: "Tours", lat: 47.394, lon: 0.685 },
  { nom: "Vannes", lat: 47.658, lon: -2.76 },
];

/** Libellés du répertoire ROME (France Travail), famille M18 « Systèmes d'information ». */
export const METIERS = [
  { rome: "M1805", libelle: "Études et développement informatique" },
  { rome: "M1810", libelle: "Production et exploitation de systèmes d'information" },
  { rome: "M1801", libelle: "Administration de systèmes d'information" },
  { rome: "M1802", libelle: "Expertise et support en systèmes d'information" },
  { rome: "M1806", libelle: "Conseil et maîtrise d'ouvrage en systèmes d'information" },
] as const;

const cle = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s-]+/g, " ").trim();

export function trouverVille(nom: string): Ville | null {
  const c = cle(nom);
  return VILLES.find((v) => cle(v.nom) === c) ?? null;
}
