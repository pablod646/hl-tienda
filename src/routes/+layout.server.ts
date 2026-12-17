import { leerCatalogo } from '$lib/server/catalogo';
import { datosDeHl } from '$lib/server/hl';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends, locals }) => {
	// El navegador vuelve a pedirlo (`invalidate`) cuando lo que tiene quedó viejo: ver +layout.svelte.
	depends('tienda:catalogo');
	const [catalogo, { envios, cuotas, apariencia }] = await Promise.all([
		leerCatalogo(),
		datosDeHl()
	]);
	// Para que `hooks.server.ts` conteste 503: la página se dibuja igual, con el aviso.
	locals.catalogoCaido = catalogo.caido;
	// `ahora`: la hora de la tienda, para que las ofertas no dependan del reloj del dispositivo.
	return { ...catalogo, envios, cuotas, apariencia, ahora: Date.now() };
};
