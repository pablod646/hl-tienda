import { leerPortada } from '$lib/server/portada';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ depends }) => {
	depends('tienda:catalogo');
	return { slides: await leerPortada() };
};
