import { leerCatalogo } from '$lib/server/catalogo';
import { enviosDeHl } from '$lib/server/hl';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => {
	const [catalogo, envios] = await Promise.all([leerCatalogo(), enviosDeHl()]);
	// `ahora`: la hora de la tienda, para que las ofertas no dependan del reloj del dispositivo.
	return { ...catalogo, envios, ahora: Date.now() };
};
