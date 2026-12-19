import { error } from '@sveltejs/kit';
import { relacionadosDe } from '$lib/busqueda';
import { leerVigente, paraMandar } from '$lib/server/busqueda';
import type { PageServerLoad } from './$types';

// La ficha trae ESE producto completo (con su descripción, su ficha técnica y sus videos) y sus
// relacionados, resumidos. También si no tiene stock: quien entra directo la ve como pausada.
//
// Un producto que no existe (o que se despublicó) tiene que contestar 404 de verdad: una página
// «no encontramos ese producto» con 200 la toma Google como una página válida y vacía.
export const load: PageServerLoad = async ({ params, depends }) => {
	depends('tienda:catalogo');
	const v = await leerVigente();
	// Sin catálogo no se sabe si existe: el layout muestra el aviso y la respuesta es un 503.
	if (v.caido) return { sinDatos: true as const };
	const producto = v.porSlug.get(params.slug);
	if (!producto) throw error(404, 'Este producto ya no está disponible.');
	return { producto, relacionados: paraMandar(v, relacionadosDe(v.visibles, producto)) };
};
