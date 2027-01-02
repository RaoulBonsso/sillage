# Feuille de route

Une tâche = un commit utile. La routine quotidienne prend la première case non cochée.

## v0.1 — socle (2026-10-13) ✅
- [x] Domaine : pipeline à transitions, relances en jours ouvrés français, série quotidienne
- [x] Serveur MCP (10 outils) + import des journaux d'agents
- [x] Espace privé : Aujourd'hui, Candidatures, Cibles, LinkedIn, Journal, Intégrations
- [x] Connexion par lien magique, Firestore multi-tenant, envoi Gmail en un clic

## v0.1.1 — sources officielles (2026-10-13) ✅
- [x] Recherche dans les registres officiels (API Recherche d'entreprises : Sirene + RNE), filtres secteur / département / taille
- [x] Fiche officielle sur chaque candidature : effectif, dirigeants, comptes, annonces BODACC, liens annuaire / INPI / BODACC
- [x] Outils MCP `sillage_rechercher_entreprises` et `sillage_fiche_officielle`
- [x] Démarrer une candidature à la main ; CV principal joint par défaut ; export CSV

## v0.2 — fiabilité
- [x] Révocation fine des clés MCP (version de clé par espace)
  - [x] Règle pure `cleActive` : une clé n'est valable que si sa version `v` égale celle de l'espace
  - [x] Version stockée par espace (collection `reglages`), clés émises avec `v`, action « révoquer »
  - [x] La route `/api/mcp` refuse les clés périmées ; bouton « Révoquer les clés » dans Intégrations
- [x] Limitation de débit sur `/api/auth/lien` et `/api/mcp` (fenêtre fixe en mémoire, `src/domaine/limite.ts` ; meilleur effort par instance)
- [x] Tests d'intégration des routes (MCP, fichiers, session) avec le dépôt mémoire
  - [x] Route `/api/mcp` : 401 sans clé / clé révoquée, 429, JSON invalide, appel d'outil, lot, notification
  - [x] Route `/api/fichiers` (corrige au passage : les clés révoquées y étaient acceptées)
  - [x] Routes `/api/auth/lien` et `/api/auth/verifier` (session)
- [x] Journal d'audit des envois (identifiant de message Gmail stocké dans l'historique)
- [x] Export / import complet d'un espace (JSON) — réversibilité
  - [x] Règles pures `src/domaine/sauvegarde.ts` : construire une sauvegarde versionnée, la relire et la valider (les réglages / clés MCP n'en font jamais partie)
  - [x] Export : route `/export/espace` (JSON téléchargeable) + lien dans Intégrations
  - [x] Import : action serveur avec aperçu des volumes, écriture dans le dépôt, refus des fichiers invalides
    - [x] Aperçu des volumes (`apercuSauvegarde`, pur) et restauration dans le dépôt (`src/store/restauration.ts`, réglages intacts)
    - [x] Action serveur + formulaire d'import dans Intégrations (aperçu, confirmation, refus des fichiers invalides)

## v0.3 — intelligence
- [x] Détection des réponses : lecture IMAP des réponses aux candidatures → étape « réponse » automatique
  - [x] Règle pure `src/domaine/reponses.ts` : rapprocher un message reçu d'une candidature (fil `In-Reply-To` / `References`, sinon expéditeur = contact) et l'enregistrer en étape « réponse »
  - [x] Lecteur IMAP + route protégée qui applique la règle sur les nouveaux messages
    - [x] Analyse pure des en-têtes bruts d'un message (`src/lib/entetes.ts`) → `MessageRecu`
    - [x] Lecteur IMAP (`src/lib/imap.ts`, variables `GMAIL_USER` / `GMAIL_APP_PASSWORD`) : récupère les nouveaux messages de la boîte de réception
    - [x] Service `chercherReponses` (`src/store/reponses.ts`) + route `POST /api/reponses` (session requise, fenêtre de 30 jours) qui applique la règle
  - [x] Bouton « Chercher les réponses » dans Intégrations
- [x] Score de cible explicable (pondérations visibles)
  - [x] Règle pure `src/domaine/score.ts` : `expliquerScore` décompose le score en critères pondérés (total 100), chacun justifié
  - [x] Afficher le détail du score sur la fiche candidature et dans la liste des cibles (`src/components/detail-score.tsx`)
- [x] Modèles d'e-mails de relance par étape, éditables
  - [x] Règles pures `src/domaine/modeles.ts` : modèles par défaut par rang de relance, variables remplies, modèle invalide refusé
  - [x] Modèles enregistrés par espace (réglages, sauvegarde comprise) + édition dans Intégrations
  - [x] La fiche candidature préremplit la relance avec le modèle de l'étape
- [x] Statistiques : taux de réponse par secteur, ville, canal, jour d'envoi
  - [x] Règle pure `src/domaine/statistiques.ts` : taux de réponse par secteur, ville et jour d'envoi (le canal n'est pas encore enregistré, voir dernière sous-case)
  - [x] Page Statistiques (tableaux par dimension) alimentée par la règle
  - [x] Enregistrer le canal d'envoi (e-mail, LinkedIn, formulaire…) puis l'ajouter aux statistiques

