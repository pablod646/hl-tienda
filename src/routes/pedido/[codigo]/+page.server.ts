import { error } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { PageServerLoad } from './$types';

export type Pedido = {
	numero: number;
	estado: 'pendiente' | 'vencido' | 'pagado' | 'entregado' | 'cancelado';
	medio: 'mercadopago' | 'transferencia';
	nombre: string;
	email: string;
	entrega: 'retiro' | 'domicilio' | 'sucursal';
	productos: number;
	descuento: number;
	envio: number;
	/** En cuántas cuotas eligió pagar con Mercado Pago (null = un pago) y su recargo (en el total). */
	cuotas?: number | null;
	recargo?: number;
	total: number;
	vence_en: string | null;
	pagado_en: string | null;
	a_revisar: boolean;
	/** Retiro: el bulto ya está en el mostrador (HL lo manda desde la migración 20261205000004). */
	listo?: boolean;
	/** El envío: a dónde va, quién lo lleva y por dónde anda. null si se retira en el local. */
	envio_andreani?: {
		destino: {
			tipo: 'domicilio' | 'sucursal';
			nombre?: string;
			transportista?: string;
			calle?: string;
			numero?: string;
			piso?: string;
			direccion?: string;
			localidad: string;
			provincia: string;
			cp: string;
		} | null;
		despachado_en: string | null;
		numero: string | null;
		/** Quién lo lleva (HL lo manda desde la migración 20261231000005). */
		transportista?: string | null;
		/** Dónde seguirlo en la página del correo, si lo da. */
		url?: string | null;
		seguimiento: {
			estado: string;
			entregado: boolean;
			eventos: { fecha: string; estado: string; sucursal: string }[];
		} | null;
	} | null;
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
