// Las sugerencias del buscador del encabezado: los primeros productos que da lo escrito, con la
// misma búsqueda de /buscar. Las categorías sugeridas las filtra el navegador (las tiene).
import { sugerir } from '$lib/busqueda';
import { leerVigente, paraMandar, respuesta, sinCatalogo } from '$lib/server/busqueda';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const v = await leerVigente();
	if (v.caido) return sinCatalogo();
	const q = (url.searchParams.get('q') ?? '').slice(0, 80);
	return respuesta({ productos: paraMandar(v, sugerir(v.visibles, q)) });
};
