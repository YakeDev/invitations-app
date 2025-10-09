import { handleInvitationVerify } from '../../server/handlers/invitations-verify.js'

export default async function handler(req, res) {
	await handleInvitationVerify(req, res)
}
