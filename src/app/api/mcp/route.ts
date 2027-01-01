import { verifier } from "@/lib/jeton";
import { creerLimiteur } from "@/domaine/limite";
import { depot, ipClient, secret } from "@/lib/serveur";
import { contributions } from "@/lib/github";
import { traiter } from "@/mcp/protocole";
import { chercherRecruteurs } from "@/lib/bonneboite";
import { officiel } from "@/lib/officiel";
import { cleMcpValide } from "@/store/reglages";

export const dynamic = "force-dynamic";

// Meilleur effort : compteur en mémoire de l'instance, appliqué avant toute vérification de clé.
const parIp = creerLimiteur({ max: 120, fenetreMs: 60_000 });

/** Point d'entrée MCP (Streamable HTTP, sans état). Authentification : `Authorization: Bearer <clé MCP>`. */
export async function POST(req: Request) {
  const v = parIp.essayer(ipClient(req));
  if (!v.autorise) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32029, message: "Trop de requêtes" } }, { status: 429, headers: { "Retry-After": String(v.reessayerDansS) } });
  }
  const cle = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const c = verifier(cle, "mcp", secret());
  const nonAutorise = () => Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Clé MCP absente, invalide ou révoquée" } }, { status: 401 });
  if (!c) return nonAutorise();
  const d = depot(c.esp);
  if (!(await cleMcpValide(d, c))) return nonAutorise();

  let corps: unknown;
  try {
    corps = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON invalide" } }, { status: 400 });
  }
  const ctx = { depot: d, maintenant: () => new Date().toISOString(), commits: contributions, officiel, recruteurs: chercherRecruteurs };
  const lot = Array.isArray(corps) ? corps : [corps];
  const reponses = (await Promise.all(lot.map((r) => traiter(r, ctx)))).filter((r) => r !== null);
  if (reponses.length === 0) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(corps) ? reponses : reponses[0]);
}

export function GET() {
  return new Response("Sillage MCP : envoyez vos requêtes JSON-RPC en POST.", { status: 405, headers: { Allow: "POST" } });
}
