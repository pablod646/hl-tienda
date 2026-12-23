import { error } from '@sveltejs/kit';
import { marcasConCantidad } from '$lib/busqueda';
import { leerVigente, paraMandar } from '$lib/server/busqueda';
import { slugMarca } from '$lib/sitio';
import type { PageServerLoad } from './$types';

/** Cuántos productos muestra la página de una marca; el resto está en el buscador. */
const TOPE = 48;

// La página de una marca («Herramientas INGCO»): una dirección limpia y propia, que Google sí
// indexa. Los filtros de /buscar (`?marca=`) no se indexan a propósito: se combinan entre sí y
// dan miles de páginas casi iguales. Ésta es una sola por marca, con lo que hay en stock.
export const load: PageServerLoad = async ({ params, depends }) => {
	depends('tienda:catalogo');
	const v = await leerVigente();
	if (v.caido) return { sinDatos: true as const };
	const marca = marcasConCantidad(v.visibles).find((m) => m.slug === params.marca);
	// Una marca sin nada en stock contesta 404 de verdad: una página vacía no sirve a nadie.
	if (!marca) throw error(404, 'No tenemos productos de esa marca en este momento.');

	const suyos = v.visibles
		.filter((p) => p.marca && slugMarca(p.marca) === marca.slug)
		.sort((a, b) => b.vendidos - a.vendidos);
	// En qué categorías tiene productos, de la que más a la que menos.
	const porCategoria = new Map<string, number>();
	for (const p of suyos) porCategoria.set(p.categoria, (porCategoria.get(p.categoria) ?? 0) + 1);
	const categorias = [...porCategoria]
		.map(([slug, n]) => ({
			slug,
			n,
			nombre: v.catalogo.categorias.find((c) => c.slug === slug)?.nombre ?? slug
		}))
		.sort((a, b) => b.n - a.n);

	return {
		marca: marca.marca,
		total: marca.n,
		categorias,
		desde: Math.min(...suyos.map((p) => p.precio)),
		productos: paraMandar(v, suyos.slice(0, TOPE))
	};
};
