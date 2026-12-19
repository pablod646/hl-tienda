// Cambiar la contraseña desde la cuenta: pide la actual. HL cierra las otras sesiones y le da a
// ésta un token nuevo (se rota al cambiar la credencial).
import { fail, redirect } from '@sveltejs/kit';
import {
	clienteDeCookies,
	hlCuenta,
	pedirIngreso,
	ponerSesion,
	SIN_RESPUESTA,
	type RespuestaCuenta
} from '$lib/server/cuenta';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	return {};
};

export const actions: Actions = {
	default: async (evento) => {
		const f = await evento.request.formData();
		const r = await hlCuenta<RespuestaCuenta>(evento, 'clave', {
			actual: String(f.get('actual') ?? ''),
			clave: String(f.get('clave') ?? '')
		});
		if (r.status === 401) pedirIngreso(evento);
		const c = r.cuerpo;
		if (c?.ok && c.sesion) {
			const nombre = clienteDeCookies(evento.cookies, evento.url)?.nombre ?? '';
			ponerSesion(evento.cookies, evento.url, c.sesion, nombre);
			redirect(303, '/cuenta/datos?clave=cambiada');
		}
		return fail(c ? r.status : 502, {
			// Sin respuesta, el cambio pudo haber entrado igual: se dice cómo seguir.
			mensaje:
				c?.motivo === 'datos'
					? null
					: (c?.mensaje ??
						`${SIN_RESPUESTA} Si después no podés entrar, probá con la contraseña nueva.`),
			errores: c?.errores ?? {}
		});
	}
};
