import type { LigneStat } from "@/domaine/statistiques";

/** Tableau des taux de réponse pour une dimension (secteur, ville, jour d'envoi). */
export function TableauStat({ titre, lignes }: { titre: string; lignes: LigneStat[] }) {
  return (
    <section className="carte p-6">
      <h2 className="titre-display text-2xl">{titre}</h2>
      {lignes.length === 0 ? (
        <p className="mt-3 text-sm text-discret">Aucune candidature envoyée pour l&apos;instant.</p>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs text-discret">
            <tr>
              <th scope="col" className="py-1 font-normal">Valeur</th>
              <th scope="col" className="py-1 text-right font-normal">Envoyées</th>
              <th scope="col" className="py-1 text-right font-normal">Réponses</th>
              <th scope="col" className="py-1 text-right font-normal">Taux</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.cle} className="border-t border-ligne">
                <td className="py-2 capitalize">{l.cle}</td>
                <td className="py-2 text-right font-mono tabular-nums">{l.envoyees}</td>
                <td className="py-2 text-right font-mono tabular-nums">{l.reponses}</td>
                <td className="py-2 text-right font-mono tabular-nums">{`${Math.round(l.taux * 100)} %`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
