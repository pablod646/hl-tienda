// La cuenta del cliente: el resumen (los últimos pedidos y los datos). La sesión la valida HL en
// cada visita: si venció o se cerró en otro dispositivo (por ejemplo, al cambiar la contraseña),
// se borran las cookies y se pide entrar.
import { hlCuenta, pedirIngreso } from '$lib/server/cuenta';
import type { PedidoDeCuenta } from '$lib/estadoPedido';
import type { PageServerLoad } from './$types';

export type ClienteCuenta = {
	nombre: string;
	email: string;
	telefono: string | null;
	documento: string | null;
};

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const [yo, lista] = await Promise.all([
		hlCuenta<{ ok: boolean; cliente?: ClienteCuenta }>(evento, 'yo'),
		hlCuenta<{ ok: boolean; pedidos?: PedidoDeCuenta[]; siguiente?: number | null }>(
			evento,
			'pedidos?limite=3'
		)
	]);
	if (yo.status === 401 || lista.status === 401) pedirIngreso(evento);
	// HL no contestó: la sesión sigue; cada bloque dice lo suyo.
	return {
		datos: yo.status === 200 && yo.cuerpo?.cliente ? yo.cuerpo.cliente : null,
		pedidos: lista.status === 200 && lista.cuerpo?.ok ? (lista.cuerpo.pedidos ?? []) : null,
		hayMas: lista.status === 200 && !!lista.cuerpo?.siguiente
	};
};
