import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'url'
import { resolve, dirname } from 'path'
import { handleInvitationVerify } from './server/handlers/invitations-verify.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// En local, l'API tourne dans le serveur Vite : on lui passe les variables
// du fichier .env (y compris celles sans préfixe VITE_, qui restent côté serveur).
function invitationsApiPlugin() {
	return {
		name: 'invitations-api-dev-server',
		apply: 'serve',
		configureServer(server) {
			Object.assign(process.env, loadEnv(server.config.mode, __dirname, ''), process.env)
			server.middlewares.use('/api/invitations/verify', async (req, res) => {
				await handleInvitationVerify(req, res)
			})
		},
	}
}

// Pages sans extension, comme sur Vercel (/connexion → connexion.html).
const PAGES = ['invitation', 'connexion', 'evenements']

function pagesSansExtension() {
	return {
		name: 'pages-sans-extension',
		configureServer(server) {
			server.middlewares.use((req, _res, next) => {
				const [chemin, requete] = req.url.split('?')
				const page = chemin.replace(/^\/|\/$/g, '')
				if (PAGES.includes(page)) {
					req.url = `/${page}.html${requete ? `?${requete}` : ''}`
				}
				next()
			})
		},
	}
}

export default defineConfig({
	root: '.',
	plugins: [invitationsApiPlugin(), pagesSansExtension()],
	server: { open: true },
	build: {
		rollupOptions: {
			input: {
				main: resolve(__dirname, 'index.html'),
				...Object.fromEntries(PAGES.map((p) => [p, resolve(__dirname, `${p}.html`)])),
			},
		},
	},
})
