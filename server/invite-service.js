import { getSupabaseAdmin } from './supabase-admin.js'

// Les jetons générés par la base font 22 caractères (base64url).
// On accepte un format un peu plus large pour les jetons importés.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

export async function findInviteByToken(token) {
	if (typeof token !== 'string') return null
	const normalizedToken = token.trim()
	if (!TOKEN_PATTERN.test(normalizedToken)) return null

	const supabase = getSupabaseAdmin()
	const { data, error } = await supabase
		.from('invites')
		.select(
			'id, nom, places_autorisees, mot_personnel, ouvert_le, ' +
				'groupe:groupes(nom, mot_personnel), ' +
				'evenement:evenements!inner(id, type, titre, slug, date_debut, lieu, theme, statut, langue, details)'
		)
		.eq('jeton', normalizedToken)
		.neq('evenement.statut', 'brouillon')
		.maybeSingle()

	if (error) throw error
	if (!data) return null

	// Première ouverture : on la note pour le tableau de bord (sans bloquer la réponse).
	if (!data.ouvert_le) {
		supabase
			.from('invites')
			.update({ ouvert_le: new Date().toISOString() })
			.eq('id', data.id)
			.is('ouvert_le', null)
			.then(({ error: updateError }) => {
				if (updateError) console.error('ouvert_le non enregistré :', updateError)
			})
	}

	return {
		name: data.nom,
		placesAutorisees: data.places_autorisees,
		motPersonnel: data.mot_personnel || data.groupe?.mot_personnel || null,
		groupe: data.groupe?.nom ?? null,
		evenement: {
			type: data.evenement.type,
			titre: data.evenement.titre,
			slug: data.evenement.slug,
			dateDebut: data.evenement.date_debut,
			lieu: data.evenement.lieu,
			theme: data.evenement.theme,
			langue: data.evenement.langue,
			details: data.evenement.details,
		},
	}
}
