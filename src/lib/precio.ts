// ─── Precios: por cantidad, descuentos y formato ───
import type { Nivel, Producto } from './datos';

const pesos = new Intl.NumberFormat('es-AR', {
	style: 'currency',
	currency: 'ARS',
	maximumFractionDigits: 0
});
export const formatPrecio = (n: number) => pesos.format(Math.round(n));

/** El precio sobre el que se calculan los niveles: el normal, sin la oferta. */
export const precioBase = (p: Pick<Producto, 'precio' | 'precioNormal'>) =>
	p.precioNormal ?? p.precio;

/** Precio por unidad de un nivel, sobre el precio normal. */
export function precioDeNivel(precio: number, n: Nivel): number {
	return 'precio' in n ? n.precio : Math.round(precio * (1 - n.pct / 100));
}

type ConPrecio = Pick<Producto, 'precio' | 'precioNormal'>;

/**
 * Lo que sale cada unidad en un nivel. Oferta y mayorista no se suman: vale lo más barato
 * (el nivel se calcula sobre el precio normal, y nunca queda por encima del precio de hoy).
 */
export function precioEnNivel(p: ConPrecio, n: Nivel): number {
	return Math.min(p.precio, precioDeNivel(precioBase(p), n));
}

/** Cuánto baja un nivel contra el precio de hoy de una unidad, en %. 0 si no baja. */
export function ahorroDeNivel(p: ConPrecio, n: Nivel): number {
	return Math.round((1 - precioEnNivel(p, n) / p.precio) * 100);
}

/**
 * Precio por unidad comprando `cantidad`: el del nivel más alto que se alcanza.
 * El nivel vale para todas las unidades, no sólo para las que pasan el corte.
 */
export function precioUnitario(
	p: Pick<Producto, 'precio' | 'precioNormal' | 'niveles'>,
	cantidad: number
): number {
	let mejor = p.precio;
	for (const n of p.niveles ?? []) {
		if (cantidad >= n.desde) mejor = Math.min(mejor, precioEnNivel(p, n));
	}
	return mejor;
}

/** Los niveles que hoy bajan el precio: con una oferta más barata que un nivel, ese nivel no se muestra. */
export function nivelesQueBajan(p: Pick<Producto, 'precio' | 'precioNormal' | 'niveles'>): Nivel[] {
	return [...(p.niveles ?? [])]
		.sort((a, b) => a.desde - b.desde)
		.filter((n) => precioEnNivel(p, n) < p.precio);
}

/** El próximo nivel que todavía no se alcanzó, para invitar a sumar unidades. */
export function proximoNivel(
	p: Pick<Producto, 'precio' | 'precioNormal' | 'niveles'>,
	cantidad: number
): Nivel | null {
	return nivelesQueBajan(p).find((n) => n.desde > cantidad) ?? null;
}

/** % de la oferta vigente, contra el precio normal de la tienda. null si no está en oferta. */
export function pctOferta(p: Pick<Producto, 'precio' | 'precioNormal' | 'oferta'>): number | null {
	if (!p.oferta || !p.precioNormal || p.precioNormal <= p.precio) return null;
	return Math.round(p.oferta.pct);
}

/**
 * El producto como se vende en este momento: con una oferta que todavía no terminó, `precio`
 * es el de la oferta y `precioNormal` el de siempre; si no, queda igual y sin oferta.
 */
export function conOfertaVigente(p: Producto, ahora: number): Producto {
	if (!p.oferta) return p;
	const sigue = new Date(p.oferta.hasta).getTime() > ahora && p.oferta.precio < p.precio;
	if (!sigue) return { ...p, oferta: undefined, precioNormal: undefined };
	return { ...p, precio: p.oferta.precio, precioNormal: p.precio };
}

// ─── Cuánto le queda a una oferta ───

/** La cuenta regresiva se muestra recién en la última semana: antes no apura a nadie. */
export const DIAS_DE_CUENTA = 7;

