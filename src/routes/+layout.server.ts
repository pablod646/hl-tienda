import { leerCatalogo } from '$lib/server/catalogo';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => leerCatalogo();
