// Mis pedidos: todas las compras del mail de la cuenta (también las que se hicieron sin cuenta),
// de a 20. Los intentos abandonados (vencidos sin pagar, cancelados sin pagar) no se listan: los
// filtra HL.
import { hlCuenta, pedirIngreso } from '$lib/server/cuenta';
import type { PedidoDeCuenta } from '$lib/estadoPedido';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean; pedidos?: PedidoDeCuenta[]; siguiente?: number | null }>(
		evento,
		'pedidos?limite=20'
	);
	if (r.status === 401) pedirIngreso(evento);
	const ok = r.status === 200 && r.cuerpo?.ok;
	return {
		pedidos: ok ? (r.cuerpo?.pedidos ?? []) : null,
		siguiente: ok ? (r.cuerpo?.siguiente ?? null) : null
	};
};
