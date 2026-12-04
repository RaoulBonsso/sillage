import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TableauStat } from "./tableau-stat";

const lignes = [
  { cle: "Restauration", envoyees: 4, reponses: 1, taux: 0.25 },
  { cle: "Santé", envoyees: 3, reponses: 3, taux: 1 },
];

describe("TableauStat", () => {
  it("affiche le titre et une ligne par valeur avec envois, réponses et taux", () => {
    render(<TableauStat titre="Par secteur" lignes={lignes} />);
    expect(screen.getByRole("heading", { name: "Par secteur" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Restauration" })).toBeInTheDocument();
    expect(screen.getByText("25 %")).toBeInTheDocument();
    expect(screen.getByText("100 %")).toBeInTheDocument();
  });

  it("indique l'absence de données quand il n'y a aucune ligne", () => {
    render(<TableauStat titre="Par ville" lignes={[]} />);
    expect(screen.getByText("Aucune candidature envoyée pour l'instant.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
