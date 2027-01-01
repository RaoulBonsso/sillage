/** Invites MCP (prompts) : des consignes prêtes à l'emploi que le client propose à l'utilisateur. */

interface Invite {
  description: string;
  arguments: { name: string; description: string; required: boolean }[];
  composer: (args: Record<string, string>, jour: string) => string;
}

const INVITES: Record<string, Invite> = {
  preparer_ma_journee: {
    description: "Fait le point du jour et propose les prochaines actions, sans rien envoyer.",
    arguments: [{ name: "ville", description: "Ville où chercher de nouvelles cibles (Nantes par défaut)", required: false }],
    composer: ({ ville }, jour) =>
      [
        `Prépare ma journée de recherche du ${jour}.`,
        "1. Lis sillage_tableau : objectifs du jour, série, posts à publier.",
        "2. Lis sillage_relances_dues et rédige chaque relance en 5 lignes au plus.",
        `3. Cherche 3 nouvelles cibles autour de ${ville?.trim() || "Nantes"} avec sillage_entreprises_qui_recrutent, puis vérifie-les avec sillage_fiche_officielle. Écarte celles déjà ciblées.`,
        "4. Présente-moi une liste courte d'actions, la plus urgente d'abord.",
        "N'envoie rien et ne change aucune étape sans mon accord. N'invente ni contact ni signal : donne la source de chaque fait.",
      ].join("\n"),
  },
};

export const listerInvites = () => Object.entries(INVITES).map(([name, i]) => ({ name, description: i.description, arguments: i.arguments }));

export function composerInvite(nom: string, args: Record<string, string>, jour: string) {
  if (!Object.hasOwn(INVITES, nom)) return null;
  const i = INVITES[nom];
  return { description: i.description, messages: [{ role: "user" as const, content: { type: "text" as const, text: i.composer(args, jour) } }] };
}
