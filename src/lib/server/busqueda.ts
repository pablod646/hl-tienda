// ─── El catálogo, del lado del servidor del sitio ───
//
// El catálogo entero vive sólo acá (lo lee y lo guarda un minuto `./catalogo`). Al navegador le
// llega lo que cada página muestra: este archivo une el catálogo, la hora y lo que dice HL con
// las cuentas de `$lib/busqueda`, y arma los productos que se mandan.
import { json } from '@sveltejs/kit';
import {
	COOKIE_ORDEN,
	leerFiltros,
	listables,
	listar,
	ordenDe,
	proximoFin,
	RESUMEN_VACIO,
	resumenDe,
	resumir,
	type DatosFiltros,
	type Orden,
	type Resumen
} from '$lib/busqueda';
import type { Producto } from '$lib/datos';
import { leerCatalogo, type Catalogo } from './catalogo';
import { datosDeHl } from './hl';

export type Vigente = {
	catalogo: Catalogo;
	caido: boolean;
	/** Todo lo publicado, como llega de la base (precio normal y, si tiene, su oferta), por slug. */
	porSlug: Map<string, Producto>;
	/** Lo que se lista: con stock y con la oferta aplicada a este momento. */
	visibles: Producto[];
	resumen: Resumen;
};

// Lo que se deriva del catálogo se calcula una vez por catálogo leído (cambia a lo sumo cada
// minuto) y hasta que termine la próxima oferta, que es cuando cambian precios y listados.
let memo: { de: Producto[]; hasta: number; valor: Vigente } | null = null;

export async function leerVigente(): Promise<Vigente> {
	const catalogo = await leerCatalogo();
	const ahora = Date.now();
	if (memo && memo.de === catalogo.productos && ahora < memo.hasta) return memo.valor;
	const visibles = listables(catalogo.productos, ahora);
	const valor: Vigente = {
		catalogo,
		caido: catalogo.caido,
		porSlug: new Map(catalogo.productos.map((p) => [p.slug, p])),
		visibles,
		resumen: catalogo.caido ? RESUMEN_VACIO : resumenDe(visibles)
	};
	memo = { de: catalogo.productos, hasta: proximoFin(catalogo.productos, ahora), valor };
	return valor;
}

const resumidos = new WeakMap<Producto, Producto>();

/**
 * Los productos como se mandan a una tarjeta, al carrito o a un listado: sin lo pesado y como
 * están en la base (con su oferta sin aplicar: la aplica el navegador con el reloj de la tienda,
 * y así vuelve solo al precio normal cuando termina).
 */
export function paraMandar(v: Vigente, productos: Pick<Producto, 'slug'>[]): Producto[] {
	return productos.flatMap((p) => {
		const crudo = v.porSlug.get(p.slug);
		if (!crudo) return [];
		let r = resumidos.get(crudo);
		if (!r) resumidos.set(crudo, (r = resumir(crudo)));
		return [r];
	});
}

export type ListadoServidor = {
	orden: Orden;
	total: number;
	resultados: Producto[];
	filtros: DatosFiltros;
};

/** Los resultados de /buscar para esa dirección. El orden: el de la dirección o el recordado. */
export async function listarDireccion(
	v: Vigente,
	sp: URLSearchParams,
	ordenRecordado: string | null | undefined
): Promise<ListadoServidor> {
	const { envios, transferencia } = await datosDeHl();
	// El envío gratis lo define HL; sin envíos no hay, y el filtro no se ofrece.
	const gratisDesde = envios.disponible ? envios.gratisDesde : 0;
	const orden = ordenDe(sp.get('orden'), ordenRecordado);
	const { resultados, filtros } = listar(
		v.visibles,
		leerFiltros(sp),
		orden,
		gratisDesde,
		transferencia ? v.catalogo.pagoMpPct : 0
	);
	return { orden, total: resultados.length, resultados, filtros };
}

export { COOKIE_ORDEN };

// ─── Para los endpoints que consulta el navegador ───

const CABECERAS = {
	'cache-control': 'public, max-age=30',
	'x-robots-tag': 'noindex, nofollow'
};

export const respuesta = (cuerpo: unknown, mas?: Record<string, string>) =>
	json(cuerpo, { headers: { ...CABECERAS, ...mas } });

/** Sin catálogo no se sabe qué hay: se dice, para que el navegador no lo tome por «no existe». */
export const sinCatalogo = () =>
	json(
		{ ok: false, motivo: 'caido', mensaje: 'El catálogo no está disponible.' },
		{
			status: 503,
			headers: {
				'cache-control': 'no-store',
				'retry-after': '120',
				'x-robots-tag': 'noindex, nofollow'
			}
		}
	);
