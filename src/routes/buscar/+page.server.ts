import { TANDA } from '$lib/busqueda';
import { COOKIE_ORDEN, leerVigente, listarDireccion, paraMandar } from '$lib/server/busqueda';
import type { PageServerLoad } from './$types';

// El listado se arma acá: buscar, filtrar, ordenar y contar las opciones de cada filtro. Al
// navegador va la primera tanda de productos, cuántos hay en total y los datos de los filtros;
// las tandas siguientes las pide a /api/buscar.
export const load: PageServerLoad = async ({ url, cookies, depends }) => {
	depends('tienda:catalogo');
	// El orden recordado vive en una cookie: al elegir uno sin que cambie la dirección, se relee.
	depends('tienda:orden');
	const v = await leerVigente();
	// Sin catálogo no hay qué listar: el layout muestra el aviso.
	if (v.caido) return { sinDatos: true as const };
	const l = await listarDireccion(v, url.searchParams, cookies.get(COOKIE_ORDEN));
	return {
		orden: l.orden,
		total: l.total,
		productos: paraMandar(v, l.resultados.slice(0, TANDA)),
		filtros: l.filtros
	};
};
