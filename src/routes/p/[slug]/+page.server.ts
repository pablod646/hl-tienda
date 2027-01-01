import { error, redirect } from '@sveltejs/kit';
import { leerRuta, rutaProducto } from '$lib/rutas';
import { relacionadosDe } from '$lib/busqueda';
import { leerVigente, paraMandar } from '$lib/server/busqueda';
import type { PageServerLoad } from './$types';

// La ficha trae ESE producto completo (con su descripción, su ficha técnica y sus videos) y sus
// relacionados, resumidos. También si no tiene stock: quien entra directo la ve como pausada.
//
// Un producto que no existe (o que se despublicó) tiene que contestar 404 de verdad: una página
// «no encontramos ese producto» con 200 la toma Google como una página válida y vacía.
export const load: PageServerLoad = async ({ params, url, depends }) => {
	depends('tienda:catalogo');
	const v = await leerVigente();
	// Sin catálogo no se sabe si existe: el layout muestra el aviso y la respuesta es un 503.
	if (v.caido) return { sinDatos: true as const };
	const producto = v.porSlug.get(params.slug);
	// Llegó acá como producto (ver `hooks.ts`), pero con el catálogo recién leído es una categoría
	// nueva: se vuelve a pedir, y ahora va a su listado.
	if (!producto && leerRuta(url.pathname)?.tipo === 'listado')
		throw redirect(307, url.pathname + url.search);
	if (!producto) throw error(404, 'Este producto ya no está disponible.');
	// Su dirección lleva la categoría de hoy (`/martillos/…`): la anterior (`/p/…`) y la de una
	// categoría que ya no es la suya van a ella, para siempre.
	const destino = rutaProducto(producto);
	if (url.pathname !== destino) throw redirect(301, destino);
	return { producto, relacionados: paraMandar(v, relacionadosDe(v.visibles, producto)) };
};
