/** Ressources MCP : le journal quotidien des agents, lisible sans appeler d'outil. */
import type { Depot } from "@/store/port";

const PREFIXE = "sillage://journal/";
/** Nombre de journaux listés ; les plus anciens restent lisibles par leur adresse. */
const LISTES = 30;

export const MODELES_RESSOURCES = [
  { uriTemplate: `${PREFIXE}{date}`, name: "Journal du jour", description: "Rapport quotidien des agents, à la date AAAA-MM-JJ.", mimeType: "text/markdown" },
];

export async function listerRessources(depot: Depot) {
  const rapports = await depot.rapports.lister();
  return rapports
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, LISTES)
    .map((r) => ({ uri: PREFIXE + r.date, name: `Journal du ${r.date}`, mimeType: "text/markdown" }));
}

/** Contenu d'une ressource, ou null si l'adresse ne correspond à rien. */
export async function lireRessource(uri: string, depot: Depot) {
  const date = uri.startsWith(PREFIXE) ? uri.slice(PREFIXE.length) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const r = await depot.rapports.lire(date);
  return r && { uri, mimeType: "text/markdown", text: r.resume };
}
