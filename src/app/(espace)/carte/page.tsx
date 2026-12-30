import Link from "next/link";
import { Apparition } from "@/components/apparition";
import { VUE, rayonPoint, regrouperParVille } from "@/domaine/carte";
import { exigerSession } from "@/lib/serveur";

export const metadata = { title: "Carte" };

const lien = (ville: string) => `/cibles?ville=${encodeURIComponent(ville)}`;

export default async function Carte() {
  const s = await exigerSession();
  const ents = await s.depot.entreprises.lister();
  const carte = regrouperParVille(ents);
  const ecartees = carte.sansCoordonnees + carte.horsCarte;

  return (
    <div>
      <Apparition>
        <h1 className="titre-display text-4xl sm:text-5xl">Carte</h1>
        <p className="mt-2 text-discret">
          {carte.villes.length === 0
            ? "Aucune cible localisée. Les entreprises ajoutées depuis les registres officiels apparaissent ici."
            : `${carte.villes.length} ville(s), un point par ville — plus il est grand, plus il y a de cibles.`}
          {ecartees > 0 && ` ${ecartees} cible(s) non représentée(s) (coordonnées absentes ou hors métropole).`}
        </p>
      </Apparition>
      {carte.villes.length > 0 && (
        <div className="mt-8 grid gap-4 lg:grid-cols-[2fr_1fr]">
          <section className="carte p-4">
            <svg viewBox={`0 0 ${VUE.largeur} ${VUE.hauteur}`} role="img" aria-label="Carte de France des villes ciblées" className="mx-auto h-auto max-h-[70vh] w-full">
              <rect width={VUE.largeur} height={VUE.hauteur} rx="12" className="fill-surface-2" opacity="0.4" />
              {carte.villes.map((v) => (
                <Link key={v.ville} href={lien(v.ville)}>
                  <circle cx={v.x} cy={v.y} r={rayonPoint(v.effectif)} className="cursor-pointer fill-ecume stroke-fond" fillOpacity="0.7" strokeWidth="1.5">
                    <title>{`${v.ville} — ${v.effectif} cible(s)`}</title>
                  </circle>
                </Link>
              ))}
            </svg>
          </section>
          <section className="carte p-6">
            <h2 className="titre-display text-2xl">Par ville</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {carte.villes.map((v) => (
                <li key={v.ville} className="flex justify-between gap-3">
                  <Link href={lien(v.ville)} className="truncate hover:text-ecume">{v.ville}</Link>
                  <span className="text-discret">{v.effectif}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
