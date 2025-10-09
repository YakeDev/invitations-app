import { defineConfig } from 'vite'
import { fileURLToPath } from 'url'
import { resolve, dirname } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export default defineConfig({
	root: '.', // Racine du projet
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
