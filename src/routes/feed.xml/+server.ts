import { error } from '@sveltejs/kit';
import { conOfertaVigente } from '$lib/precio';
import { feedDeProductos } from '$lib/feed';
import { leerVigente } from '$lib/server/busqueda';
import { datosDeHl } from '$lib/server/hl';
import { sitioUrl } from '$lib/sitio';
import type { RequestHandler } from './$types';

// El feed de productos para Google Merchant Center (ver `$lib/feed`). En Merchant Center se
// carga como fuente de datos «programada», con esta dirección: Google lo vuelve a leer solo.
// Como el mapa del sitio: sin dominio definitivo o con los productos de ejemplo, no hay feed.
export const GET: RequestHandler = async () => {
	const sitio = sitioUrl();
	const v = await leerVigente();
	if (!sitio || v.catalogo.demo) throw error(404, 'No hay feed de productos.');
	// Un feed vacío le diría a Google que no queda nada a la venta.
	if (v.caido) throw error(503, 'El catálogo no está disponible.');
	// Todo lo publicado, también lo agotado, con el precio de este momento (la oferta, si dura).
	const ahora = Date.now();
	const publicados = v.catalogo.productos.map((p) => conOfertaVigente(p, ahora));
	// El envío gratis y los días de preparación los define HL; si no hay envíos, no se declaran.
	const { envios } = await datosDeHl();
	const cuerpo = feedDeProductos(publicados, {
		sitio,
		categorias: v.catalogo.categorias,
		ahora,
		envioGratisDesde: envios.disponible ? envios.gratisDesde : 0,
		preparacionDias: envios.disponible ? envios.preparacionDias : undefined
	});
	return new Response(cuerpo, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'max-age=900',
			// Es para Merchant Center: no tiene que salir como resultado de búsqueda.
			'x-robots-tag': 'noindex'
		}
	});
};
