// ─── Precios: por cantidad, descuentos y formato ───
import type { Nivel, Producto } from './datos';

const pesos = new Intl.NumberFormat('es-AR', {
	style: 'currency',
	currency: 'ARS',
	maximumFractionDigits: 0
});
export const formatPrecio = (n: number) => pesos.format(Math.round(n));

/** Precio por unidad de un nivel. */
export function precioDeNivel(precio: number, n: Nivel): number {
	return 'precio' in n ? n.precio : Math.round(precio * (1 - n.pct / 100));
}

/** Cuánto baja un nivel contra el precio de una unidad, en %. */
export function ahorroDeNivel(precio: number, n: Nivel): number {
	return Math.round((1 - precioDeNivel(precio, n) / precio) * 100);
}

/**
 * Precio por unidad comprando `cantidad`: el del nivel más alto que se alcanza.
 * El nivel vale para todas las unidades, no sólo para las que pasan el corte.
 */
export function precioUnitario(p: Pick<Producto, 'precio' | 'niveles'>, cantidad: number): number {
	let mejor = p.precio;
	for (const n of p.niveles ?? []) {
		if (cantidad >= n.desde) mejor = Math.min(mejor, precioDeNivel(p.precio, n));
	}
	return mejor;
}

/** El próximo nivel que todavía no se alcanzó, para invitar a sumar unidades. */
export function proximoNivel(p: Pick<Producto, 'niveles'>, cantidad: number): Nivel | null {
	return (
		[...(p.niveles ?? [])].sort((a, b) => a.desde - b.desde).find((n) => n.desde > cantidad) ?? null
	);
}

/** % de la oferta contra el precio anterior. */
export function pctOferta(p: Pick<Producto, 'precio' | 'precioAnterior'>): number | null {
	if (!p.precioAnterior || p.precioAnterior <= p.precio) return null;
	return Math.round((1 - p.precio / p.precioAnterior) * 100);
}

/**
 * Lo que se paga al contado o por transferencia: el precio del sitio (el de Mercado Pago) sin
 * el cargo de ese pago. `pct` es `catalogo.pagoMpPct`; aplicado al precio principal devuelve
 * exactamente el precio limpio que se cargó en HL.
 */
export function conTransferencia(monto: number, pct: number): number {
	return Math.round(monto * (1 - pct / 100));
}

/** Costo de envío INVENTADO para el prototipo: por peso y por zona del código postal. */
export function cotizarEnvio(cp: string, kilos: number): { costo: number; dias: string } | null {
	const n = Number(cp.replace(/\D/g, ''));
	if (!n || cp.replace(/\D/g, '').length !== 4) return null;
	const lejos = n < 2000 || n >= 4000;
	const costo = 4200 + Math.ceil(kilos) * (lejos ? 950 : 520) + (lejos ? 2800 : 0);
	return { costo, dias: lejos ? '4 a 6 días hábiles' : '2 a 3 días hábiles' };
}
