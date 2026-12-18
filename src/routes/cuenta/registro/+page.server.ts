import { fail, redirect } from '@sveltejs/kit';
import {
	hlCuenta,
	ponerMailPorVerificar,
	ponerPrueba,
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
		const nombre = String(f.get('nombre') ?? '').trim();
		const email = String(f.get('email') ?? '').trim();
		const clave = String(f.get('clave') ?? '');
		const terminos = f.get('terminos') === 'on';
		const volver = volverSeguro(String(f.get('volver') ?? ''));
		const r = await hlCuenta<RespuestaCuenta>(evento, 'registro', {
			nombre,
			email,
			clave,
			terminos
		});
		const c = r.cuerpo;
		// Siempre la misma respuesta, tenga cuenta o no ese mail: al dueño le llega un aviso.
		if (c?.ok) {
			ponerMailPorVerificar(evento.cookies, evento.url, email.toLowerCase());
			ponerPrueba(evento.cookies, evento.url, c.prueba);
			redirect(303, `/cuenta/verificar?volver=${encodeURIComponent(volver)}`);
		}
		return fail(r.cuerpo ? r.status : 502, {
			nombre,
			email,
			terminos,
			errores: c?.errores ?? {},
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA)
		});
	}
};
