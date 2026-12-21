import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
	console.error(
		'VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquent : copiez .env.example en .env'
	)
}

// Client navigateur : clé publique « anon », protégé par les règles d'accès (RLS).
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'absent', {
	auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export const connexionTelephoneActive = import.meta.env.VITE_AUTH_TELEPHONE === 'true'

// Redirige vers la connexion si personne n'est connecté ; renvoie la session sinon.
export async function exigerSession() {
	const { data } = await supabase.auth.getSession()
	if (!data.session) {
		window.location.replace('/connexion')
		return null
	}
	return data.session
}
