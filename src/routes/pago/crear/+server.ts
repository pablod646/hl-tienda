// El navegador confirma la compra: se le pasa a HL qué quiere (publicaciones y cantidades), los
// datos del comprador y el total que vio. Los precios los vuelve a calcular HL.
import { json } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url }) => {
	const e = await request.json().catch(() => null);
	if (!e || typeof e !== 'object') return json({ ok: false, motivo: 'error' }, { status: 400 });
	const r = await hl('/api/tienda/pedidos', {
		method: 'POST',
		body: {
			medio: e.medio,
			comprador: e.comprador,
			items: e.items,
			entrega: e.entrega,
			destino: e.destino,
			total: e.total,
			anterior: e.anterior,
			sitio: url.origin
		}
	});
	return json(
		r.cuerpo ?? {
			ok: false,
			motivo: 'error',
			mensaje: 'No pudimos tomar el pedido. Probá de nuevo en un momento.'
		},
		{ status: r.cuerpo ? r.status : 502 }
	);
};