export type Restante = {
	total: number;
	dias: number;
	horas: number;
	minutos: number;
	segundos: number;
};

export function restante(hasta: string, ahora: number): Restante {
	const total = Math.max(0, Math.floor((new Date(hasta).getTime() - ahora) / 1000));
	return {
		total,
		dias: Math.floor(total / 86400),
		horas: Math.floor((total % 86400) / 3600),
		minutos: Math.floor((total % 3600) / 60),
		segundos: total % 60
	};
}

export const enUltimaSemana = (r: Restante) => r.total > 0 && r.total <= DIAS_DE_CUENTA * 86400;

const dos = (n: number) => String(n).padStart(2, '0');

/**
 * La cuenta en corto, para la tarjeta: sin segundos hasta la última hora, para que un listado
 * con muchas ofertas no sea una pantalla llena de relojes corriendo.
 */
export function restanteCorto(r: Restante): string {
	if (r.dias > 0) return `${r.dias} d ${r.horas} h`;
	if (r.horas > 0) return `${r.horas} h ${dos(r.minutos)} min`;
	return `${dos(r.minutos)}:${dos(r.segundos)}`;
}

const ZONA = 'America/Argentina/Buenos_Aires';

/** «el 20/12» o, si es hoy o mañana, eso. Para «Oferta hasta …». */
export function diaDeFin(hasta: string, ahora: number): string {
	// Siempre en hora de Argentina: el servidor corre en otra zona y diría otro día.
	const fin = new Date(hasta);
	const dia = (d: Date) =>
		Date.parse(d.toLocaleDateString('en-CA', { timeZone: ZONA }) + 'T00:00:00Z');
	const faltan = Math.round((dia(fin) - dia(new Date(ahora))) / 86_400_000);
	const hora = fin.toLocaleTimeString('es-AR', {
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: ZONA
	});
	if (faltan <= 0) return `hoy a las ${hora}`;
	if (faltan === 1) return `mañana a las ${hora}`;
	return `el ${fin.toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric', timeZone: ZONA })}`;
}

/**
 * Lo que se paga con transferencia: el precio del sitio (el de Mercado Pago) sin
 * el cargo de ese pago. `pct` es `catalogo.pagoMpPct`; aplicado al precio principal devuelve
 * exactamente el precio limpio que se cargó en HL.
 */
export function conTransferencia(monto: number, pct: number): number {
	return Math.round(monto * (1 - pct / 100));
}

/**
 * El «Precio sin impuestos nacionales» que pide la Resolución 4/2025 (art. 2 inc. c): el precio
 * final sin su IVA. Sin la alícuota no se puede decir: null.
 */
export function sinImpuestos(precio: number, iva: number | undefined): number | null {
	return iva === undefined || !(iva >= 0) ? null : Math.round(precio / (1 + iva / 100));
}

// ─── Cuotas con Mercado Pago ───
//
// COPIA de `totalEnCuotas` de HL (src/lib/tienda/pedido.ts, con sus tests): el total en N cuotas
// es el que le deja a la tienda lo mismo que un pago después de lo que cobra Mercado Pago. Tiene
// que dar el mismo número que HL, peso por peso: si cambia allá, se copia acá.

/** Una cantidad de cuotas que ofrece la tienda y lo que cobra Mercado Pago por ofrecerla (con IVA). */
export type OpcionCuotas = { cuotas: number; costo_pct: number };

/** El total en N cuotas a partir del total en un pago con Mercado Pago. Redondeado a pesos. */
export function totalEnCuotas(total1: number, pagoMpPct: number, costoPct: number): number {
	const t = Math.round(total1 * 100);
	const c1 = Math.round(pagoMpPct * 100);
	const f = Math.round(costoPct * 100);
	const den = 10000 - c1 - f;
	if (!(f > 0) || den <= 0) return Math.round(total1);
	const num = t * (10000 - c1);
	const centavos = Math.floor((2 * num + den) / (2 * den));
	return Math.floor((centavos + 50) / 100);
}
