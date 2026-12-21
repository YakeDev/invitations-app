import { findInviteByToken } from '../invite-service.js'

function sendJson(res, statusCode, payload = {}) {
	res.statusCode = statusCode
	res.setHeader('Content-Type', 'application/json; charset=utf-8')
	res.setHeader('Cache-Control', 'no-store')
	res.end(JSON.stringify(payload))
}

function parseJsonBody(req) {
	return new Promise((resolve, reject) => {
		let data = ''
		req.on('data', (chunk) => {
			data += chunk
			if (data.length > 64 * 1024) {
				reject(new Error('Payload trop volumineux'))
				req.destroy()
			}
		})
		req.on('end', () => {
			if (!data) {
				resolve({})
				return
			}
			try {
				resolve(JSON.parse(data))
			} catch (error) {
				reject(error)
			}
		})
		req.on('error', reject)
	})
}

export async function handleInvitationVerify(req, res) {
	if (req.method !== 'POST') {
		res.setHeader('Allow', 'POST')
		sendJson(res, 405, { error: 'Méthode non autorisée' })
		return
	}

	let body
	try {
		body = await parseJsonBody(req)
	} catch {
		sendJson(res, 400, { error: 'Corps de requête invalide' })
		return
	}

	const token = body?.token
	if (!token || typeof token !== 'string' || !token.trim()) {
		sendJson(res, 400, { error: 'Token manquant' })
		return
	}

	try {
		const invite = await findInviteByToken(token)
		if (!invite) {
			sendJson(res, 404, { error: 'Invitation invalide' })
			return
		}

		sendJson(res, 200, invite)
	} catch (error) {
		console.error('Erreur API invitations:', error)
		sendJson(res, 500, { error: 'Erreur serveur' })
	}
}
