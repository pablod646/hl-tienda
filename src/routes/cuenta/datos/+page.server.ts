// Mis datos: nombre, teléfono y DNI/CUIT (se precargan al comprar). El mail no se cambia todavía.
import { fail } from '@sveltejs/kit';
import { hlCuenta, pedirIngreso, ponerNombre, SIN_RESPUESTA } from '$lib/server/cuenta';
import type { ClienteCuenta } from '../+page.server';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean; cliente?: ClienteCuenta }>(evento, 'yo');
	if (r.status === 401) pedirIngreso(evento);
	return {
		datos: r.status === 200 && r.cuerpo?.cliente ? r.cuerpo.cliente : null,
		// Se viene de cambiar la contraseña: se avisa una vez.
		claveCambiada: evento.url.searchParams.get('clave') === 'cambiada'
	};
};

export const actions: Actions = {
	default: async (evento) => {
		const f = await evento.request.formData();
		const valores = {
			nombre: String(f.get('nombre') ?? '').trim(),
			telefono: String(f.get('telefono') ?? '').trim(),
			documento: String(f.get('documento') ?? '').trim()
		};
		const r = await hlCuenta<{
			ok: boolean;
			motivo?: string;
			errores?: Record<string, string>;
			cliente?: ClienteCuenta;
		}>(evento, 'datos', valores);
		if (r.status === 401) pedirIngreso(evento);
		const c = r.cuerpo;
		if (c?.ok && c.cliente) {
			ponerNombre(evento.cookies, evento.url, c.cliente.nombre);
			return { guardado: true, valores: c.cliente };
		}
		return fail(c ? r.status : 502, {
			guardado: false,
			valores,
			mensaje: c?.motivo === 'datos' ? null : SIN_RESPUESTA,
			errores: c?.errores ?? {}
		});
	}
};
