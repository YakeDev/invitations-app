#!/usr/bin/env node
// Importe une liste d'invités dans un événement Supabase et affiche leurs liens.
//
// Usage :
//   node --env-file=.env scripts/importer-invites.js <fichier> <slug-ou-id-evenement> [url-du-site]
//
// Le fichier reste sur votre ordinateur (jamais dans le dépôt) :
//   * JSON : [{ "nom": "Marie Dupont", "telephone": "+243...", "groupe": "Famille" }]
//            (la clé "name" de l'ancien data/invites.json est aussi acceptée ;
//             les anciens jetons sont ignorés car ils ont été publics)
//   * CSV  : une ligne par invité, séparateur « ; » ou « , » : nom;telephone;groupe
//
// Chaque invité reçoit un nouveau jeton aléatoire généré par la base.

import { readFile } from 'fs/promises'
import { extname } from 'path'
import { getSupabaseAdmin } from '../server/supabase-admin.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseCsv(raw) {
	return raw
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean)
		.map((line) => line.split(line.includes(';') ? ';' : ',').map((c) => c.trim()))
		.filter(([nom]) => nom && nom.toLowerCase() !== 'nom')
		.map(([nom, telephone, groupe]) => ({ nom, telephone, groupe }))
}

async function lireInvites(fichier) {
	const raw = await readFile(fichier, 'utf8')
	if (extname(fichier).toLowerCase() === '.json') {
		const parsed = JSON.parse(raw)
		if (!Array.isArray(parsed)) throw new Error('Le JSON doit contenir un tableau')
		return parsed.map((i) => ({
			nom: (i.nom ?? i.name ?? '').trim(),
			telephone: i.telephone?.trim(),
			groupe: i.groupe?.trim(),
		}))
	}
	return parseCsv(raw)
}

async function main() {
	const [fichier, cible, siteUrlArg] = process.argv.slice(2)
	const siteUrl = (siteUrlArg || process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '')
	if (!fichier || !cible) {
		console.error(
			'Usage : node --env-file=.env scripts/importer-invites.js <fichier> <slug-ou-id-evenement> [url-du-site]'
		)
		process.exit(1)
	}

	const supabase = getSupabaseAdmin()
	const { data: evenement, error: evtError } = await supabase
		.from('evenements')
		.select('id, titre')
		.eq(UUID_PATTERN.test(cible) ? 'id' : 'slug', cible)
		.maybeSingle()
	if (evtError) throw evtError
	if (!evenement) throw new Error(`Événement introuvable : ${cible}`)

	const invites = (await lireInvites(fichier)).filter((i) => i.nom)
	if (!invites.length) throw new Error('Aucun invité trouvé dans le fichier')

	// Groupes : créés s'ils n'existent pas encore.
	const nomsGroupes = [...new Set(invites.map((i) => i.groupe).filter(Boolean))]
	const groupes = new Map()
	if (nomsGroupes.length) {
		const { data: existants, error } = await supabase
			.from('groupes')
			.select('id, nom')
			.eq('evenement_id', evenement.id)
		if (error) throw error
		existants.forEach((g) => groupes.set(g.nom, g.id))
		const manquants = nomsGroupes.filter((n) => !groupes.has(n))
		if (manquants.length) {
			const { data: crees, error: errGroupes } = await supabase
				.from('groupes')
				.insert(manquants.map((nom) => ({ evenement_id: evenement.id, nom })))
				.select('id, nom')
			if (errGroupes) throw errGroupes
			crees.forEach((g) => groupes.set(g.nom, g.id))
		}
	}

	const { data: inseres, error } = await supabase
		.from('invites')
		.insert(
			invites.map((i) => ({
				evenement_id: evenement.id,
				nom: i.nom,
				telephone: i.telephone || null,
				groupe_id: i.groupe ? groupes.get(i.groupe) : null,
			}))
		)
		.select('nom, jeton')
	if (error) throw error

	console.log(`${inseres.length} invité(s) ajouté(s) à « ${evenement.titre} » :\n`)
	for (const invite of inseres) {
		console.log(`${invite.nom}\t${siteUrl}/invitation?token=${invite.jeton}`)
	}
}

main().catch((error) => {
	console.error('Import impossible :', error.message ?? error)
	process.exit(1)
})
