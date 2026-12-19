import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Linkedin } from "./linkedin";

const lien = () => screen.getByRole("link");

describe("Linkedin (état de la connexion)", () => {
  it("propose de connecter un espace sans jeton", () => {
    render(<Linkedin etat={{ connecte: false }} />);
    expect(screen.getByText(/non connecté/i)).toBeInTheDocument();
    expect(lien()).toHaveTextContent("Connecter LinkedIn");
    expect(lien()).toHaveAttribute("href", "/api/linkedin/connexion");
  });

  it("affiche l'échéance d'une connexion active et propose de reconnecter", () => {
    render(<Linkedin etat={{ connecte: true, expireLe: "2027-02-17T10:00:00.000Z" }} />);
    expect(screen.getByText(/connecté jusqu'au 17 février 2027/i)).toBeInTheDocument();
    expect(lien()).toHaveTextContent("Reconnecter");
  });

  it("signale une connexion expirée", () => {
    render(<Linkedin etat={{ connecte: false, expireLe: "2026-12-01T10:00:00.000Z" }} />);
    expect(screen.getByText(/expirée le 1 décembre 2026/i)).toBeInTheDocument();
    expect(lien()).toHaveTextContent("Reconnecter");
  });

  it("signale l'échec d'une tentative de connexion", () => {
    render(<Linkedin etat={{ connecte: false }} retour="erreur" />);
    expect(screen.getByRole("alert")).toHaveTextContent(/connexion à linkedin a échoué/i);
  });

  it("confirme une connexion réussie", () => {
    render(<Linkedin etat={{ connecte: true, expireLe: "2027-02-17T10:00:00.000Z" }} retour="ok" />);
    expect(screen.getByRole("status")).toHaveTextContent(/linkedin est connecté/i);
  });
});
