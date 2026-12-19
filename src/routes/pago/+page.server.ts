import { hl } from '$lib/server/hl';
import { borrarSesion, hlCuenta } from '$lib/server/cuenta';
import type { ParaPagar } from '$lib/cuentaDatos';
import type { PageServerLoad } from './$types';

/**
 * Con qué se puede pagar hoy (lo dice HL; `null` = el pago todavía no está conectado) y, con la
 * sesión iniciada, lo que se precompleta: datos, facturación y direcciones guardadas. Si eso no
 * se puede leer, se paga igual (`cuenta: null` y un aviso); si la sesión venció, como invitado.
 */
export const load: PageServerLoad = async (evento) => {
	const { cliente, datosCuenta } = await evento.parent();
	const [r, c] = await Promise.all([
		hl<{ medios: { mercadopago: boolean; transferencia: boolean } }>('/api/tienda/pedidos'),
		cliente && datosCuenta ? hlCuenta<{ ok: boolean } & ParaPagar>(evento, 'pagar') : null
	]);
	if (c?.status === 401) borrarSesion(evento.cookies, evento.url);
	return {
		medios: r.status === 200 ? (r.cuerpo?.medios ?? null) : null,
		cuenta: c?.status === 200 && c.cuerpo?.ok ? (c.cuerpo as ParaPagar) : null,
		sinCuenta: !!c && c.status !== 200 && c.status !== 401,
		sesionVencida: c?.status === 401
	};
};
