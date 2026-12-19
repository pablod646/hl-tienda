// ─── El filtro de precio del listado (slider de dos manijas) ───
//
// Los precios van de unos miles a más de un millón y casi todos son bajos: con un paso parejo, la
// mitad del recorrido quedaría vacía. Por eso el slider cae en paradas redondas (1, 2, 3, 5 y 7
// por cada potencia de 10). Las puntas son el producto más barato y el más caro de lo que se lista.
//
// En la dirección va `precio=desde-hasta`, con cualquiera de los dos vacío (= sin límite).
import { formatPrecio } from './precio';

export type RangoPrecio = { desde: number | null; hasta: number | null };

const SIN_RANGO: RangoPrecio = { desde: null, hasta: null };

export function leerRango(texto: string): RangoPrecio {
	const m = /^(\d*)-(\d*)$/.exec(texto);
	if (!m) return SIN_RANGO;
	const desde = Number(m[1]) || null;
	const hasta = Number(m[2]) || null;
	return desde && hasta && desde > hasta ? SIN_RANGO : { desde, hasta };
}

/** Para la dirección; null = sin filtro. */
export const escribirRango = (r: RangoPrecio): string | null =>
	r.desde || r.hasta ? `${r.desde ?? ''}-${r.hasta ?? ''}` : null;

export const entraEnRango = (precio: number, r: RangoPrecio) =>
	(r.desde === null || precio >= r.desde) && (r.hasta === null || precio <= r.hasta);

export function textoRango(r: RangoPrecio): string {
	if (r.desde && r.hasta) return `${formatPrecio(r.desde)} a ${formatPrecio(r.hasta)}`;
	if (r.desde) return `Desde ${formatPrecio(r.desde)}`;
	if (r.hasta) return `Hasta ${formatPrecio(r.hasta)}`;
	return 'Cualquier precio';
}

const GRUESAS = [1, 2, 3, 5, 7];
const FINAS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9];

/** Las puntas son los precios reales; en el medio, sólo los escalones redondos que caen entre ellas. */
function escala(min: number, max: number, pasos: number[]): number[] {
	const medio: number[] = [];
	for (let k = 0; k <= 9; k++)
		for (const p of pasos) {
			const v = Math.round(p * 10 ** k);
			if (v > min && v < max) medio.push(v);
		}
	return min === max ? [min] : [min, ...medio, max];
}

/**
 * Las paradas del slider para esos precios. Suma los límites ya elegidos (el slider correría a la
 * parada más cercana uno que no esté). Menos de tres paradas = no hay nada para elegir.
 */
export function paradasDePrecio(precios: number[], elegido: RangoPrecio): number[] {
	const positivos = precios.filter((p) => p > 0);
	if (!positivos.length) return [];
	const min = Math.min(...positivos);
	const max = Math.max(...positivos);
	let paradas = escala(min, max, GRUESAS);
	if (paradas.length < 6) paradas = escala(min, max, FINAS);
	for (const v of [elegido.desde, elegido.hasta]) if (v) paradas.push(v);
	return [...new Set(paradas)].sort((a, b) => a - b);
}

/** Dónde van las manijas. */
export const manijas = (r: RangoPrecio, paradas: number[]): [number, number] => [
	r.desde ?? paradas[0] ?? 0,
	r.hasta ?? paradas.at(-1) ?? 0
];

/** Lo que eligen las manijas: en la punta, sin límite. */
export function rangoDeManijas([a, b]: [number, number], paradas: number[]): RangoPrecio {
	const ultima = paradas.length - 1;
	let i = paradas.indexOf(a);
	let j = paradas.indexOf(b);
	// Juntas pedirían un precio exacto: se separan una parada (en una punta, ya es «desde» o «hasta»).
	if (i === j && i > 0 && i < ultima) j++;
	else if (i === j && i === 0) j = Math.min(1, ultima);
	else if (i === j) i = Math.max(ultima - 1, 0);
	return { desde: i <= 0 ? null : paradas[i], hasta: j >= ultima || j < 0 ? null : paradas[j] };
}

/** Lo que se escribió en Desde o Hasta: sólo los dígitos; vacío = sin límite. */
export const leerCampo = (texto: string): number | null => Number(texto.replace(/\D/g, '')) || null;

/** Para mostrar en el campo, con separador de miles. */
export const escribirCampo = (n: number | null): string => (n ? n.toLocaleString('es-AR') : '');

/** El rango de los dos campos; Desde mayor que Hasta se da vuelta. */
export const rangoDeCampos = (desde: number | null, hasta: number | null): RangoPrecio =>
	desde && hasta && desde > hasta ? { desde: hasta, hasta: desde } : { desde, hasta };