## v0.4 — réseau
- [x] Publication LinkedIn via l'API officielle (Share on LinkedIn, OAuth) au lieu du copier-coller
  - [x] Règle pure `src/domaine/publication.ts` : texte publié, requête Share on LinkedIn (refus si déjà publié, écarté, vide ou trop long), URL du post
  - [x] Connexion OAuth LinkedIn (`w_member_social`) : autorisation, retour, jeton conservé par espace (hors sauvegarde)
    - [x] Règle pure `src/domaine/linkedin-oauth.ts` : URL d'autorisation, lecture du retour, corps d'échange du code, jeton retenu et sa validité
    - [x] Route `/api/linkedin/connexion` (état signé anti-CSRF, usage de jeton `oauth`, variable `LINKEDIN_CLIENT_ID`)
    - [x] Route `/api/linkedin/retour` (contrôle de l'état, échange du code, variable `LINKEDIN_CLIENT_SECRET`)
    - [x] Jeton conservé par espace (hors sauvegarde) + état de la connexion dans Intégrations
      - [x] Jeton conservé dans les réglages de l'espace (`src/store/linkedin.ts` : conserver, oublier, jeton actif, état sans le jeton) ; la route de retour l'enregistre
      - [x] Bloc « LinkedIn » dans Intégrations : état de la connexion (échéance), bouton « Connecter » / « Reconnecter »
  - [x] Bouton « Publier » dans LinkedIn : envoi à l'API, post marqué publié avec son URL
    - [x] Service `src/store/publication.ts` : publier un post (jeton actif, identité du membre, envoi, post marqué publié avec son URL), `fetch` injecté
    - [x] Action serveur `publierSurLinkedin` + bouton « Publier sur LinkedIn » dans l'éditeur (désactivé si non connecté)
- [x] Carte des cibles (France, par ville — coordonnées GPS fournies par Sirene)
  - [x] Règle pure `src/domaine/carte.ts` : projeter latitude / longitude dans une vue SVG de la France métropolitaine, regrouper les cibles par ville (point moyen, effectif, noms), écarter celles sans coordonnées ou hors carte
  - [x] Coordonnées (`lat`, `lon`, facultatives) sur l'entreprise : lues dans le siège Sirene (`versFiche`), conservées à l'ajout depuis les registres, sauvegarde et import comprises
  - [x] Page « Carte » (SVG, un point par ville, taille selon le nombre de cibles, lien vers la liste filtrée) + entrée dans la navigation
- [ ] API La Bonne Boîte (France Travail) : entreprises susceptibles de recruter
  - [x] Règle pure `src/domaine/bonneboite.ts` : requête (codes ROME, point + rayon, page), lecture tolérante de la réponse en candidats (SIRET → SIREN, nom, NAF, ville, coordonnées), refus des critères invalides
  - [x] Client `src/lib/bonneboite.ts` : jeton OAuth client_credentials France Travail (`FRANCE_TRAVAIL_CLIENT_ID` / `_SECRET`), `fetch` injecté, erreurs explicites
  - [x] Outil MCP `sillage_entreprises_qui_recrutent` (métier + ville, entreprises déjà ciblées signalées)
  - [x] Page `/cibles/recruteurs` : recherche par métier, ville et rayon, ajout via la fiche officielle du SIREN
  - [ ] Vérifier chemin, paramètres et champs par un appel réel (API France Travail suspendue jusqu'au 2027-01-04, 8 h)
- [x] Ressource MCP `sillage://journal/{date}` et prompts MCP (« préparer ma journée »)
- [ ] Webhooks sortants (n8n, Slack) sur changement d'étape
  - [x] Règle pure `src/domaine/webhook.ts` : adresse publique en https seulement (ni IP, ni nom interne), message JSON ou Slack
  - [ ] Adresse conservée par espace + envoi après `avancer`
    - [x] Adresse conservée dans les réglages de l'espace (`src/store/webhook.ts` : enregistrer avec vérification, lire, supprimer), hors sauvegarde
    - [x] Service d'envoi (`src/store/webhook-envoi.ts`, `estAdressePrivee` dans le domaine) : `fetch` injecté, sans suivre les redirections, délai maximal, refus d'un domaine public qui pointe vers une IP privée, jamais d'exception (le changement d'étape n'est pas bloqué)
    - [ ] Appel après `avancer` (interface, MCP, réponses)
  - [ ] Bloc « Webhook » dans Intégrations : enregistrer, tester, supprimer
