## Validation sécurisée des tokens d’invitation

Cette application gère actuellement la vérification des codes d’invitation entièrement côté client. Cela expose la liste complète des tokens dans le bundle JavaScript, ce qui permettrait à n’importe qui de récupérer toutes les invitations. Voici une approche minimale pour sécuriser le processus.

### Objectifs
- Valider un token sans exposer la liste complète.
- Permettre au front-end d’obtenir uniquement les informations nécessaires à l’affichage d’une invitation.
- Conserver un déploiement simple (ex. Vercel, Netlify ou une petite instance Node).

### Proposition d’architecture
1. **Stockage sécurisé des tokens**  
   - Base de données légères (SQLite, PostgreSQL, Airtable) ou fichier chiffré côté serveur.
2. **Endpoint de validation**  
   - Exemple : `POST /api/invitations/verify` recevant `{ token }`.  
   - Retourne soit `{ name, ... }`, soit un code 404.
3. **Authentification basique côté back-end**  
   - Rate limiting ou captcha si l’URL est publique.  
   - Journaux pour repérer les tentatives massives.
4. **Consommation front-end**  
   - Remplacer l’import JSON par un `fetch` vers l’endpoint.  
   - Gérer les erreurs HTTP 404/500 côté UI.

### Esquisse d’implémentation (serverless Node)
```ts
// api/invitations/verify.ts
import { NextRequest, NextResponse } from 'next/server'
import { findInviteByToken } from '../../lib/invites'

export const runtime = 'edge'

export default async function handler(req: NextRequest) {
	if (req.method !== 'POST') {
		return new NextResponse('Method Not Allowed', { status: 405 })
	}

	const { token } = await req.json()
	if (!token) {
		return NextResponse.json({ error: 'Token manquant' }, { status: 400 })
	}

	const invite = await findInviteByToken(token)
	if (!invite) {
		return NextResponse.json({ error: 'Invitation invalide' }, { status: 404 })
	}

	return NextResponse.json({ name: invite.name })
}
```

La fonction `findInviteByToken` peut accéder à une base de données ou à un secret manager. Pour un déploiement rapide, un service comme Supabase ou Airtable suffit.

### Étapes de migration front-end
1. Remplacer l’import des invitations par un appel à l’API.
2. Afficher un message d’erreur lorsqu’un token n’est pas reconnu.
3. Gérer un état de chargement pendant la requête.

Cette séparation garantit que les tokens ne sont plus exposés dans le bundle tout en conservant l’expérience utilisateur actuelle.
