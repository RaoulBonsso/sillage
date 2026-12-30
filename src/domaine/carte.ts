/**
 * Carte des cibles : règles pures, sans rien savoir du rendu.
 * Les coordonnées viennent du siège Sirene ; on les projette dans une vue SVG de la
 * France métropolitaine (Corse comprise) et on regroupe les cibles par ville.
 */

/** Emprise de la France métropolitaine, en degrés. */
const EMPRISE = { latMin: 41.2, latMax: 51.2, lonMin: -5.2, lonMax: 9.7 } as const;

/** Projection équirectangulaire corrigée à la latitude centrale : suffisante à l'échelle d'un pays. */
const ECHELLE = 60; // unités de vue par degré de latitude
const COS_CENTRE = Math.cos((((EMPRISE.latMin + EMPRISE.latMax) / 2) * Math.PI) / 180);

export const VUE = {
  largeur: Math.round((EMPRISE.lonMax - EMPRISE.lonMin) * COS_CENTRE * ECHELLE),
  hauteur: Math.round((EMPRISE.latMax - EMPRISE.latMin) * ECHELLE),
} as const;

export interface PointCarte {
  x: number;
  y: number;
}

/** Position dans la vue, ou `null` si la coordonnée est invalide ou hors de la métropole. */
export function projeter(lat: number, lon: number): PointCarte | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < EMPRISE.latMin || lat > EMPRISE.latMax || lon < EMPRISE.lonMin || lon > EMPRISE.lonMax) return null;
  return {
    x: (lon - EMPRISE.lonMin) * COS_CENTRE * ECHELLE,
    y: (EMPRISE.latMax - lat) * ECHELLE,
  };
}

/** Rayon du point d'une ville : l'aire suit le nombre de cibles (racine), borné pour rester lisible. */
export function rayonPoint(effectif: number): number {
  return Math.min(24, 5 * Math.sqrt(Math.max(1, effectif)));
}

export interface CibleLocalisable {
  id: string;
  nom: string;
  ville: string;
  lat?: number;
  lon?: number;
}

export interface VilleCarte extends PointCarte {
  ville: string;
  lat: number;
  lon: number;
  effectif: number;
  noms: string[];
}

export interface Carte {
  villes: VilleCarte[];
  /** Cibles dont les coordonnées ne sont pas connues. */
  sansCoordonnees: number;
  /** Cibles localisées hors de la métropole (non représentées). */
  horsCarte: number;
}

const cle = (ville: string) =>
  ville.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();

export function regrouperParVille(cibles: readonly CibleLocalisable[]): Carte {
  const groupes = new Map<string, { ville: string; lats: number[]; lons: number[]; noms: string[] }>();
  let sansCoordonnees = 0;
  let horsCarte = 0;

  for (const c of cibles) {
    if (c.lat === undefined || c.lon === undefined || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) {
      sansCoordonnees++;
      continue;
    }
    if (!projeter(c.lat, c.lon)) {
      horsCarte++;
      continue;
    }
    const k = cle(c.ville);
    const g = groupes.get(k) ?? { ville: c.ville.trim().replace(/\s+/g, " ") || "Inconnue", lats: [], lons: [], noms: [] };
    g.lats.push(c.lat);
    g.lons.push(c.lon);
    g.noms.push(c.nom);
    groupes.set(k, g);
  }

  const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const villes = [...groupes.values()].map((g): VilleCarte => {
    const lat = moyenne(g.lats);
    const lon = moyenne(g.lons);
    return { ville: g.ville, lat, lon, ...projeter(lat, lon)!, effectif: g.noms.length, noms: g.noms };
  });
  villes.sort((a, b) => b.effectif - a.effectif || a.ville.localeCompare(b.ville, "fr"));

  return { villes, sansCoordonnees, horsCarte };
}
