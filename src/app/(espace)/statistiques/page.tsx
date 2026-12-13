import { Apparition } from "@/components/apparition";
import { TableauStat } from "@/components/tableau-stat";
import { statistiquesReponses } from "@/domaine/statistiques";
import { exigerSession } from "@/lib/serveur";

export const metadata = { title: "Statistiques" };

export default async function Statistiques() {
  const s = await exigerSession();
  const [cands, ents] = await Promise.all([s.depot.candidatures.lister(), s.depot.entreprises.lister()]);
  const stats = statistiquesReponses(cands, ents);
  return (
    <div>
      <Apparition>
        <h1 className="titre-display text-4xl sm:text-5xl">Statistiques</h1>
        <p className="mt-2 text-discret">
          {stats.total.envoyees === 0
            ? "Dès les premiers envois, tu verras ici ce qui fonctionne."
            : `${stats.total.reponses} réponse(s) sur ${stats.total.envoyees} candidature(s) envoyée(s) — ${Math.round(stats.total.taux * 100)} %.`}
        </p>
      </Apparition>
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <TableauStat titre="Par secteur" lignes={stats.parSecteur} />
        <TableauStat titre="Par ville" lignes={stats.parVille} />
        <TableauStat titre="Par canal d'envoi" lignes={stats.parCanal} />
        <TableauStat titre="Par jour d'envoi" lignes={stats.parJour} />
      </div>
    </div>
  );
}
