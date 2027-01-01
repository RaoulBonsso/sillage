/**
 * API La Bonne Boîte (France Travail) : entreprises qui recrutent probablement,
 * même sans offre publiée. Règles pures : composer la requête, lire la réponse.
 * La lecture est tolérante : l'API est externe, rien n'est supposé présent.
 * Chemin, paramètres et champs restent à confirmer par un appel réel : le
 * portail et les API de France Travail étaient suspendus au 2027-01-01
 * (réouverture annoncée le 2027-01-04). Seule l'obtention du jeton est vérifiée.
 */

export const API_BONNE_BOITE = "https://api.francetravail.io/partenaire/labonneboite/v2/recherche";

export interface CriteresBonneBoite {
  /** Codes ROME du métier visé (ex. M1805, études et développement informatique). */
  romes: readonly string[];
  lat: number;
  lon: number;
  rayonKm?: number;
  page?: number;
}

export interface Candidat {
  siren: string;
  siret: string;
  nom: string;
  naf: string;
  libelleNaf: string;
  ville: string;
  lat: number | null;
  lon: number | null;
}

const RAYON_DEFAUT = 20;
const RAYON_MAX = 200;

/** SIRET (14 chiffres, espaces tolérés) → SIREN (9 premiers chiffres), sinon null. */
export function sirenDuSiret(siret: unknown): string | null {
  const chiffres = String(siret ?? "").replace(/\s/g, "");
  return /^\d{14}$/.test(chiffres) ? chiffres.slice(0, 9) : null;
}

export function urlBonneBoite(c: CriteresBonneBoite): string {
  if (!c.romes.length || !c.romes.every((r) => /^[A-N]\d{4}$/.test(r))) throw new Error("Code ROME invalide : une lettre puis quatre chiffres (ex. M1805).");
  if (!Number.isFinite(c.lat) || !Number.isFinite(c.lon) || Math.abs(c.lat) > 90 || Math.abs(c.lon) > 180) throw new Error("Coordonnées invalides.");
  const rayon = c.rayonKm ?? RAYON_DEFAUT;
  if (!Number.isFinite(rayon) || rayon < 1 || rayon > RAYON_MAX) throw new Error(`Rayon invalide : entre 1 et ${RAYON_MAX} km.`);
  const page = c.page ?? 1;
  if (!Number.isInteger(page) || page < 1) throw new Error("Page invalide : un entier à partir de 1.");
  const u = new URL(API_BONNE_BOITE);
  u.searchParams.set("rome_codes", c.romes.join(","));
  u.searchParams.set("latitude", String(c.lat));
  u.searchParams.set("longitude", String(c.lon));
  u.searchParams.set("distance", String(rayon));
  u.searchParams.set("page", String(page));
  return u.toString();
}

const texte = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const titre = (s: string) => s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());

/** Réponse brute → candidats, un par SIREN (premier établissement rencontré), sans SIRET valide écarté. */
export function lireCandidats(reponse: unknown): Candidat[] {
  const r = reponse as { items?: unknown; companies?: unknown } | null;
  const items = r?.items ?? r?.companies;
  if (!Array.isArray(items)) return [];
  const vus = new Set<string>();
  const candidats: Candidat[] = [];
  for (const e of items as Record<string, unknown>[]) {
    const siren = sirenDuSiret(e?.siret);
    if (!siren || vus.has(siren)) continue;
    vus.add(siren);
    candidats.push({
      siren,
      siret: String(e.siret).replace(/\s/g, ""),
      nom: texte(e.name),
      naf: texte(e.naf),
      libelleNaf: texte(e.naf_label) || texte(e.naf_text),
      ville: titre(texte(e.city)),
      lat: nombre(e.latitude),
      lon: nombre(e.longitude),
    });
  }
  return candidats;
}
