pyt# SiaSia

Plateforme de mise en relation entre candidats et employeurs au Tchad, construite avec React, React Router, Vite, Express et SQLite.

## Fonctionnalités

- Recherche d'offres par métier, entreprise ou description, avec filtre par ville et secteur.
- Consultation d'offres en FCFA, avec type de contrat et localisation.
- Pages dédiées à l'accueil, la recherche, au détail d'une offre, à la candidature, aux recruteurs et à la présentation du service.
- Envoi d'une candidature avec coordonnées et message de motivation.
- Modération des offres et signalements avant/après publication.
- Vérification manuelle des entreprises et badge visible sur les offres validées.
- Notifications en application aux abonnés lorsqu'une entreprise suivie publie une offre ou une actualité.
- Accès administrateur dédié, créé à partir de la configuration serveur.
- Connexion par e-mail, création de profil candidat/recruteur et âge minimum vérifié côté serveur.
- Récupération du compte par e-mail vérifié ou code de secours à usage unique.
- Paramètres de profil, changement de mot de passe et renouvellement des codes de secours.
- Sessions sécurisées et stockage SQLite local.
- Profils candidats avec compétences, photo et suivi des candidatures.
- Classement des candidatures par correspondance de compétences.
- Message de recrutement dans le suivi candidat et notification par e-mail si SMTP est configuré.
- Interface en français, thèmes et navigation responsive.
- Les données de démonstration d'offres ont été supprimées : seules les offres publiées par les recruteurs sont affichées.

## Démarrer en local

```bash
npm install
npm run dev
```

Ouvrir ensuite l'adresse indiquée par Vite, normalement http://127.0.0.1:5173.
L'API Express écoute sur http://127.0.0.1:3001.

Sous Windows, double-cliquez sur `Ouvrir-SiaSia.bat` pour installer les dépendances si nécessaire, démarrer l'application et l'ouvrir dans le navigateur. Ne double-cliquez pas directement sur `index.html` : l'application nécessite Vite et l'API Express.

En développement, SiaSia affiche les liens de vérification et de récupération directement dans l'interface. Pour initialiser l'administrateur, renseignez `ADMIN_EMAIL` et un `ADMIN_PASSWORD` robuste (12 caractères minimum et trois catégories de caractères) dans `.env`. L'inscription publique ne permet pas de créer un rôle administrateur.

Pour compiler le front-end puis lancer l'application avec Express :

```bash
npm run build
npm start
```

Les comptes, sessions, candidatures et offres sont conservés dans `server/data/tapsia.sqlite`, ignoré par Git. Les offres nouvellement déposées restent invisibles jusqu'à leur approbation par un administrateur. Les notifications aux abonnés sont affichées dans l'application.

## Déploiement

1. Créez un fichier `.env` à partir de `.env.example` et renseignez `APP_URL`, `APP_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, les paramètres d'e-mail (`BREVO_API_KEY` et `SMTP_FROM`, ou les paramètres SMTP) et, si nécessaire, `TRUST_PROXY=1`.
2. Compilez l'application avec `npm run build`.
3. Montez un disque persistant sur `server/data` ou configurez `DATABASE_PATH` vers ce disque.
4. Lancez `npm start` derrière un reverse proxy HTTPS.

Une image Docker de production est disponible :

```bash
docker build -t siasia .
docker run --name siasia -p 3001:3001 --env-file .env -v siasia-data:/app/server/data siasia
```
