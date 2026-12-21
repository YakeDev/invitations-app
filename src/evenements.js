import { supabase, exigerSession } from './lib/supabase.js'

const liste = document.getElementById('liste')
const videEl = document.getElementById('vide')
const chargementEl = document.getElementById('chargement')
const messageEl = document.getElementById('message')
const formCreation = document.getElementById('form-creation')
const boutonOuvrir = document.getElementById('ouvrir-creation')

const LIBELLES_TYPE = {
	mariage: 'Mariage',
	dot: 'Dot',
	anniversaire: 'Anniversaire',
	bapteme: 'Baptême',
	conference: 'Conférence',
	autre: 'Événement',
}
const LIBELLES_STATUT = { brouillon: 'Brouillon', publie: 'Publié', passe: 'Passé' }

const formatDate = new Intl.DateTimeFormat('fr-CD', {
	dateStyle: 'long',
	timeStyle: 'short',
	timeZone: 'Africa/Lubumbashi',
})

const afficherMessage = (texte, variante = 'erreur') => {
	messageEl.hidden = !texte
	messageEl.textContent = texte ?? ''
	messageEl.dataset.variante = variante
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

function carteEvenement(evt) {
	const li = document.createElement('li')
	li.className = 'carte evenement'

	const haut = document.createElement('div')
	haut.className = 'evenement-haut'
	const type = document.createElement('span')
	type.className = 'etiquette'
	type.textContent = LIBELLES_TYPE[evt.type] ?? evt.type
	const statut = document.createElement('span')
	statut.className = `statut statut-${evt.statut}`
	statut.textContent = LIBELLES_STATUT[evt.statut] ?? evt.statut
	haut.append(type, statut)

	const titre = document.createElement('h2')
	titre.textContent = evt.titre

	const infos = document.createElement('p')
	infos.className = 'aide'
	infos.textContent = [
		evt.date_debut ? formatDate.format(new Date(evt.date_debut)) : 'Date à définir',
		evt.lieu,
	]
		.filter(Boolean)
		.join(' · ')

	const chiffres = document.createElement('p')
	chiffres.className = 'chiffres'
	chiffres.textContent = `${pluriel(evt.nb_invites, 'invité')} · ${pluriel(
		evt.nb_confirmes,
		'confirmation'
	)}`

	li.append(haut, titre, infos, chiffres)
	return li
}

async function chargerEvenements() {
	const { data, error } = await supabase
		.from('evenements_resume')
		.select('*')
		.order('cree_le', { ascending: false })

	chargementEl.hidden = true
	if (error) {
		console.error(error)
		afficherMessage('Impossible de charger vos événements.')
		return
	}
	liste.replaceChildren(...data.map(carteEvenement))
	videEl.hidden = data.length > 0
}

const basculerCreation = (ouvert) => {
	formCreation.hidden = !ouvert
	boutonOuvrir.hidden = ouvert
	if (ouvert) formCreation.elements.titre.focus()
	else formCreation.reset()
}

async function initialiser() {
	const session = await exigerSession()
	if (!session) return

	boutonOuvrir.addEventListener('click', () => basculerCreation(true))
	document
		.getElementById('annuler-creation')
		.addEventListener('click', () => basculerCreation(false))

	formCreation.addEventListener('submit', async (event) => {
		event.preventDefault()
		const f = formCreation.elements
		const titre = f.titre.value.trim()
		if (!titre) return afficherMessage('Donnez un titre à votre événement.')

		const boutons = formCreation.querySelectorAll('button')
		boutons.forEach((b) => (b.disabled = true))
		const { error } = await supabase.from('evenements').insert({
			organisateur_id: session.user.id,
			type: f.type.value,
			titre,
			// datetime-local est saisi à l'heure de Lubumbashi (UTC+2).
			date_debut: f.date_debut.value ? `${f.date_debut.value}:00+02:00` : null,
			lieu: f.lieu.value.trim() || null,
		})
		boutons.forEach((b) => (b.disabled = false))

		if (error) {
			console.error(error)
			return afficherMessage('Impossible de créer l’événement. Réessayez.')
		}
		afficherMessage(null)
		basculerCreation(false)
		await chargerEvenements()
	})

	document.getElementById('deconnexion').addEventListener('click', async () => {
		await supabase.auth.signOut()
		window.location.replace('/connexion')
	})

	supabase.auth.onAuthStateChange((evenementAuth) => {
		if (evenementAuth === 'SIGNED_OUT') window.location.replace('/connexion')
	})

	await chargerEvenements()
}

initialiser()
