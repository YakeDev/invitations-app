# Lisapo

Plateforme d'invitations numériques qui racontent une histoire : mariage, dot,
anniversaire, baptême, conférence. Vite (JS sans framework), fonctions Vercel et
Supabase (PostgreSQL, connexion par code, stockage, temps réel).

## Démarrer en local

1. Créer un projet sur [supabase.com](https://supabase.com) (offre gratuite).
2. Appliquer le schéma : coller le contenu de
   `supabase/migrations/20261221000000_fondations.sql` dans **SQL Editor** puis
   **Run** (ou `supabase db push` avec la CLI Supabase).
3. Copier `.env.example` en `.env` et remplir les clés de
   **Project Settings > API** :
   - `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` : publiques, pour le navigateur ;
   - `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` : secrètes, pour l'API et les scripts.
4. `npm install` puis `npm run dev`.

## Connexion des organisateurs

Pas de mot de passe : l'organisateur reçoit un code à 6 chiffres.

- **E-mail** (actif par défaut) : dans **Authentication > Email Templates >
  Magic Link**, ajouter `{{ .Token }}` au message pour que le code apparaisse.
  Pour la production, brancher un SMTP (Resend, Brevo…) : l'envoi intégré de
  Supabase est limité à quelques e-mails par heure.
- **Téléphone** : activer **Authentication > Providers > Phone** avec un
  fournisseur SMS ou WhatsApp (Twilio, Vonage, MessageBird…), puis mettre
  `VITE_AUTH_TELEPHONE=true`.
- Dans **Authentication > URL Configuration**, déclarer l'adresse du site
  (ex. `https://votre-site.vercel.app`) et ajouter `/evenements` aux URL de redirection.

## Déploiement Vercel

Dans **Project Settings > Environment Variables**, ajouter les quatre variables
ci-dessus (et `VITE_AUTH_TELEPHONE` si besoin), puis redéployer.

## Importer une liste d'invités

Les listes d'invités ne vont **jamais** dans le dépôt (le dossier `data/` et les
`.csv` sont ignorés par git). Pour importer un fichier gardé sur votre ordinateur :

```sh
node --env-file=.env scripts/importer-invites.js ~/invites.csv <slug-ou-id-evenement>
```

Le script crée les groupes, donne à chaque invité un jeton aléatoire et affiche
son lien. L'événement doit être au statut `publie` pour que les liens s'ouvrent.

## Sécurité des données

- Toutes les tables ont des règles d'accès (RLS) : un organisateur ne voit que
  ses événements et ses invités.
- Les invités n'ont pas de compte : leur invitation est lue par
  `/api/invitations/verify` à partir de leur jeton (22 caractères aléatoires).
- La clé `SUPABASE_SERVICE_ROLE_KEY` ne doit jamais avoir le préfixe `VITE_`.
