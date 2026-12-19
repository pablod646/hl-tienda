// Productos por su dirección: lo que piden el carrito (guarda sólo slugs y cantidades) y los
// «vistos recientemente». Los que no existen o ya no están publicados simplemente no vienen.
import { leerSlugs } from '$lib/busqueda';
import { leerVigente, paraMandar, respuesta, sinCatalogo } from '$lib/server/busqueda';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const v = await leerVigente();
	if (v.caido) return sinCatalogo();
	const slugs = leerSlugs(url.searchParams.get('slugs'));
	return respuesta({
		productos: paraMandar(
			v,
			slugs.map((slug) => ({ slug }))
		)
	});
};
