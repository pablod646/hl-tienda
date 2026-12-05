import { leerCatalogo } from '$lib/server/catalogo';
import { enviosDeHl } from '$lib/server/hl';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => {
	const [catalogo, envios] = await Promise.all([leerCatalogo(), enviosDeHl()]);
	return { ...catalogo, envios };
};
