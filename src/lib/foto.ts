// Los tamaños de las fotos. HL guarda cada foto y, aparte, dos copias en AVIF: la chica (640 px,
// para tarjetas y listas) y la grande (1600 px, para la ficha). Las imágenes de la portada tienen
// la grande y, la del celular, también la chica. Las direcciones salen de la
// original (`…/tienda/<ruta>` → `…/tienda/chicas/<ruta>.avif`): si cambia
// `src/lib/tienda/tamanosFoto.ts` en HL, se cambia acá.
//
// La original se usa para compartir y para Google (las redes no abren AVIF), para una foto que
// todavía no tiene las copias y para un navegador que no las abre (`volverAOriginal`).
//
// **Las copias se piden al dominio de la tienda** (`/fotos/chicas/<ruta>.avif`, que sirve
// `src/routes/fotos`): el almacenamiento es otro dominio, y abrirle una conexión aparte demoraba
// la primera foto. La original se sigue pidiendo al almacenamiento, así que la vuelta atrás de
// `volverAOriginal` no depende de esa ruta.
const BASE = '/object/public/tienda/';
const PROPIA = '/fotos/';
const COPIA = /^\/fotos\/(?:chicas|grandes)\/(.+)\.avif$/;

// Dónde está el almacenamiento (`https://….supabase.co/storage/v1/object/public/tienda/`): se
// aprende de la primera original que pasa por acá, para poder volver de una copia a su original.
// Es uno solo por sitio, así que no importa que lo compartan todos los pedidos del servidor.
let almacen = '';

function copia(url: string, carpeta: 'chicas' | 'grandes') {
	const corte = url.indexOf(BASE);
	if (corte < 0) return url;
	almacen = url.slice(0, corte + BASE.length);
	return `${PROPIA}${carpeta}/${url.slice(corte + BASE.length)}.avif`;
}

export const chica = (url: string) => copia(url, 'chicas');
export const grande = (url: string) => copia(url, 'grandes');
/** La foto original de una copia; una que ya es original queda igual. */
export const original = (url: string) =>
	almacen && COPIA.test(url) ? url.replace(COPIA, `${almacen}$1`) : url;
/** La chica de una grande (la miniatura de la galería); una original queda igual. */
export const chicaDeGrande = (url: string) =>
	url.startsWith(`${PROPIA}grandes/`) ? url.replace(`${PROPIA}grandes/`, `${PROPIA}chicas/`) : url;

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
