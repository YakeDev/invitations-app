// src/invitation.js

import html2canvas from 'html2canvas'
import { createPdfFromCanvas } from './pdf-lib-utilis.js'
import invites from './invites.json'

const container = document.getElementById('invitation-container')
const nameEl = document.getElementById('name')
const downloadPdfBtn = document.getElementById('download-pdf-btn')
const downloadImageBtn = document.getElementById('download-image-btn')
const downloadButtons = [downloadPdfBtn, downloadImageBtn].filter(Boolean)

const setDownloadsEnabled = (enabled) => {
	downloadButtons.forEach((btn) => {
		btn.disabled = !enabled
		btn.setAttribute('aria-disabled', String(!enabled))
	})
}

const showInvalidInvitation = (message) => {
	setDownloadsEnabled(false)
	if (container) {
		container.innerHTML = `<p style="color:red; font-weight:bold;">${message}</p>`
	}
}

setDownloadsEnabled(false)

const params = new URLSearchParams(window.location.search)
const token = params.get('token')

if (!token) {
	showInvalidInvitation('Aucun code d’invitation fourni.')
} else {
	const invite = invites.find((i) => i.token === token)

	if (!invite) {
		showInvalidInvitation('Invitation invalide.')
	} else if (nameEl && container) {
		nameEl.textContent = invite.name
		setDownloadsEnabled(true)

		downloadPdfBtn?.addEventListener('click', async () => {
			const canvas = await html2canvas(container, { scale: 2 })
			const blob = await createPdfFromCanvas(canvas)
			const link = document.createElement('a')
			link.href = URL.createObjectURL(blob)
			link.download = 'invitation.pdf'
			link.click()
		})

		downloadImageBtn?.addEventListener('click', async () => {
			const canvas = await html2canvas(container, { scale: 2 })
			const dataURL = canvas.toDataURL('image/png')
			const link = document.createElement('a')
			link.href = dataURL
			link.download = 'invitation.png'
			link.click()
		})
	}
}
