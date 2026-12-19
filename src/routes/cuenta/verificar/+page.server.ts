// Confirmar el mail: con el código de 6 números o con el botón del mail. El enlace del mail no
// confirma solo al abrirse: los programas de correo abren los enlaces para revisarlos, así que
// la página muestra un botón. Desde el navegador donde se eligió la contraseña alcanza con eso
// (lo prueba la cookie `tienda_prueba`); desde otro, HL pide también la contraseña, porque
// tener el mail solo no prueba que la cuenta sea de quien la confirma.
import { fail, redirect } from '@sveltejs/kit';
import {
	hlCuenta,
	leerPrueba,
	mailPorVerificar,
	ponerMailPorVerificar,
	ponerSesion,
	SIN_RESPUESTA,
	volverSeguro,
	type RespuestaCuenta
} from '$lib/server/cuenta';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

const enlaceValido = (t: string | null) => !!t && /^[A-Za-z0-9_-]{40,64}$/.test(t);

export const load: PageServerLoad = async ({ parent, url, cookies }) => {
	const { cliente } = await parent();
	const volver = volverSeguro(url.searchParams.get('volver'));
	if (cliente) redirect(303, volver);
	const t = url.searchParams.get('t');
	return {
		volver,
		enlace: enlaceValido(t) ? t : null,
		email: mailPorVerificar(cookies, url),
		conPrueba: !!leerPrueba(cookies, url),
		sinVerificar: url.searchParams.get('aviso') === 'sin_verificar'
	};
};

async function entrar(evento: RequestEvent, cuerpo: Record<string, unknown>, email: string) {
	const volver = volverSeguro(String(cuerpo.volver ?? ''));
	delete cuerpo.volver;
	const prueba = leerPrueba(evento.cookies, evento.url);
	const r = await hlCuenta<RespuestaCuenta>(evento, 'verificar', {
		...cuerpo,
		...(prueba ? { prueba } : {})
	});
	const c = r.cuerpo;
	if (c?.ok && c.sesion) {
		ponerSesion(evento.cookies, evento.url, c.sesion, c.cliente?.nombre ?? '');
		redirect(303, volver);
	}
	return fail(r.cuerpo ? r.status : 502, {
		email,
		motivo: c?.motivo ?? 'error',
		mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA),
		errores: c?.errores ?? {}
	});
}

export const actions: Actions = {
	codigo: async (evento) => {
		const f = await evento.request.formData();
		const email = String(f.get('email') ?? '')
			.trim()
			.toLowerCase();
		if (email) ponerMailPorVerificar(evento.cookies, evento.url, email);
		return entrar(
			evento,
			{
				email,
				codigo: String(f.get('codigo') ?? ''),
				clave: String(f.get('clave') ?? ''),
				volver: f.get('volver')
			},
			email
		);
	},
	enlace: async (evento) => {
		const f = await evento.request.formData();
		return entrar(
			evento,
			{
				enlace: String(f.get('enlace') ?? ''),
				clave: String(f.get('clave') ?? ''),
				volver: f.get('volver')
			},
			''
		);
	},
	reenviar: async (evento) => {
		const f = await evento.request.formData();
		const email = String(f.get('email') ?? '')
			.trim()
			.toLowerCase();
		const r = await hlCuenta<RespuestaCuenta>(evento, 'reenviar', { email });
		const c = r.cuerpo;
		if (c?.ok) {
			ponerMailPorVerificar(evento.cookies, evento.url, email);
			return { email, reenviado: true };
		}
		return fail(r.cuerpo ? r.status : 502, {
			email,
			motivo: c?.motivo ?? 'error',
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA),
			errores: c?.errores ?? {}
		});
	}
};
