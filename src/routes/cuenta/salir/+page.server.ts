// Salir: HL cierra la sesión y el sitio borra sus cookies. Se llega sólo con un POST (el «Salir»
// del menú de la cuenta); abrir la dirección lleva a la cuenta.
import { redirect } from '@sveltejs/kit';
import { borrarSesion, hlCuenta } from '$lib/server/cuenta';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/cuenta');

export const actions: Actions = {
	default: async (evento) => {
		// Aunque HL no conteste, la sesión se va de este navegador (y vence sola en HL).
		await hlCuenta(evento, 'salir', {});
		borrarSesion(evento.cookies, evento.url);
		redirect(303, '/');
	}
};
