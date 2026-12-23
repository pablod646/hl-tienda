import { marcasConCantidad } from '$lib/busqueda';
import { leerVigente } from '$lib/server/busqueda';
import type { PageServerLoad } from './$types';

// Todas las marcas que hoy tienen algo en stock, con cuántos productos.
export const load: PageServerLoad = async ({ depends }) => {
	depends('tienda:catalogo');
	const v = await leerVigente();
	if (v.caido) return { sinDatos: true as const };
	return { marcas: marcasConCantidad(v.visibles) };
};
