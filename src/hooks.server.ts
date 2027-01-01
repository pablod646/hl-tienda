import type { Handle, ServerInit } from '@sveltejs/kit';
import { leerCatalogo } from '$lib/server/catalogo';
import { destinoDeVieja } from '$lib/server/viejas';
import { seIndexa, sinCatalogo } from '$lib/sitio';

// Las direcciones de categorías y productos se resuelven con las categorías de hoy (`hooks.ts`):
// se leen antes de atender la primera visita. Si la base no contesta, el sitio arranca igual.
export const init: ServerInit = async () => {
	try {
		await leerCatalogo();
	} catch (e) {
		console.error('[rutas] no se pudo leer el catálogo al arrancar', e);
	}
};

// Lo que no tiene que aparecer en Google lleva el encabezado «noindex»: todo el sitio mientras
// no haya dominio definitivo (PUBLIC_SITIO_URL), y siempre el carrito, el pago, los pedidos y
// la cuenta. Va como encabezado para que valga también para lo que no es una página.
export const handle: Handle = async ({ event, resolve }) => {
	// Las direcciones de la tienda anterior van a su equivalente. Permanente, para que Google pase
	// a la nueva; el navegador la recuerda sólo un día, porque el destino depende del catálogo.
	const { method } = event.request;
	// Las fotos no son direcciones de la tienda anterior ni necesitan el catálogo.
	if (event.url.pathname.startsWith('/fotos/')) return resolve(event);
	if (method === 'GET' || method === 'HEAD') {
		const destino = await destinoDeVieja(event.url.pathname);
		if (destino)
			return new Response(null, {
				status: 301,
				headers: { location: destino, 'cache-control': 'public, max-age=86400' }
			});
	}
	// En la ficha, las dos tipografías del título y del texto se piden de entrada: si llegan
	// después de dibujar, el resumen cambia de renglones y el precio y los botones bajan (Google
	// lo medía como un salto de la página). Sólo ahí, para no competir con la foto en las demás.
	const enFicha = event.route.id === '/p/[slug]';
	let res = await resolve(event, {
		preload: ({ type, path }) =>
			type === 'js' ||
			type === 'css' ||
			(enFicha && type === 'font' && /geist-sans-latin-(400|600)-normal\.[^.]+\.woff2$/.test(path))
	});
	// Sin catálogo la página dice que la tienda tiene un problema, y lo contesta como un 503:
	// así Google vuelve más tarde en vez de tomar la página por buena (o los productos por
	// borrados). La página de un pedido no necesita el catálogo y sigue igual; los datos que pide
	// el navegador al navegar tampoco (los tiene que poder leer para mostrar el aviso).
	if (event.locals.catalogoCaido && !event.isDataRequest && !sinCatalogo(event.url.pathname)) {
		res = new Response(res.body, { status: 503, headers: res.headers });
		res.headers.set('retry-after', '120');
		res.headers.set('cache-control', 'no-store');
	}
	if (!seIndexa(event.url) || res.status === 503)
		res.headers.set('x-robots-tag', 'noindex, nofollow');
	return res;
};
