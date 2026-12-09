import type { Handle } from '@sveltejs/kit';
import { seIndexa } from '$lib/sitio';

// Lo que no tiene que aparecer en Google lleva el encabezado «noindex»: todo el sitio mientras
// no haya dominio definitivo (PUBLIC_SITIO_URL), y siempre el carrito, el pago, los pedidos y
// la cuenta. Va como encabezado para que valga también para lo que no es una página.
export const handle: Handle = async ({ event, resolve }) => {
	const res = await resolve(event);
	if (!seIndexa(event.url)) res.headers.set('x-robots-tag', 'noindex, nofollow');
	return res;
};
