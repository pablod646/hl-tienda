import type { Reroute } from '@sveltejs/kit';
import { paginaDe } from '$lib/rutas';

// Una categoría (`/herramientas-manuales/martillos`) la dibuja la página del listado y un producto
// (`/martillos/martillo-…`), la de la ficha: la dirección que se ve no cambia. Qué es cada una lo
// dice `$lib/rutas` con las categorías de hoy: el navegador las recibe con la página y el servidor
// las lee al arrancar (`init` en `hooks.server.ts`) y cada vez que relee el catálogo.
//
// Si una categoría es tan nueva que este servidor todavía no la conoce, la dirección cae en la
// página equivocada; ésa lee el catálogo, lo nota y vuelve a pedir la misma dirección.
export const reroute: Reroute = ({ url }) => paginaDe(url.pathname) ?? undefined;
