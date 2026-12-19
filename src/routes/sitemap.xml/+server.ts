import { error } from '@sveltejs/kit';
import { leerAyuda, PAGINAS_AYUDA } from '$lib/server/ayuda';
import { leerCatalogo } from '$lib/server/catalogo';
import { rutaCategoria, sitioUrl } from '$lib/sitio';
import type { RequestHandler } from './$types';

const xml = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// El mapa del sitio para Google: inicio, categorías, ayuda y cada producto publicado. Sale del mismo
// catálogo que muestra el sitio, así que una publicación nueva entra sola. Sin dominio
// definitivo, o con los productos de ejemplo, no hay mapa.
export const GET: RequestHandler = async () => {
	const sitio = sitioUrl();
	const { productos, categorias, demo, caido } = await leerCatalogo();
	if (!sitio || demo) throw error(404, 'No hay mapa del sitio.');
	// Un mapa sin productos le diría a Google que se borraron todos.
	if (caido) throw error(503, 'El catálogo no está disponible.');

	// Sólo las categorías que hoy muestran algo: una página vacía no se manda a indexar.
	const conStock = productos.filter((p) => p.stock > 0);
	const hay = (cat: string, sub?: string) =>
		conStock.some((p) => p.categoria === cat && (!sub || p.sub === sub));

	// Las páginas de ayuda que HL tiene escritas hoy (sin texto contestan un error: no se mandan).
	const ayuda = await leerAyuda();

	const rutas = [
		'/',
		'/categorias',
		'/buscar',
		...PAGINAS_AYUDA.filter((p) => ayuda?.paginas[p]).map((p) => `/ayuda/${p}`),
		'/arrepentimiento',
		...categorias.flatMap((c) =>
			hay(c.slug)
				? [
						rutaCategoria(c.slug),
						...c.subs.filter((s) => hay(c.slug, s.slug)).map((s) => rutaCategoria(c.slug, s.slug))
					]
				: []
		),
		...productos.map((p) => `/p/${encodeURIComponent(p.slug)}`)
	];

	const cuerpo =
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
		rutas.map((r) => `\t<url><loc>${xml(sitio + r)}</loc></url>`).join('\n') +
		'\n</urlset>\n';
	return new Response(cuerpo, {
		headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'max-age=3600' }
	});
};
