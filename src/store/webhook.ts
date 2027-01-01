import { verifierAdresse, type AdresseWebhook, type FormatWebhook } from "@/domaine/webhook";
import type { Depot } from "./port";

export interface WebhookEspace {
  url: string;
  format: FormatWebhook;
}

/** L'adresse du webhook de l'espace, ou null si aucune n'est enregistrée. */
export async function adresseWebhook(depot: Depot): Promise<WebhookEspace | null> {
  const r = await depot.reglages.lire("webhook");
  return r?.id === "webhook" ? r.webhook : null;
}

/** Vérifie l'adresse puis la conserve ; une adresse refusée n'écrase rien. */
export async function enregistrerWebhook(depot: Depot, saisie: string): Promise<AdresseWebhook> {
  const verif = verifierAdresse(saisie);
  if (verif.ok) await depot.reglages.ecrire({ id: "webhook", webhook: { url: verif.url, format: verif.format } });
  return verif;
}

export async function supprimerWebhook(depot: Depot): Promise<void> {
  await depot.reglages.ecrire({ id: "webhook", webhook: null });
}
