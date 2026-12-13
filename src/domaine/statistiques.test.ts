import { describe, expect, it } from "vitest";
import { statistiquesReponses } from "./statistiques";
import type { Candidature, Entreprise, Evenement } from "./types";

const ev = (type: Evenement["type"]): Evenement => ({
  date: "2026-10-14T09:00:00Z",
  type,
  texte: "",
  auteur: "agent",
});

function entreprise(id: string, secteur: string, ville: string): Entreprise {
  return {
    id,
    nom: id,
    ville,
    secteur,
    naf: "",
    effectif: "",
    site: "",
    signal: { texte: "", source: "" },
    angle: "",
    score: 0,
    contacts: [],
    ajouteeLe: "2026-10-01",
  };
}

function candidature(
  id: string,
  entrepriseId: string,
  envoyeeLe: string | null,
  historique: Evenement[] = [],
): Candidature {
  return {
    id,
    entrepriseId,
    contactIndex: 0,
    etape: "envoyee",
    dossier: { cv: "", lettre: "", email: { objet: "", corps: "" }, miniProjet: "" },
    envoyeeLe,
    relances: 0,
    prochaineRelance: null,
    historique,
    majLe: "2026-10-14",
  };
}

const entreprises = [
  entreprise("a", "Restauration", "Lyon"),
  entreprise("b", "Restauration", "Paris"),
  entreprise("c", "Immobilier", "Lyon"),
];

describe("statistiquesReponses", () => {
  const candidatures = [
    candidature("1", "a", "2026-10-12T08:00:00Z", [ev("envoi"), ev("reponse")]), // lundi, répondue
    candidature("2", "b", "2026-10-12T08:00:00Z", [ev("envoi")]), // lundi
    candidature("3", "c", "2026-10-13T08:00:00Z", [ev("envoi"), ev("refus")]), // mardi, un refus est une réponse
    candidature("4", "a", null, [ev("preparation")]), // jamais envoyée : ignorée
  ];
  const stats = statistiquesReponses(candidatures, entreprises);

  it("ignore les candidatures non envoyées", () => {
    expect(stats.total).toEqual({ envoyees: 3, reponses: 2, taux: 2 / 3 });
  });

  it("regroupe par secteur, trié par envois décroissants", () => {
    expect(stats.parSecteur).toEqual([
      { cle: "Restauration", envoyees: 2, reponses: 1, taux: 0.5 },
      { cle: "Immobilier", envoyees: 1, reponses: 1, taux: 1 },
    ]);
  });

  it("regroupe par ville", () => {
    expect(stats.parVille.find((l) => l.cle === "Lyon")).toEqual({
      cle: "Lyon",
      envoyees: 2,
      reponses: 2,
      taux: 1,
    });
  });

  it("regroupe par jour d'envoi dans l'ordre de la semaine", () => {
    expect(stats.parJour.map((l) => l.cle)).toEqual(["lundi", "mardi"]);
    expect(stats.parJour[0]).toEqual({ cle: "lundi", envoyees: 2, reponses: 1, taux: 0.5 });
  });

  it("n'a pas de taux sans envoi", () => {
    expect(statistiquesReponses([], []).total).toEqual({ envoyees: 0, reponses: 0, taux: 0 });
  });

  it("range une entreprise inconnue sous « Inconnu »", () => {
    const s = statistiquesReponses([candidature("9", "zz", "2026-10-12T08:00:00Z")], entreprises);
    expect(s.parSecteur[0].cle).toBe("Inconnu");
  });

  it("regroupe par canal d'envoi, « Inconnu » quand il n'est pas enregistré", () => {
    const avecCanal: Candidature[] = [
      { ...candidature("1", "a", "2026-10-12T08:00:00Z", [ev("envoi"), ev("reponse")]), canal: "email" },
      { ...candidature("2", "b", "2026-10-12T08:00:00Z", [ev("envoi")]), canal: "email" },
      { ...candidature("3", "c", "2026-10-13T08:00:00Z", [ev("envoi")]), canal: "linkedin" },
      candidature("4", "a", "2026-10-13T08:00:00Z", [ev("envoi")]),
    ];
    expect(statistiquesReponses(avecCanal, entreprises).parCanal).toEqual([
      { cle: "E-mail", envoyees: 2, reponses: 1, taux: 0.5 },
      { cle: "Inconnu", envoyees: 1, reponses: 0, taux: 0 },
      { cle: "LinkedIn", envoyees: 1, reponses: 0, taux: 0 },
    ]);
  });
});
