// «Olvidé mi contraseña»: se pide un código por mail y con él se elige otra. Con el botón del
// mail (`?t=`) alcanza con escribir la nueva. Elegirla deja al cliente adentro y cierra las
// sesiones que tuviera abiertas en otros dispositivos.
import { fail, redirect } from '@sveltejs/kit';
import {
	hlCuenta,
	ponerSesion,
	SIN_RESPUESTA,
	volverSeguro,
	type RespuestaCuenta
} from '$lib/server/cuenta';
import type { Actions, PageServerLoad } from './$types';

const enlaceValido = (t: string | null) => !!t && /^[A-Za-z0-9_-]{40,64}$/.test(t);

export const load: PageServerLoad = async ({ url }) => {
	const t = url.searchParams.get('t');
	return {
		volver: volverSeguro(url.searchParams.get('volver')),
		enlace: enlaceValido(t) ? t : null
	};
};

export const actions: Actions = {
	pedir: async (evento) => {
		const f = await evento.request.formData();
		const email = String(f.get('email') ?? '')
			.trim()
			.toLowerCase();
		const r = await hlCuenta<RespuestaCuenta>(evento, 'olvide', { email });
		const c = r.cuerpo;
		// Siempre lo mismo, tenga cuenta o no: la página no dice qué mails son clientes.
		if (c?.ok) return { email, pedido: true };
		return fail(r.cuerpo ? r.status : 502, {
			email,
			pedido: false,
			motivo: c?.motivo ?? 'error',
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA),
			errores: c?.errores ?? {}
		});
	},
	cambiar: async (evento) => {
		const f = await evento.request.formData();
		const email = String(f.get('email') ?? '')
			.trim()
			.toLowerCase();
		const enlace = String(f.get('enlace') ?? '');
		const volver = volverSeguro(String(f.get('volver') ?? ''));
		const r = await hlCuenta<RespuestaCuenta>(
			evento,
			'restablecer',
			enlace
				? { enlace, clave: String(f.get('clave') ?? '') }
				: { email, codigo: String(f.get('codigo') ?? ''), clave: String(f.get('clave') ?? '') }
		);
		const c = r.cuerpo;
		if (c?.ok && c.sesion) {
			ponerSesion(evento.cookies, evento.url, c.sesion, c.cliente?.nombre ?? '');
			redirect(303, volver);
		}
		return fail(r.cuerpo ? r.status : 502, {
			email,
			pedido: !enlace,
			motivo: c?.motivo ?? 'error',
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA),
			errores: c?.errores ?? {}
		});
	}
};
