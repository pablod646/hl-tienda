import { error } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { PageServerLoad } from './$types';

export type Pedido = {
	numero: number;
	estado: 'pendiente' | 'vencido' | 'pagado' | 'entregado' | 'cancelado';
	medio: 'mercadopago' | 'transferencia';
	nombre: string;
	email: string;
	entrega: string;
	productos: number;
	descuento: number;
	envio: number;
	total: number;
	vence_en: string | null;
	pagado_en: string | null;
	a_revisar: boolean;
	/** Retiro: el bulto ya está en el mostrador (HL lo manda desde la migración 20261205000004). */
	listo?: boolean;
	items: { titulo: string; codigo: string | null; cantidad: number; subtotal: number }[];
	pagar: string | null;
	transferencia: {
		titular: string;
		cuit: string;
		banco: string;
		cbu: string;
		alias: string;
	} | null;
};

export const load: PageServerLoad = async ({ params, url }) => {
	// Al volver de Mercado Pago (o con «Ya pagué») se le pide a HL que mire el pago en el momento.
	const volvio = ['payment_id', 'collection_id', 'status', 'verificar'].some((k) =>
		url.searchParams.has(k)
	);
	const r = await hl<Pedido>(
		`/api/tienda/pedidos/${encodeURIComponent(params.codigo)}${volvio ? '?verificar=1' : ''}`
	);
	if (r.status === 404) throw error(404, 'No encontramos ese pedido.');
	if (r.status !== 200 || !r.cuerpo)
		throw error(503, 'No pudimos consultar tu pedido. Probá de nuevo en un momento.');
	return { pedido: r.cuerpo, codigo: params.codigo, volvio };
};
