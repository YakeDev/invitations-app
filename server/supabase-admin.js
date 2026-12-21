import { createClient } from '@supabase/supabase-js'

let adminClient = null

// Client Supabase côté serveur, avec la clé service_role.
// Cette clé contourne les règles d'accès : elle ne doit JAMAIS être exposée
// au navigateur (pas de préfixe VITE_).
export function getSupabaseAdmin() {
	if (adminClient) return adminClient

	const url = process.env.SUPABASE_URL
	const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
	if (!url || !serviceKey) {
		throw new Error(
			'SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définies (voir .env.example)'
		)
	}

	adminClient = createClient(url, serviceKey, {
		auth: { persistSession: false, autoRefreshToken: false },
	})
	return adminClient
}
