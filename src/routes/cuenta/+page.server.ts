// La cuenta del cliente. La sesión la valida HL en cada visita: si venció o se cerró en otro
// dispositivo (por ejemplo, al cambiar la contraseña), se borran las cookies y se pide entrar.
import { redirect } from '@sveltejs/kit';
import { borrarSesion, hlCuenta } from '$lib/server/cuenta';
import type { PageServerLoad } from './$types';

export type ClienteCuenta = {
	nombre: string;
	email: string;
	telefono: string | null;
	documento: string | null;
};

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) redirect(303, '/cuenta/ingresar');
	const r = await hlCuenta<{ ok: boolean; cliente?: ClienteCuenta }>(evento, 'yo');
	if (r.status === 401) {
		borrarSesion(evento.cookies, evento.url);
		redirect(303, '/cuenta/ingresar');
	}
	// HL no contestó: la sesión sigue, sólo que hoy no se pueden mostrar los datos.
	return { datos: r.status === 200 && r.cuerpo?.cliente ? r.cuerpo.cliente : null };
};
