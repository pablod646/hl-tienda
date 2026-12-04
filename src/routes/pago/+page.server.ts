import { hl } from '$lib/server/hl';
import type { PageServerLoad } from './$types';

/** Con qué se puede pagar hoy (lo dice HL). `null` = el pago todavía no está conectado. */
export const load: PageServerLoad = async () => {
	const r = await hl<{ medios: { mercadopago: boolean; transferencia: boolean } }>(
		'/api/tienda/pedidos'
	);
	return { medios: r.status === 200 ? (r.cuerpo?.medios ?? null) : null };
};
