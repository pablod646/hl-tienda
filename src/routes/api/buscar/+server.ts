// Las tandas siguientes del listado: los mismos parámetros que /buscar, más desde dónde y cuántos.
import { acotar, TANDA, TANDA_MAXIMA } from '$lib/busqueda';
import {
	COOKIE_ORDEN,
	leerVigente,
	listarDireccion,
	paraMandar,
	respuesta,
	sinCatalogo
} from '$lib/server/busqueda';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const v = await leerVigente();
	if (v.caido) return sinCatalogo();
	const sp = url.searchParams;
	const desde = acotar(sp.get('desde'), 0, 100_000, 0);
	const n = acotar(sp.get('n'), 1, TANDA_MAXIMA, TANDA);
	const l = await listarDireccion(v, sp, cookies.get(COOKIE_ORDEN));
	return respuesta(
		{
			orden: l.orden,
			total: l.total,
			desde,
			productos: paraMandar(v, l.resultados.slice(desde, desde + n))
		},
		// Sin `orden` en la dirección vale el recordado, que viaja en una cookie.
		{ vary: 'Cookie' }
	);
};
