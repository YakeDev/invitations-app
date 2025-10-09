// src/invitation.js

const API_ENDPOINT = '/api/invitations/verify'

const container = document.getElementById('invitation-container')
const nameEl = document.getElementById('name')
const statusEl = document.getElementById('invite-feedback')
const downloadPdfBtn = document.getElementById('download-pdf-btn')
const downloadImageBtn = document.getElementById('download-image-btn')
const downloadButtons = [downloadPdfBtn, downloadImageBtn].filter(Boolean)

let downloadsInitialised = false
let html2canvasLoader
let pdfUtilLoader

const setStatus = (message, variant = 'info') => {
	if (!statusEl) return
	if (!message) {
		statusEl.hidden = true
		statusEl.textContent = ''
		statusEl.removeAttribute('data-variant')
		return
	}
	statusEl.textContent = message
	statusEl.dataset.variant = variant
	statusEl.hidden = false
}

const clearStatus = () => setStatus('')

const setDownloadsEnabled = (enabled) => {
	downloadButtons.forEach((btn) => {
		btn.disabled = !enabled
		btn.setAttribute('aria-disabled', String(!enabled))
	})
}

const hideInvitation = (message, variant = 'error') => {
	if (container) container.setAttribute('hidden', '')
	setDownloadsEnabled(false)
	setStatus(message, variant)
}

const showInvitation = () => {
	if (container) container.removeAttribute('hidden')
	setDownloadsEnabled(true)
	clearStatus()
}

const fetchInvite = async (token) => {
	const response = await fetch(API_ENDPOINT, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ token }),
	})

	if (response.status === 404) {
		return null
	}

	if (!response.ok) {
		throw new Error(`Erreur API (${response.status})`)
	}

	return response.json()
}

const getHtml2canvas = async () => {
	if (!html2canvasLoader) {
		html2canvasLoader = import('html2canvas').then((module) => module.default)
	}
	return html2canvasLoader
}

const getPdfUtil = async () => {
	if (!pdfUtilLoader) {
		pdfUtilLoader = import('./pdf-lib-utilis.js')
	}
	return pdfUtilLoader
}

const setupDownloadHandlers = () => {
	if (downloadsInitialised) return
	downloadsInitialised = true

	downloadPdfBtn?.addEventListener('click', async () => {
		try {
			setStatus('Préparation du PDF…', 'info')
			const [html2canvas, { createPdfFromCanvas }] = await Promise.all([
				getHtml2canvas(),
				getPdfUtil(),
			])
			const canvas = await html2canvas(container, { scale: 2 })
			const blob = await createPdfFromCanvas(canvas)
			const link = document.createElement('a')
			link.href = URL.createObjectURL(blob)
			link.download = 'invitation.pdf'
			link.click()
			clearStatus()
		} catch (error) {
			console.error('Erreur lors de la génération du PDF :', error)
			setStatus(
				'Impossible de générer le PDF pour le moment. Veuillez réessayer.',
				'error'
			)
		}
	})

	downloadImageBtn?.addEventListener('click', async () => {
		try {
			setStatus('Préparation de l’image…', 'info')
			const html2canvas = await getHtml2canvas()
			const canvas = await html2canvas(container, { scale: 2 })
			const dataURL = canvas.toDataURL('image/png')
			const link = document.createElement('a')
			link.href = dataURL
			link.download = 'invitation.png'
			link.click()
			clearStatus()
		} catch (error) {
			console.error('Erreur lors de la génération de l’image :', error)
			setStatus(
				'Impossible de générer l’image pour le moment. Veuillez réessayer.',
				'error'
			)
		}
	})
}

const initialise = async () => {
	setDownloadsEnabled(false)
	if (container) container.setAttribute('hidden', '')

	const params = new URLSearchParams(window.location.search)
	const token = params.get('token')

	if (!token) {
		hideInvitation('Aucun code d’invitation fourni.')
		return
	}

	setStatus('Chargement de votre invitation…', 'info')

	try {
		const invite = await fetchInvite(token)

		if (!invite) {
			hideInvitation('Invitation invalide.')
			return
		}

		if (nameEl) nameEl.textContent = invite.name
		showInvitation()
		setupDownloadHandlers()
	} catch (error) {
		console.error('Impossible de charger l’invitation :', error)
		hideInvitation(
			'Impossible de charger votre invitation. Veuillez réessayer plus tard.'
		)
	}
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', initialise)
} else {
	initialise()
}
