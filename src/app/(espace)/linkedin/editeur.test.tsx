import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "@/domaine/types";

const actions = vi.hoisted(() => ({
  majPost: vi.fn(),
  statutPost: vi.fn(),
  publierSurLinkedin: vi.fn(),
}));
vi.mock("../actions", () => actions);

import { Editeur } from "./editeur";

const post = (o: Partial<Post> = {}): Post => ({
  id: "p1",
  date: "2026-12-22",
  creneau: "matin",
  heure: "08:30",
  titre: "Titre",
  texte: "Un texte",
  hashtags: [],
  sources: [],
  projet: null,
  statut: "a_publier",
  publieLe: null,
  url: null,
  ...o,
});

const bouton = () => screen.getByRole("button", { name: /publier sur linkedin/i });

beforeEach(() => vi.clearAllMocks());

describe("Editeur : publication LinkedIn", () => {
  it("désactive le bouton quand LinkedIn n'est pas connecté", () => {
    render(<Editeur post={post()} auteur="Test Auteur" connecte={false} />);
    expect(bouton()).toBeDisabled();
    expect(screen.getByText(/connectez linkedin dans intégrations/i)).toBeInTheDocument();
  });

  it("publie le post via l'action serveur quand LinkedIn est connecté", async () => {
    actions.publierSurLinkedin.mockResolvedValue({ ok: true, url: "https://www.linkedin.com/feed/update/urn:li:share:1" });
    render(<Editeur post={post()} auteur="Test Auteur" connecte />);
    expect(bouton()).toBeEnabled();
    fireEvent.click(bouton());
    await waitFor(() => expect(actions.publierSurLinkedin).toHaveBeenCalledWith("p1"));
  });

  it("affiche l'erreur renvoyée par l'action", async () => {
    actions.publierSurLinkedin.mockResolvedValue({ ok: false, erreur: "LinkedIn a refusé la publication (403)." });
    render(<Editeur post={post()} auteur="Test Auteur" connecte />);
    fireEvent.click(bouton());
    expect(await screen.findByRole("alert")).toHaveTextContent("LinkedIn a refusé la publication (403).");
  });

  it("désactive le bouton tant que le texte modifié n'est pas enregistré", () => {
    render(<Editeur post={post()} auteur="Test Auteur" connecte />);
    fireEvent.change(screen.getByLabelText("Texte du post"), { target: { value: "Autre texte" } });
    expect(bouton()).toBeDisabled();
  });

  it("ne propose plus de publier un post déjà publié", () => {
    render(<Editeur post={post({ statut: "publie", url: "https://exemple.invalid/p" })} auteur="Test Auteur" connecte />);
    expect(screen.queryByRole("button", { name: /publier sur linkedin/i })).toBeNull();
  });
});
