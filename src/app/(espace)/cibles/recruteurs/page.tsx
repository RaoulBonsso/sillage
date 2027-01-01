import Link from "next/link";
import { ArrowLeft, ExternalLink, Radar } from "lucide-react";
import { Apparition } from "@/components/apparition";
import type { Candidat } from "@/domaine/bonneboite";
import { METIERS, trouverVille, VILLES } from "@/domaine/lieux";
import { liensOfficiels } from "@/domaine/officiel";
import { chercherRecruteurs } from "@/lib/bonneboite";
import { exigerSession } from "@/lib/serveur";
import { Ajout } from "../registres/ajout";

export const metadata = { title: "Entreprises qui recrutent" };

const RAYONS = [10, 20, 30, 50, 100];

export default async function Recruteurs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const s = await exigerSession();
  const page = Math.max(1, Math.trunc(Number(p.page)) || 1);
  const rayonKm = RAYONS.find((r) => String(r) === p.rayon) ?? 20;
  const rome = METIERS.find((m) => m.rome === p.rome)?.rome ?? METIERS[0].rome;
  const ville = trouverVille(p.ville ?? "");
  let candidats: Candidat[] | null = null;
  let erreur = p.ville && !ville ? "Ville inconnue : choisissez-en une dans la liste." : "";
  if (ville) {
    try {
      candidats = await chercherRecruteurs({ romes: [rome], lat: ville.lat, lon: ville.lon, rayonKm, page });
    } catch (e) {
      erreur = (e as Error).message;
    }
  }
  const deja = new Set((await s.depot.entreprises.lister()).map((e) => e.id));
  const lien = (n: number) => `/cibles/recruteurs?${new URLSearchParams({ ville: ville?.nom ?? "", rome, rayon: String(rayonKm), page: String(n) })}`;
  const champ = "min-w-0 rounded-xl border border-ligne-forte bg-surface px-3 py-2.5 text-sm outline-none focus:border-ecume";

  return (
    <div>
      <Link href="/cibles" className="inline-flex items-center gap-1.5 text-sm text-discret hover:text-texte">
        <ArrowLeft className="size-4" aria-hidden /> Cibles
      </Link>
      <Apparition>
        <h1 className="titre-display mt-3 text-4xl sm:text-5xl">Entreprises qui recrutent</h1>
        <p className="mt-2 max-w-2xl text-discret">
          Celles qui embaucheront probablement dans les mois à venir, même sans offre publiée : le bon moment pour une candidature spontanée. Source :{" "}
          <a className="text-ecume hover:underline" href="https://labonneboite.francetravail.fr" target="_blank" rel="noreferrer">La Bonne Boîte</a>, France Travail.
        </p>
      </Apparition>

      <form className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]" role="search">
        <label className="sr-only" htmlFor="rome">Métier</label>
        <select id="rome" name="rome" defaultValue={rome} className={champ}>
          {METIERS.map((m) => <option key={m.rome} value={m.rome}>{m.libelle}</option>)}
        </select>
        <label className="sr-only" htmlFor="ville">Ville</label>
        <select id="ville" name="ville" defaultValue={ville?.nom ?? "Nantes"} className={champ}>
          {VILLES.map((v) => <option key={v.nom}>{v.nom}</option>)}
        </select>
        <label className="sr-only" htmlFor="rayon">Rayon</label>
        <select id="rayon" name="rayon" defaultValue={rayonKm} className={champ}>
          {RAYONS.map((r) => <option key={r} value={r}>{r} km autour</option>)}
        </select>
        <button className="rounded-xl bg-texte px-5 py-2.5 text-sm font-medium text-fond hover:bg-ecume">Chercher</button>
      </form>

      {erreur && <p role="alert" className="mt-6 rounded-xl bg-balise-doux px-4 py-3 text-sm text-balise">{erreur}</p>}
      {!candidats && !erreur && (
        <p className="mt-10 flex items-center justify-center gap-2 text-center text-discret">
          <Radar className="size-4 shrink-0" aria-hidden /> Choisissez un métier et une ville.
        </p>
      )}
      {candidats?.length === 0 && <p className="mt-10 text-center text-discret">Aucune entreprise trouvée. Essayez un rayon plus large ou un autre métier.</p>}

      {candidats && candidats.length > 0 && (
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {candidats.map((c, i) => (
              <Apparition key={c.siren} delai={Math.min(i, 8) * 0.03}>
                <li className="carte flex h-full flex-col p-5">
                  <h2 className="font-medium leading-snug">{c.nom || `SIREN ${c.siren}`}</h2>
                  <p className="mt-1 text-xs text-discret">{[c.ville, c.libelleNaf || c.naf].filter(Boolean).join(" · ")}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
                    <Ajout siren={c.siren} deja={deja.has(c.siren)} />
                    {liensOfficiels(c.siren).slice(0, 1).map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-discret hover:text-ecume">
                        {l.titre} <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ))}
                  </div>
                </li>
              </Apparition>
            ))}
          </ul>
      )}
      {candidats && (
        <nav aria-label="Pages" className="mt-6 flex justify-between text-sm">
          {page > 1 ? <Link href={lien(page - 1)} className="text-ecume hover:underline">← Précédente</Link> : <span />}
          {candidats.length > 0 && <Link href={lien(page + 1)} className="text-ecume hover:underline">Suivante →</Link>}
        </nav>
      )}
    </div>
  );
}
