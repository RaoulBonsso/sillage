import { lookup } from "node:dns/promises";
import { estAdressePrivee, messageEtape, type ChangementEtape } from "@/domaine/webhook";
import type { Depot } from "./port";
import { adresseWebhook } from "./webhook";

export type ResultatEnvoi = { ok: true } | { ok: false; erreur: string };

interface Options {
  requeter?: (url: string, init: RequestInit) => Promise<Response>;
  resoudre?: (hote: string) => Promise<string[]>;
  delaiMs?: number;
}

const resoudreDns = async (hote: string) => (await lookup(hote, { all: true })).map((a) => a.address);

/**
 * Prévient le webhook de l'espace d'un changement d'étape. Ne lève jamais : le
 * changement d'étape ne doit pas dépendre d'un service tiers. Les redirections
 * ne sont pas suivies, le délai est borné, et un domaine dont une des adresses
 * est privée est refusé (le nom vérifié à l'enregistrement peut avoir changé).
 * L'adresse n'apparaît jamais dans l'erreur : elle contient souvent un secret.
 */
export async function envoyerWebhook(depot: Depot, changement: ChangementEtape, { requeter = fetch, resoudre = resoudreDns, delaiMs = 5_000 }: Options = {}): Promise<ResultatEnvoi> {
  try {
    const webhook = await adresseWebhook(depot);
    if (!webhook) return { ok: false, erreur: "Aucun webhook enregistré." };
    let adresses: string[];
    try {
      adresses = await resoudre(new URL(webhook.url).hostname);
    } catch {
      return { ok: false, erreur: "Le domaine du webhook ne se résout pas." };
    }
    if (adresses.length === 0 || adresses.some(estAdressePrivee)) return { ok: false, erreur: "Le domaine du webhook ne pointe pas vers une adresse publique." };
    const r = await requeter(webhook.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(messageEtape(changement, webhook.format)),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(delaiMs),
    });
    if (!r.ok) return { ok: false, erreur: `Le webhook a répondu ${r.status}.` };
    return { ok: true };
  } catch {
    return { ok: false, erreur: "Le webhook est injoignable." };
  }
}
