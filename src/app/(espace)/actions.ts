"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { MODELES_PAR_DEFAUT, type LectureModeles } from "@/domaine/modeles";
import { avancer } from "@/domaine/pipeline";
import { CANAUX, ETAPES, type Etape } from "@/domaine/types";
import { envoyer } from "@/lib/courriel";
import { emettre } from "@/lib/jeton";
import { apercuImport, importer, type ResultatImport } from "@/store/importation";
import { enregistrerModeles } from "@/store/modeles";
import { publierPost, type ResultatPublication } from "@/store/publication";
import { revoquerCles, versionCles } from "@/store/reglages";
import { COOKIE, exigerSession, secret } from "@/lib/serveur";

const maintenant = () => new Date().toISOString();

/** Le champ « canal » du formulaire (marquer envoyée à la main) ; une valeur inconnue est ignorée. */
export async function changerEtape(id: string, etape: Etape, note = "", form?: FormData) {
  const s = await exigerSession();
  if (!ETAPES.includes(etape)) throw new Error("Étape inconnue");
  const c = await s.depot.candidatures.lire(id);
  if (!c) throw new Error("Candidature introuvable");
  const saisi = form?.get("canal");
  const canal = CANAUX.find((x) => x === saisi);
  await s.depot.candidatures.ecrire(avancer(c, etape, maintenant(), note, "humain", undefined, canal));
  revalidatePath("/", "layout");
}

export async function noter(id: string, form: FormData) {
  const s = await exigerSession();
  const texte = String(form.get("texte") ?? "").trim();
  if (!texte) return;
  const c = await s.depot.candidatures.lire(id);
  if (!c) throw new Error("Candidature introuvable");
  const t = maintenant();
  await s.depot.candidatures.ecrire({ ...c, historique: [...c.historique, { date: t, type: "note", texte, auteur: "humain" }], majLe: t });
  revalidatePath(`/pipeline/${id}`);
}

/**
 * Envoie l'e-mail de candidature (ou de relance) au contact choisi, CV en
 * pièce jointe, puis fait avancer la candidature. C'est le seul chemin par
 * lequel un message part : il exige une session humaine.
 */
export async function envoyerCandidature(id: string, form: FormData): Promise<{ ok: boolean; message: string }> {
  const s = await exigerSession();
  const c = await s.depot.candidatures.lire(id);
  if (!c) return { ok: false, message: "Candidature introuvable" };
  const relance = c.etape === "envoyee" || c.etape === "relancee";
  if (!relance && c.etape !== "preparee") return { ok: false, message: "Cette candidature n'est pas à envoyer." };
  const a = String(form.get("a") ?? "").trim();
  const objet = String(form.get("objet") ?? "").trim();
  const texte = String(form.get("texte") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a) || !objet || !texte) return { ok: false, message: "Destinataire, objet et message sont requis." };
  // Sans CV adapté, on joint le CV principal de l'espace (fichier « cv-principal.pdf »).
  const cv = relance ? null : await s.depot.fichiers.lire(c.dossier.cv || "cv-principal.pdf");
  let messageId: string;
  try {
    messageId = await envoyer({ a, objet, texte, pieces: cv ? [{ nom: cv.nom, type: cv.type, donnees: Buffer.from(cv.donnees, "base64") }] : [] });
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  await s.depot.candidatures.ecrire(avancer(c, relance ? "relancee" : "envoyee", maintenant(), `${relance ? "Relance" : "Candidature"} envoyée à ${a} — « ${objet} »`, "humain", messageId, "email"));
  revalidatePath("/", "layout");
  return { ok: true, message: relance ? "Relance envoyée." : "Candidature envoyée." };
}

export async function majPost(id: string, texte: string) {
  const s = await exigerSession();
  const p = await s.depot.posts.lire(id);
  if (!p) throw new Error("Post introuvable");
  await s.depot.posts.ecrire({ ...p, texte });
  revalidatePath("/linkedin");
}

/**
 * Publie le post sur LinkedIn (API officielle) avec le jeton de l'espace.
 * Comme l'envoi d'une candidature, ce geste exige une session humaine.
 */
export async function publierSurLinkedin(id: string): Promise<ResultatPublication> {
  const s = await exigerSession();
  const r = await publierPost(s.depot, id, Date.now());
  if (r.ok) revalidatePath("/linkedin");
  return r;
}

export async function statutPost(id: string, statut: "a_publier" | "publie" | "ignore", url?: string) {
  const s = await exigerSession();
  const p = await s.depot.posts.lire(id);
  if (!p) throw new Error("Post introuvable");
  await s.depot.posts.ecrire({ ...p, statut, publieLe: statut === "publie" ? maintenant() : null, url: url || p.url });
  revalidatePath("/", "layout");
}

/** Clé MCP sans expiration, liée à l'espace et à sa version de clés courante. Affichée une seule fois. */
export async function creerCleMcp(): Promise<string> {
  const s = await exigerSession();
  return emettre({ u: "mcp", email: s.email, esp: s.esp, exp: 0, v: await versionCles(s.depot) }, secret());
}

