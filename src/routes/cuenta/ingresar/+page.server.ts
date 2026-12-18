import { fail, redirect } from '@sveltejs/kit';
import {
	hlCuenta,
	ponerMailPorVerificar,
	ponerPrueba,
	ponerSesion,
	SIN_RESPUESTA,
	volverSeguro,
	type RespuestaCuenta
} from '$lib/server/cuenta';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { cliente } = await parent();
	const volver = volverSeguro(url.searchParams.get('volver'));
	if (cliente) redirect(303, volver);
	return { volver };
};

export const actions: Actions = {
	default: async (evento) => {
		const f = await evento.request.formData();
		const email = String(f.get('email') ?? '').trim();
		const clave = String(f.get('clave') ?? '');
		const volver = volverSeguro(String(f.get('volver') ?? ''));
		const r = await hlCuenta<RespuestaCuenta>(evento, 'ingresar', { email, clave });
		const c = r.cuerpo;
		if (c?.ok && c.sesion) {
			ponerSesion(evento.cookies, evento.url, c.sesion, c.cliente?.nombre ?? '');
			redirect(303, volver);
		}
		// La contraseña es la suya pero no confirmó el mail: HL le mandó un código nuevo.
		if (c?.motivo === 'verificar') {
			ponerMailPorVerificar(evento.cookies, evento.url, email.toLowerCase());
			ponerPrueba(evento.cookies, evento.url, c.prueba);
			redirect(303, `/cuenta/verificar?volver=${encodeURIComponent(volver)}&aviso=sin_verificar`);
		}
		return fail(r.cuerpo ? r.status : 502, { email, mensaje: c?.mensaje ?? SIN_RESPUESTA });
	}
};
