import { Link2 } from "lucide-react";
import type { EtatConnexion } from "@/store/linkedin";

const date = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" }).format(new Date(iso));

/** État de la connexion LinkedIn de l'espace (jamais le jeton) et accès au flux OAuth. */
export function Linkedin({ etat, retour }: { etat: EtatConnexion; retour?: "ok" | "erreur" }) {
  const statut = !etat.expireLe
    ? "Non connecté."
    : etat.connecte
      ? `Connecté jusqu'au ${date(etat.expireLe)}.`
      : `Connexion expirée le ${date(etat.expireLe)}.`;
  return (
    <div className="space-y-3">
      <p className="text-sm">{statut}</p>
      <a
        href="/api/linkedin/connexion"
        className="inline-flex items-center gap-2 rounded-full border border-ligne-forte px-4 py-2 text-sm hover:border-ecume hover:text-ecume"
      >
        <Link2 className="size-4" aria-hidden /> {etat.expireLe ? "Reconnecter" : "Connecter LinkedIn"}
      </a>
      {retour === "ok" && (
        <p role="status" className="text-sm text-balise">
          LinkedIn est connecté.
        </p>
      )}
      {retour === "erreur" && (
        <p role="alert" className="text-sm text-red-400">
          La connexion à LinkedIn a échoué. Réessayez.
        </p>
      )}
    </div>
  );
}
