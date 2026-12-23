// Los tamaños de las fotos. HL guarda cada foto y, aparte, dos copias en AVIF: la chica (640 px,
// para tarjetas y listas) y la grande (1600 px, para la ficha). Las imágenes de la portada tienen sólo
// la grande. Las direcciones salen de la
// original (`…/tienda/<ruta>` → `…/tienda/chicas/<ruta>.avif`): si cambia
// `src/lib/tienda/tamanosFoto.ts` en HL, se cambia acá.
//
// La original se usa para compartir y para Google (las redes no abren AVIF), para una foto que
// todavía no tiene las copias y para un navegador que no las abre (`volverAOriginal`).
const BASE = '/object/public/tienda/';
const COPIA = /(\/object\/public\/tienda\/)(?:chicas|grandes)\/(.+)\.avif$/;

const copia = (url: string, carpeta: 'chicas' | 'grandes') =>
	url.includes(BASE) ? url.replace(BASE, `${BASE}${carpeta}/`) + '.avif' : url;

export const chica = (url: string) => copia(url, 'chicas');
export const grande = (url: string) => copia(url, 'grandes');
/** La foto original de una copia; una que ya es original queda igual. */
export const original = (url: string) => url.replace(COPIA, '$1$2');
/** La chica de una grande (la miniatura de la galería); una original queda igual. */
export const chicaDeGrande = (url: string) =>
	COPIA.test(url) ? url.replace(`${BASE}grandes/`, `${BASE}chicas/`) : url;

function cambiar(img: EventTarget | null) {
	if (!(img instanceof HTMLImageElement)) return;
	const src = img.getAttribute('src') ?? '';
	if (original(src) !== src) img.src = original(src);
}

/**
 * Una copia que no abre (el navegador no conoce AVIF, o falta el archivo) se cambia por la
 * original. Para todo el sitio: se instala una vez, en el layout. Devuelve cómo desinstalarlo.
 */
export function volverAOriginal(): () => void {
	const alFallar = (e: Event) => cambiar(e.target);
	// El error de una imagen no sube por la página: se escucha al bajar (captura).
	document.addEventListener('error', alFallar, true);
	// Las que fallaron antes de que la página se armara no vuelven a avisar.
	for (const img of document.images) if (img.complete && !img.naturalWidth) cambiar(img);
	return () => document.removeEventListener('error', alFallar, true);
}
