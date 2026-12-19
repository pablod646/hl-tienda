// ─── El estado de un pedido, como lo ve el comprador ───
//
// Uno solo para la página del pedido y para Mis pedidos: así la fila y el detalle nunca dicen
// cosas distintas. «Listo para retirar» y «Despachado» no son estados de HL: son un pagado con el
// bulto en el mostrador o ya en manos del correo.

export type EstadoPedido = 'pendiente' | 'vencido' | 'pagado' | 'entregado' | 'cancelado';
export type VarianteEstado = 'success' | 'warning' | 'default';

export const ESTADO_PEDIDO: Record<EstadoPedido, { texto: string; variante: VarianteEstado }> = {
	pagado: { texto: 'Pagado', variante: 'success' },
	entregado: { texto: 'Entregado', variante: 'success' },
	pendiente: { texto: 'Esperando el pago', variante: 'warning' },
	vencido: { texto: 'Vencido', variante: 'default' },
	cancelado: { texto: 'Cancelado', variante: 'default' }
};

export function etiquetaEstado(p: {
	estado: EstadoPedido;
	/** retiro | domicilio | sucursal: «Despachado» sólo vale con envío. */
	entrega: string;
	listo: boolean;
	despachado: boolean;
	revisar: boolean;
}): { texto: string; variante: VarianteEstado } {
	if (p.estado === 'pagado' && !p.revisar) {
		if (p.listo) return { texto: 'Listo para retirar', variante: 'success' };
		if (p.despachado && p.entrega !== 'retiro') return { texto: 'Despachado', variante: 'success' };
	}
	return ESTADO_PEDIDO[p.estado] ?? ESTADO_PEDIDO.pendiente;
}

/** Un pedido en Mis pedidos (lo arma HL). */
export type PedidoDeCuenta = {
	numero: number;
	codigo: string;
	estado: EstadoPedido;
	revisar: boolean;
	entrega: string;
	listo: string | null;
	despachado: string | null;
	total: number;
	created_at: string;
	unidades: number;
	renglones: number;
	titulo: string | null;
};
