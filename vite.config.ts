import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
// Entrypoint build-time del DS (código Node-only): `taisho()` escribe el CSS en `taisho/` a
// demanda, a partir de taisho.config.ts; `taishoIcons` resuelve los <Icon name="…"> literales.
import { taisho, taishoIcons } from '@taishods/ui/vite';

export default defineConfig({
	build: { rolldownOptions: { output: { comments: { legal: true } } } },
	plugins: [
		taisho(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		}),
		taishoIcons({ customIconsDir: 'src/icons' })
	],
	optimizeDeps: { exclude: ['@taishods/ui'] }
});
