import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// En dev el servidor corre en workerd y Vite pre-empaqueta sus dependencias.
	// SvelteKit tiene que quedar afuera: si no, hay dos copias de `redirect` y
	// `error`, y un redirect o un 404 tirado desde una página termina en 500.
	environments: {
		ssr: { optimizeDeps: { exclude: ['@sveltejs/kit'] } }
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter()
		})
	]
});
