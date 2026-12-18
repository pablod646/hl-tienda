// Tema de la tienda: el mismo de HL (sistema `taisho`), para que la marca sea una sola.
// El CSS sale a demanda: sólo las clases que el código nombra literal. Una clase armada en
// runtime va al `safelist` (sin `ts-`).
import type { TaishoConfig } from '@taishods/core/generate';

const config: TaishoConfig = {
	lang: 'es',
	themes: {
		taisho: {
			locked: true,
			colors: { brand: '#3b82f6', 'brand-secondary': '#84cc16', accent: '#f59e0b' },
			primary: 'oklch(0.15 0 0)',
			focusRing: 'light-dark(var(--color-grayAlpha-700), var(--color-grayAlpha-600))'
		}
	},
	defaultStates: { success: '#1A9338', warning: '#E79C13', info: '#0091FF', danger: '#E5484D' },
	fonts: {
		sans: '"Geist Sans", ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
		mono: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
	},
	fontFaces: [
		{ source: '@fontsource/geist-sans', subsets: ['latin'], weights: [300, 400, 500, 600, 700] },
		{ source: '@fontsource/geist-mono', subsets: ['latin'], weights: [400, 500] }
	],
	content: ['src/**/*.{svelte,ts,js,css,html}'],
	extend: {
		// La portada del inicio: el texto un poco más ancho que los beneficios.
		gridCols: {
			portada: 'minmax(0, 1.25fr) minmax(0, 1fr)',
			// El panel «Más categorías»: la lista de categorías y sus subcategorías.
			menu: '280px minmax(0, 1fr)',
			// El listado: el panel de filtros y los productos.
			filtros: '256px minmax(0, 1fr)'
		}
	},
	safelist: []
};

export default config;
