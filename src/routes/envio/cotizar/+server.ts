// Cuánto cuesta mandar el carrito a un destino: se le pregunta a HL, que lo cotiza con todos los
// transportistas (a domicilio, las opciones de cada correo; a una sucursal, los puntos, cada uno
// con su precio). Al confirmar la compra HL lo cotiza de nuevo.
import { json } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const e = await request.json().catch(() => null);
	if (!e || typeof e !== 'object') return json({ ok: false }, { status: 400 });
	const r = await hl('/api/tienda/envio/cotizar', {
		method: 'POST',
		body: { items: e.items, entrega: e.entrega, destino: e.destino }
	});
	return json(
		r.cuerpo ?? {
			ok: false,
			motivo: 'error',
			mensaje: 'No pudimos calcular el envío. Probá de nuevo en un momento.'
		}
	);
};
