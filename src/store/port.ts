import type { JetonLinkedin } from "@/domaine/linkedin-oauth";
import type { ModeleEmail } from "@/domaine/modeles";
import type { Candidature, Entreprise, Post, Rapport } from "@/domaine/types";

/** Une collection de documents identifiés, propre à un espace de travail. */
export interface Collection<T extends { id: string }> {
  lister(): Promise<T[]>;
  lire(id: string): Promise<T | null>;
  ecrire(doc: T): Promise<void>;
}

/**
 * Le port de persistance. L'application ne connaît que cette interface ;
 * Firestore et la mémoire en sont deux adaptateurs interchangeables.
 */
export interface Fichier {
  id: string;
  nom: string;
  type: string;
  donnees: string; // base64 — un CV PDF tient largement sous la limite de 1 Mo d'un document
}

/**
 * Réglages d'un espace, un document par sujet : `cles` (version courante des
 * clés MCP), `modeles` (modèles de relance personnalisés) et `linkedin` (jeton
 * de publication, null une fois oublié). Le jeton n'entre jamais dans la sauvegarde.
 */
export type Reglages =
  | { id: "cles"; version: number }
  | { id: "modeles"; modeles: ModeleEmail[] }
  | { id: "linkedin"; jeton: JetonLinkedin | null };

export interface Depot {
  entreprises: Collection<Entreprise>;
  candidatures: Collection<Candidature>;
  posts: Collection<Post>;
  rapports: Collection<Rapport & { id: string }>;
  fichiers: Collection<Fichier>;
  reglages: Collection<Reglages>;
}

export type NomCollection = keyof Depot;
export const COLLECTIONS: NomCollection[] = ["entreprises", "candidatures", "posts", "rapports"];
