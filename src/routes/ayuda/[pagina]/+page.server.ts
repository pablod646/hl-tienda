import { error } from '@sveltejs/kit';
import { esPaginaAyuda, leerAyuda } from '$lib/server/ayuda';
import type { PageServerLoad } from './$types';

/** «18 de diciembre de 2026», con el día de la Argentina. */
const fechaLarga = (iso: string | null) =>
	iso
		? new Date(iso).toLocaleDateString('es-AR', {
				day: 'numeric',
				month: 'long',
				year: 'numeric',
				timeZone: 'America/Argentina/Buenos_Aires'
			})
		: null;

// Envíos, cambios y garantía: los textos se escriben en HL. Si HL no contesta y no quedó ninguna
// copia, la página contesta 503 (ver +error.svelte): es un problema del momento, no un 404.
export const load: PageServerLoad = async ({ params }) => {
	if (!esPaginaAyuda(params.pagina)) error(404, 'No encontramos esa página.');
	const ayuda = await leerAyuda();
	const pagina = ayuda?.paginas[params.pagina];
	if (!ayuda || !pagina) error(503, 'No pudimos cargar esta página. Probá de nuevo en un momento.');
	return { clave: params.pagina, pagina, actualizado: fechaLarga(ayuda.actualizado) };
};
