// Dar de baja la cuenta. No se puede con un pedido en curso (pendiente de pago o pagado sin
// entregar): primero se muestran cuáles. Los pedidos no se borran; una cuenta nueva con el mismo
// mail arranca de cero (lo decide HL).
import { fail } from '@sveltejs/kit';
import {
	borrarSesion,
	hlCuenta,
	pedirIngreso,
	SIN_RESPUESTA,
	type RespuestaCuenta
} from '$lib/server/cuenta';
import type { PedidoDeCuenta } from '$lib/estadoPedido';
import type { Actions, PageServerLoad } from './$types';

// Recién dada de baja ya no hay sesión, y el load (que corre otra vez después de la acción) mandaría
// a ingresar. Esta marca, que dura unos minutos y sólo ve esta página, deja mostrar «Diste de baja».
const HECHA = 'tienda_baja_hecha';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente && evento.cookies.get(HECHA)) {
		evento.cookies.delete(HECHA, { path: '/cuenta/baja' });
		return { enCurso: [] as PedidoDeCuenta[], hecha: true };
	}
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean; pedidos?: PedidoDeCuenta[] }>(evento, 'baja');
	if (r.status === 401) pedirIngreso(evento);
	return {
		// null: no se pudo saber si hay pedidos en curso, y entonces no se ofrece la baja.
		enCurso: r.status === 200 && r.cuerpo?.ok ? (r.cuerpo.pedidos ?? []) : null,
		hecha: false
	};
};

export const actions: Actions = {
	default: async (evento) => {
		const f = await evento.request.formData();
		const r = await hlCuenta<RespuestaCuenta>(evento, 'baja', {
			clave: String(f.get('clave') ?? '')
		});
		if (r.status === 401) pedirIngreso(evento);
		const c = r.cuerpo;
		if (c?.ok) {
			borrarSesion(evento.cookies, evento.url);
			evento.cookies.set(HECHA, '1', {
				path: '/cuenta/baja',
				httpOnly: true,
				sameSite: 'lax',
				secure: evento.url.protocol === 'https:',
				maxAge: 300
			});
			return { hecha: true };
		}
		if (c?.motivo === 'pedidos') return fail(409, { hecha: false, enCurso: c.pedidos ?? [] });
		return fail(c ? r.status : 502, {
			hecha: false,
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA),
			errores: c?.errores ?? {}
		});
	}
};
