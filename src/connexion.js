import { supabase, connexionTelephoneActive } from './lib/supabase.js'

const formIdentifiant = document.getElementById('form-identifiant')
const formCode = document.getElementById('form-code')
const champTelephone = document.getElementById('champ-telephone')
const champEmail = document.getElementById('champ-email')
const onglets = document.getElementById('onglets')
const messageEl = document.getElementById('message')
const codeEnvoyeEl = document.getElementById('code-envoye')

let mode = connexionTelephoneActive ? 'telephone' : 'email'
let identifiant = null // { phone } ou { email }

const afficherMessage = (texte, variante = 'erreur') => {
	messageEl.hidden = !texte
	messageEl.textContent = texte ?? ''
	messageEl.dataset.variante = variante
}

const choisirMode = (nouveauMode) => {
	mode = nouveauMode
	champTelephone.hidden = mode !== 'telephone'
	champEmail.hidden = mode !== 'email'
	onglets.querySelectorAll('[role="tab"]').forEach((b) => {
		b.setAttribute('aria-selected', String(b.dataset.mode === mode))
	})
	afficherMessage(null)
}

// Numéro congolais saisi localement (099…, 97…) → format international +243…
export function normaliserTelephone(saisie) {
	let n = saisie.replace(/[\s.()-]/g, '')
	if (n.startsWith('00')) n = `+${n.slice(2)}`
	if (n.startsWith('0')) n = `+243${n.slice(1)}`
	else if (/^[89]\d{8}$/.test(n)) n = `+243${n}`
	return /^\+\d{8,15}$/.test(n) ? n : null
}

const montrerEtapeCode = () => {
	formIdentifiant.hidden = true
	onglets.hidden = true
	formCode.hidden = false
	codeEnvoyeEl.textContent = identifiant.phone
		? `Code envoyé au ${identifiant.phone}.`
		: `Code envoyé à ${identifiant.email}. Pensez à regarder dans les spams.`
	formCode.elements.code.focus()
}

const revenirIdentifiant = () => {
	formCode.hidden = true
	formIdentifiant.hidden = false
	onglets.hidden = !connexionTelephoneActive
	formCode.reset()
	afficherMessage(null)
}

const occuper = (form, occupe) => {
	form.querySelectorAll('button, input').forEach((el) => (el.disabled = occupe))
}

formIdentifiant.addEventListener('submit', async (event) => {
	event.preventDefault()
	afficherMessage(null)

	if (mode === 'telephone') {
		const phone = normaliserTelephone(formIdentifiant.elements.telephone.value)
		if (!phone) return afficherMessage('Numéro de téléphone invalide.')
		identifiant = { phone }
	} else {
		const email = formIdentifiant.elements.email.value.trim().toLowerCase()
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return afficherMessage('Adresse e-mail invalide.')
		}
		identifiant = { email }
	}

	occuper(formIdentifiant, true)
	const { error } = await supabase.auth.signInWithOtp({
		...identifiant,
		options: {
			shouldCreateUser: true,
			emailRedirectTo: `${window.location.origin}/evenements`,
		},
	})
	occuper(formIdentifiant, false)

	if (error) {
		console.error(error)
		return afficherMessage(
			error.status === 429
				? 'Trop de demandes. Patientez une minute avant de redemander un code.'
				: 'Impossible d’envoyer le code pour le moment. Réessayez.'
		)
	}
	montrerEtapeCode()
})

formCode.addEventListener('submit', async (event) => {
	event.preventDefault()
	const token = formCode.elements.code.value.replace(/\D/g, '')
	if (token.length < 6) return afficherMessage('Entrez le code reçu (6 chiffres).')

	occuper(formCode, true)
	const { error } = await supabase.auth.verifyOtp({
		...identifiant,
		token,
		type: identifiant.phone ? 'sms' : 'email',
	})
	occuper(formCode, false)

	if (error) {
		console.error(error)
		return afficherMessage('Code incorrect ou expiré.')
	}
	window.location.replace('/evenements')
})

document.getElementById('changer').addEventListener('click', revenirIdentifiant)
onglets.addEventListener('click', (event) => {
	const bouton = event.target.closest('[role="tab"]')
	if (bouton) choisirMode(bouton.dataset.mode)
})

// Déjà connecté (ou retour depuis le lien de l'e-mail) : direction le tableau de bord.
supabase.auth.getSession().then(({ data }) => {
	if (data.session) window.location.replace('/evenements')
})

onglets.hidden = !connexionTelephoneActive
choisirMode(mode)
