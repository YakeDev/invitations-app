import { defineConfig } from 'vite'
import { fileURLToPath } from 'url'
import { resolve, dirname } from 'path'
import { handleInvitationVerify } from './server/handlers/invitations-verify.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

function invitationsApiPlugin() {
	return {
		name: 'invitations-api-dev-server',
		apply: 'serve',
		configureServer(server) {
			server.middlewares.use('/api/invitations/verify', async (req, res) => {
				await handleInvitationVerify(req, res)
			})
		},
	}
}

export default defineConfig({
	root: '.', // Racine du projet
	plugins: [invitationsApiPlugin()],
	server: { open: true },
	build: {
		rollupOptions: {
			input: {
				main: resolve(__dirname, 'index.html'),
				invitation: resolve(__dirname, 'invitation.html'),
			},
		},
	},
})
