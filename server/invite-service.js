import { readFile } from 'fs/promises'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const DATA_FILE_PATH = resolve(__dirname, '../data/invites.json')

let invitesCache = null

async function loadInvites() {
	if (!invitesCache) {
		const raw = await readFile(DATA_FILE_PATH, 'utf8')
		const parsed = JSON.parse(raw)
		if (!Array.isArray(parsed)) {
			throw new Error('Le fichier des invitations doit contenir un tableau')
		}
		invitesCache = parsed
	}
	return invitesCache
}

export async function findInviteByToken(token) {
	if (!token) return null
	const normalizedToken = token.trim()
	if (!normalizedToken) return null
	const invites = await loadInvites()
	return invites.find((invite) => invite.token === normalizedToken) ?? null
}

export async function reloadInvites() {
	invitesCache = null
	return loadInvites()
}
