// «Ver más» de Mis pedidos: la página siguiente, desde el último número que se mostró.
import { json } from '@sveltejs/kit';
import { borrarSesion, hlCuenta } from '$lib/server/cuenta';
import type { PedidoDeCuenta } from '$lib/estadoPedido';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (evento) => {
	const desde = Number(evento.url.searchParams.get('desde'));
	if (!Number.isSafeInteger(desde) || desde <= 0) return json({ ok: false }, { status: 400 });
	const r = await hlCuenta<{ ok: boolean; pedidos?: PedidoDeCuenta[]; siguiente?: number | null }>(
		evento,
		`pedidos?limite=20&desde=${desde}`
	);
	// Sesión vencida: se borra acá, así «ingresar» no vuelve a mandar a Mis pedidos con la vieja.
	if (r.status === 401) {
		borrarSesion(evento.cookies, evento.url);
		return json({ ok: false }, { status: 401 });
	}
	if (r.status !== 200 || !r.cuerpo?.ok) return json({ ok: false }, { status: 502 });
	return json(
		{ ok: true, pedidos: r.cuerpo.pedidos ?? [], siguiente: r.cuerpo.siguiente ?? null },
		{ headers: { 'cache-control': 'no-store' } }
	);
};