/** Invalide toutes les clés MCP déjà émises pour cet espace. */
export async function revoquerClesMcp(): Promise<void> {
  const s = await exigerSession();
  await revoquerCles(s.depot);
}

/** Enregistre les modèles de relance de l'espace (champs `objet-N` et `corps-N`, un couple par rang). */
export async function enregistrerModelesRelance(form: FormData): Promise<LectureModeles> {
  const s = await exigerSession();
  const saisie = MODELES_PAR_DEFAUT.map((_, i) => ({ objet: form.get(`objet-${i}`), corps: form.get(`corps-${i}`) }));
  const r = await enregistrerModeles(s.depot, saisie);
  if (r.ok) revalidatePath("/integrations");
  return r;
}

async function texteDuFichier(form: FormData): Promise<string | null> {
  const f = form.get("fichier");
  return f instanceof File && f.size > 0 ? f.text() : null;
}

/** Import, étape 1 : valide le fichier et renvoie les volumes, sans rien écrire. */
export async function apercuImportEspace(form: FormData): Promise<ResultatImport> {
  await exigerSession();
  const texte = await texteDuFichier(form);
  return texte === null ? { ok: false, erreur: "Choisissez un fichier de sauvegarde." } : apercuImport(texte);
}

/** Import, étape 2 (après confirmation) : relit le fichier et l'écrit dans l'espace. */
export async function importerEspace(form: FormData): Promise<ResultatImport> {
  const s = await exigerSession();
  const texte = await texteDuFichier(form);
  if (texte === null) return { ok: false, erreur: "Choisissez un fichier de sauvegarde." };
  const r = await importer(s.depot, texte);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function deconnexion() {
  (await cookies()).delete(COOKIE);
  redirect("/");
}

/** Ajoute une entreprise trouvée dans les registres officiels ; les dirigeants deviennent des contacts sourcés. */
export async function ajouterDepuisRegistre(siren: string, form: FormData) {
  const s = await exigerSession();
  const { fiche } = await import("@/lib/officiel");
  const { liensOfficiels, SECTEURS } = await import("@/domaine/officiel");
  const f = await fiche(siren);
  if (!f) throw new Error("Entreprise introuvable dans le registre");
  const source = liensOfficiels(siren)[0].url;
  const secteur = SECTEURS.find((x) => x.naf === f.naf)?.libelle ?? `NAF ${f.naf}`;
  const raison = String(form.get("raison") ?? "").trim();
  const existante = await s.depot.entreprises.lire(siren);
  await s.depot.entreprises.ecrire({
    id: siren,
    nom: f.nom,
    ville: f.ville,
    secteur,
    naf: f.naf,
    effectif: f.effectif,
    ...(f.lat !== null && f.lon !== null ? { lat: f.lat, lon: f.lon } : {}),
    site: existante?.site ?? "",
    signal: { texte: raison || `Repérée dans l'annuaire officiel : ${secteur.toLowerCase()} à ${f.ville}, ${f.effectif.toLowerCase()}.`, source },
    angle: existante?.angle ?? "",
    score: existante?.score ?? Math.min(100, Math.max(0, Number(form.get("score") ?? 50) || 50)),
    contacts: existante?.contacts.length ? existante.contacts : f.dirigeants.filter((d) => d.personne === "physique").map((d) => ({ nom: d.nom, role: d.qualite, email: "", confiance: "" as const, linkedin: "", source })),
    ajouteeLe: existante?.ajouteeLe ?? new Date().toISOString().slice(0, 10),
  });
  revalidatePath("/cibles", "layout");
}

/** Démarre une candidature à la main (sans agent) : un brouillon d'e-mail à compléter avant envoi. */
export async function demarrerCandidature(entrepriseId: string) {
  const s = await exigerSession();
  const e = await s.depot.entreprises.lire(entrepriseId);
  if (!e) throw new Error("Entreprise introuvable");
  if (!(await s.depot.candidatures.lire(entrepriseId))) {
    const { nouvelleCandidature } = await import("@/domaine/pipeline");
    const k = e.contacts[0];
    const corps = `Bonjour${k ? ` ${k.nom}` : ""},\n\n[Pourquoi ${e.nom}, en une phrase concrète.]\n\n[Ce que vous pouvez leur apporter dès les premières semaines.]\n\nPouvons-nous en parler 15 minutes, à votre convenance ?\n\nBien cordialement,\n${process.env.SILLAGE_EXPEDITEUR ?? ""}`;
    await s.depot.candidatures.ecrire(nouvelleCandidature(entrepriseId, { cv: "", lettre: "", email: { objet: "Candidature spontanée — alternance", corps }, miniProjet: "" }, new Date().toISOString(), "humain"));
  }
  redirect(`/pipeline/${entrepriseId}`);
}
