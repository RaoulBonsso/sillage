/**
 * Webhooks sortants : prévenir n8n ou Slack quand une candidature change d'étape.
 * Règles pures : adresse acceptable et message envoyé. L'adresse vient de
 * l'utilisateur et c'est le serveur qui l'appelle : seuls les noms de domaine
 * publics en https passent, jamais une adresse IP ni un nom interne.
 */
import { LIBELLES } from "./pipeline";
import type { Etape } from "./types";

export type FormatWebhook = "json" | "slack";
export type AdresseWebhook = { ok: true; url: string; format: FormatWebhook } | { ok: false; erreur: string };

export interface ChangementEtape {
  entreprise: string;
  de: Etape;
  vers: Etape;
  le: string; // ISO 8601
}

const SUFFIXES_INTERNES = /\.(localhost|local|internal|intranet|lan|home|arpa)$/;

export function verifierAdresse(saisie: string): AdresseWebhook {
  let u: URL;
  try {
    u = new URL(saisie.trim());
  } catch {
    return { ok: false, erreur: "Adresse illisible : collez l'adresse complète, qui commence par https://." };
  }
  if (u.protocol !== "https:") return { ok: false, erreur: "L'adresse doit commencer par https://." };
  if (u.username || u.password) return { ok: false, erreur: "L'adresse ne doit pas contenir d'identifiant ni de mot de passe." };
  // `URL` ramène déjà 2130706433 ou 0x7f.1 à 127.0.0.1 : il suffit de refuser toute adresse IP.
  const hote = u.hostname.replace(/\.$/, "");
  const ip = hote.startsWith("[") || /^[\d.]+$/.test(hote);
  if (ip || !hote.includes(".") || SUFFIXES_INTERNES.test(hote)) return { ok: false, erreur: "L'adresse doit être un nom de domaine public." };
  return { ok: true, url: u.toString(), format: hote === "hooks.slack.com" ? "slack" : "json" };
}

const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function messageEtape(c: ChangementEtape, format: FormatWebhook) {
  if (format === "slack") return { text: `*${echapper(c.entreprise)}* : ${LIBELLES[c.de]} → ${LIBELLES[c.vers]}` };
  return { type: "candidature.etape" as const, entreprise: c.entreprise, de: c.de, vers: c.vers, le: c.le };
}
