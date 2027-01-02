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

/**
 * Vrai si l'adresse IP (v4 ou v6) n'est pas routable publiquement : boucle locale,
 * réseaux privés, lien local (dont les métadonnées cloud 169.254.169.254), multicast…
 * Une adresse illisible est refusée par prudence.
 */
export function estAdressePrivee(ip: string): boolean {
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b, c] = [Number(v4[1]), Number(v4[2]), Number(v4[3])];
    if (v4.slice(1).some((n) => Number(n) > 255)) return true;
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v6 = ip.toLowerCase();
  if (!v6.includes(":") || !/^[0-9a-f:.]+$/.test(v6)) return true;
  const mappee = v6.match(/^::ffff:(.+)$/);
  if (mappee) {
    const reste = mappee[1];
    if (reste.includes(".")) return estAdressePrivee(reste);
    const h = reste.split(":");
    if (h.length !== 2) return true;
    const [x, y] = h.map((p) => parseInt(p, 16));
    return estAdressePrivee(`${x >> 8}.${x & 255}.${y >> 8}.${y & 255}`);
  }
  if (v6 === "::" || v6 === "::1") return true;
  const premier = parseInt(v6.split(":")[0] || "0", 16);
  return (premier & 0xfe00) === 0xfc00 || (premier & 0xffc0) === 0xfe80 || (premier & 0xff00) === 0xff00;
}
