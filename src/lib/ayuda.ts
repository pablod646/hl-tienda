// La limpieza del HTML de las páginas de ayuda: `limpiarHtml` más los enlaces a páginas del
// propio sitio (`/arrepentimiento`). Se limpia al guardar en HL y otra vez acá, en el servidor
// del sitio, que es la barrera de verdad.
// COPIA de `limpiarAyuda` de `src/lib/tienda/ayuda.ts` del repo de HL: si cambia allá, se copia acá.

import { limpiarHtml } from './descripcion';

// Un enlace a una página del propio sitio: `limpiarHtml` sólo deja pasar direcciones completas,
// así que se lo disfraza de una para la limpieza y después se lo devuelve (sin `target`: se abre
// en la misma pestaña). `//otro.com` y `/\otro.com` no son internos, y
// tampoco una ruta con espacios, tabs o saltos de línea: el navegador los saca de la dirección y
// `/<tab>/otro.com` terminaría abriendo otro sitio.
const INTERNO = 'https://interno.invalid';
const HREF_INTERNO = /(<a\b[^>]*?\bhref\s*=\s*)(["'])\s*(\/(?![/\\])[^"'\s\\<>]*)\2/gi;
const ENLACE_INTERNO = new RegExp(
	`<a href="${INTERNO.replace(/\./g, '\\.')}(/[^"]*)" target="_blank" rel="noopener nofollow">`,
	'g'
);

/** `limpiarHtml` + enlaces a páginas del sitio. Es la única limpieza de las páginas de ayuda. */
export function limpiarAyuda(html: string): string {
	const marcado = html.replace(
		HREF_INTERNO,
		(_m, antes: string, q: string, ruta: string) => `${antes}${q}${INTERNO}${ruta}${q}`
	);
	return limpiarHtml(marcado).replace(ENLACE_INTERNO, '<a href="$1">');
}
