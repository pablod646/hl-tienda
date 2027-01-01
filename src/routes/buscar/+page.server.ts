import { error, redirect } from '@sveltejs/kit';
import { TANDA } from '$lib/busqueda';
import { caminoCorrecto, filtrosDe, leerRuta } from '$lib/rutas';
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
	// Llegó acá como categoría (ver `hooks.ts`), pero con el catálogo recién leído no lo es: o es un
	// producto (se vuelve a pedir, y ahora va a su ficha) o esa categoría ya no existe.
	if (url.pathname !== '/buscar') {
		const ruta = leerRuta(url.pathname);
		if (ruta?.tipo === 'producto') throw redirect(307, url.pathname + url.search);
		if (ruta?.tipo !== 'listado') throw error(404, 'Esta categoría ya no existe.');
	}
	// Una categoría tiene una sola dirección (`/herramientas-manuales/martillos`): la forma
	// anterior (`/buscar?cat=…&sub=…`) y el identificador de HL van a ella, para siempre.
	const correcto = caminoCorrecto(url);
	if (correcto) throw redirect(301, correcto);
	const l = await listarDireccion(v, filtrosDe(url), cookies.get(COOKIE_ORDEN));
	return {
		orden: l.orden,
		total: l.total,
		productos: paraMandar(v, l.resultados.slice(0, TANDA)),
		filtros: l.filtros
	};
};
