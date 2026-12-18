// El navegador confirma la compra: se le pasa a HL qué quiere (publicaciones y cantidades), los
// datos del comprador y el total que vio. Los precios los vuelve a calcular HL. Con la sesión
// iniciada va también su token: HL usa el mail de la cuenta y guarda dirección y facturación.
import { json } from '@sveltejs/kit';
import { hl, olvidarDatosDeHl } from '$lib/server/hl';
import { borrarSesion, cabecerasDeCuenta } from '$lib/server/cuenta';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (evento) => {
	const { request, url } = evento;
	const e = await request.json().catch(() => null);
	if (!e || typeof e !== 'object') return json({ ok: false, motivo: 'error' }, { status: 400 });
	const r = await hl('/api/tienda/pedidos', {
		method: 'POST',
		// Sólo si el pago se armó con la cuenta (mail fijo a la vista). Si no se pudo leer, o HL
		// todavía no la usa, compra como invitado con el mail que escribió.
		headers: e.con_cuenta === true ? cabecerasDeCuenta(evento) : undefined,
		body: {
			medio: e.medio,
			comprador: e.comprador,
			items: e.items,
			entrega: e.entrega,
			destino: e.destino,
			total: e.total,
			anterior: e.anterior,
			cuotas: e.cuotas,
			facturacion: e.facturacion ?? undefined,
			guardar_direccion: e.guardar_direccion === true,
			guardar_facturacion: e.guardar_facturacion === true,
			direccion_id: typeof e.direccion_id === 'string' ? e.direccion_id : undefined,
			sitio: url.origin
		}
	});
	// Cambiaron los medios o las cuotas: que la próxima lectura le pregunte a HL, sin esperar el minuto.
	const motivo = (r.cuerpo as any)?.motivo;
	if (motivo === 'medio' || motivo === 'precio') olvidarDatosDeHl();
	// La sesión venció mientras pagaba: se borra y se pide ingresar (el carrito queda).
	if (motivo === 'sesion') borrarSesion(evento.cookies, url);
	return json(
		r.cuerpo ?? {
			ok: false,
			motivo: 'error',
			mensaje: 'No pudimos tomar el pedido. Probá de nuevo en un momento.'
		},
		{ status: r.cuerpo ? r.status : 502 }
	);
};
