import { error } from '@sveltejs/kit';
import { leerCatalogo } from '$lib/server/catalogo';
import type { PageServerLoad } from './$types';

// Un producto que no existe (o que se pausó) tiene que contestar 404 de verdad: una página
// «no encontramos ese producto» con 200 la toma Google como una página válida y vacía.
export const load: PageServerLoad = async ({ params, depends }) => {
	depends('tienda:catalogo');
	const { productos, caido } = await leerCatalogo();
	// Sin catálogo no se sabe si existe: el layout muestra el aviso y la respuesta es un 503.
	if (caido) return;
	if (!productos.some((p) => p.slug === params.slug))
		throw error(404, 'Este producto ya no está disponible.');
};
