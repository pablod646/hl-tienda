import { leerCatalogo } from '$lib/server/catalogo';
import { datosDeHl } from '$lib/server/hl';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => {
	const [catalogo, { envios, cuotas }] = await Promise.all([leerCatalogo(), datosDeHl()]);
	// `ahora`: la hora de la tienda, para que las ofertas no dependan del reloj del dispositivo.
	return { ...catalogo, envios, cuotas, ahora: Date.now() };
};
