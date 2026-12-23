// ─── Buscar, filtrar y ordenar el catálogo ───
//
// El navegador no tiene el catálogo: cada página recibe sólo los productos que muestra. Todo lo
// que antes se calculaba recorriendo el catálogo en el navegador (los resultados de /buscar y
// las cantidades de sus filtros, las tiras del inicio, los relacionados de la ficha, lo que usan
// el encabezado y el menú) se calcula con estas funciones en el servidor del sitio, sobre el
// catálogo que ya tiene en memoria.
//
// Es código PURO: no lee variables de entorno ni la hora. Quien lo llama le pasa los productos
// que se listan (`listables`) y los parámetros.
import type { Producto } from './datos';
import { chica } from './foto';
import { entraEnRango, leerRango, type RangoPrecio } from './filtroPrecio';
import { conOfertaVigente, conTransferencia, pctOferta } from './precio';
import { slugMarca } from './sitio';
import { buscar } from './sku';

// ─── Qué se manda al navegador ───

/**
 * El producto sin lo pesado (descripción, ficha técnica y videos): lo que hace falta para una
 * tarjeta, el carrito o un listado. La ficha recibe el producto completo.
 */
export function resumir(p: Producto): Producto {
	const { descripcionHtml: _html, videos: _videos, actualizada: _fecha, ...resto } = p;
	return { ...resto, descripcion: [], specs: [], resumido: true };
}

/**
 * Lo que se lista (inicio, búsqueda, categorías, relacionados): los productos con stock, como
 * se venden en ese momento (con el precio de su oferta mientras dura). En el orden en que
 * llegan: del más nuevo al más viejo.
 */
export function listables(productos: Producto[], ahora: number): Producto[] {
	return productos.map((p) => conOfertaVigente(p, ahora)).filter((p) => p.stock > 0);
}

/** Cuándo termina la próxima oferta: hasta ahí, `listables` da lo mismo. */
export function proximoFin(productos: Producto[], ahora: number): number {
	let fin = Infinity;
	for (const p of productos) {
		if (!p.oferta) continue;
		const t = new Date(p.oferta.hasta).getTime();
		if (t > ahora && t < fin) fin = t;
	}
	return fin;
}

// ─── Lo que saben el encabezado, el menú, el pie y el inicio ───

export type Resumen = {
	/** Cuántos productos se listan. */
	total: number;
	/** Cuántos hay en cada categoría (por slug de la categoría madre). */
	porCategoria: Record<string, number>;
	/** Cuántos hay en cada subcategoría, por `categoría/sub`. */
	porSub: Record<string, number>;
	/** Las marcas de lo que se lista, en orden. */
	marcas: string[];
	hayOfertas: boolean;
	hayOutlet: boolean;
	/** La foto de cada categoría: la principal de su producto publicado más nuevo. */
	fotoDeCategoria: Record<string, string>;
};

export const RESUMEN_VACIO: Resumen = {
	total: 0,
	porCategoria: {},
	porSub: {},
	marcas: [],
	hayOfertas: false,
	hayOutlet: false,
	fotoDeCategoria: {}
};

export function resumenDe(visibles: Producto[]): Resumen {
	const porCategoria: Record<string, number> = {};
	const porSub: Record<string, number> = {};
	const fotoDeCategoria: Record<string, string> = {};
	for (const p of visibles) {
		porCategoria[p.categoria] = (porCategoria[p.categoria] ?? 0) + 1;
		if (p.sub) {
			const clave = `${p.categoria}/${p.sub}`;
			porSub[clave] = (porSub[clave] ?? 0) + 1;
		}
		// `visibles` viene del más nuevo al más viejo (el servidor ordena por fecha de publicación).
		const foto = p.imagenes?.[0] && (p.avif?.[0] ? chica(p.imagenes[0]) : p.imagenes[0]);
		if (foto && !p.outlet && !(p.categoria in fotoDeCategoria)) fotoDeCategoria[p.categoria] = foto;
	}
	return {
		total: visibles.length,
		porCategoria,
		porSub,
		marcas: marcasDe(visibles),
		hayOfertas: visibles.some((p) => !!p.oferta && !p.outlet),
		hayOutlet: visibles.some((p) => !!p.outlet || !!p.liquidacion),
		fotoDeCategoria
	};
}

const marcasDe = (productos: Producto[]) =>
	[...new Set(productos.map((p) => p.marca).filter(Boolean))].sort();

// ─── El listado de /buscar ───

/** De a cuántos productos se muestran los resultados. */
export const TANDA = 12;
/** Lo más que se pide de una vez (al volver atrás a un listado largo). */
export const TANDA_MAXIMA = 120;

export const ORDENES = ['relevancia', 'vendidos', 'menor', 'mayor'] as const;
export type Orden = (typeof ORDENES)[number];
/** La cookie de sesión que recuerda el orden elegido (antes, `sessionStorage`). */
export const COOKIE_ORDEN = 'hl-orden';

const esOrden = (v: string | null | undefined): v is Orden =>
	(ORDENES as readonly string[]).includes(v ?? '');

/**
 * El orden que vale: el de la dirección; si no trae uno, el recordado; si no, el de siempre.
 * Uno que no existe es «más relevantes».
 */
export function ordenDe(enDireccion: string | null, recordado?: string | null): Orden {
	if (enDireccion !== null) return esOrden(enDireccion) ? enDireccion : 'relevancia';
	return esOrden(recordado) ? recordado : 'relevancia';
}

export const BENEFICIOS = ['ofertas', 'mayorista', 'gratis', 'outlet'] as const;
export type Beneficio = (typeof BENEFICIOS)[number];

export type Filtros = {
	q: string;
	cat: string;
	/** Las subcategorías elegidas (de la categoría elegida): se suman, como las marcas. */
	subs: string[];
	marcas: string[];
	rango: RangoPrecio;
} & Record<Beneficio, boolean>;

/** Los filtros, como vienen en la dirección de /buscar. */
export function leerFiltros(sp: URLSearchParams): Filtros {
	const cat = sp.get('cat') ?? '';
	return {
		q: sp.get('q') ?? '',
		cat,
		subs: cat ? sp.getAll('sub') : [],
		marcas: sp.getAll('marca'),
		rango: leerRango(sp.get('precio') ?? ''),
		ofertas: sp.get('ofertas') === '1',
		mayorista: sp.get('mayorista') === '1',
		gratis: sp.get('gratis') === '1',
		outlet: sp.get('outlet') === '1'
	};
}

/**
 * Lo que la página necesita para dibujar los filtros sin tener los productos. Cada cantidad es
 * la de esa opción «con los demás filtros puestos».
 */
export type DatosFiltros = {
	/** Cuántos da «Todas» las categorías, y cuántos cada una. */
	categorias: { todas: number; por: Record<string, number> };
	/** Cuántos da cada subcategoría (por su slug). */
	subs: Record<string, number>;
	/** Las marcas que dan algo (y las elegidas, aunque den cero), en orden, con su cantidad. */
	marcas: { m: string; n: number }[];
	/**
	 * Los precios entre los que se puede elegir: cuántos productos hay, el más barato y el más
	 * caro, y lo mismo sin contar los que no tienen precio (de ahí salen las paradas del slider).
	 */
	precio: { n: number; min: number; max: number; positivos: number[] };
	beneficios: Record<Beneficio, number>;
	/** Alguno de los resultados llega al monto del envío gratis. */
	hayEnvioGratis: boolean;
	/** Las primeras marcas de los resultados, para la descripción que lee Google. */
	marcasDeResultados: string[];
};

export type Listado = { resultados: Producto[]; filtros: DatosFiltros };

type Grupo = 'categoria' | 'sub' | 'marca' | 'precio' | Beneficio;

/**
 * Los resultados de /buscar, ordenados, y los datos de sus filtros.
 * `visibles`: lo que se lista (ver `listables`). `gratisDesde`: 0 = no hay envío gratis.
 * `pctTransferencia`: el filtro de precio mira el precio que destaca la tarjeta, el de
 * transferencia (0 = es uno solo).
 */
export function listar(
	visibles: Producto[],
	f: Filtros,
	orden: Orden,
	gratisDesde: number,
	pctTransferencia = 0
): Listado {
	const destacado = (p: Producto) => conTransferencia(p.precio, pctTransferencia);
	const base = buscar(visibles, f.q);
	// Los beneficios: cada uno, qué productos cumple.
	const cumple: Record<Beneficio, (p: Producto) => boolean> = {
		ofertas: (p) => pctOferta(p) !== null,
		mayorista: (p) => (p.niveles?.length ?? 0) > 0,
		gratis: (p) => !gratisDesde || p.precio >= gratisDesde,
		outlet: (p) => !!p.outlet || !!p.liquidacion
	};
	/** Si pasa los filtros puestos. `sin`: el filtro que no se mira, para contar sus opciones. */
	const pasa = (p: Producto, sin?: Grupo) =>
		(sin === 'categoria' || !f.cat || p.categoria === f.cat) &&
		// Contar otra categoría no mira las subcategorías: elegirla las suelta.
		(sin === 'sub' || sin === 'categoria' || f.subs.length === 0 || f.subs.includes(p.sub ?? '')) &&
		(sin === 'marca' || f.marcas.length === 0 || f.marcas.includes(p.marca)) &&
		(sin === 'precio' || entraEnRango(destacado(p), f.rango)) &&
		BENEFICIOS.every((b) => sin === b || !f[b] || cumple[b](p));

	const lista = base.filter((p) => pasa(p));
	const resultados =
		orden === 'menor'
			? [...lista].sort((a, b) => a.precio - b.precio)
			: orden === 'mayor'
				? [...lista].sort((a, b) => b.precio - a.precio)
				: orden === 'vendidos'
					? [...lista].sort((a, b) => b.vendidos - a.vendidos)
					: lista;

	const contar = (productos: Producto[], clave: (p: Producto) => string | undefined) => {
		const m: Record<string, number> = {};
		for (const p of productos) {
			const k = clave(p);
			if (k) m[k] = (m[k] ?? 0) + 1;
		}
		return m;
	};

	const paraCategoria = base.filter((p) => pasa(p, 'categoria'));
	const porMarca = contar(
		base.filter((p) => pasa(p, 'marca')),
		(p) => p.marca
	);
	const precios = base.filter((p) => pasa(p, 'precio')).map(destacado);
	const positivos = precios.filter((n) => n > 0);
	const minimo = (l: number[]) => l.reduce((a, b) => Math.min(a, b), Infinity);
	const maximo = (l: number[]) => l.reduce((a, b) => Math.max(a, b), -Infinity);

	return {
		resultados,
		filtros: {
			categorias: { todas: paraCategoria.length, por: contar(paraCategoria, (p) => p.categoria) },
			subs: contar(
				base.filter((p) => pasa(p, 'sub')),
				(p) => p.sub
			),
			// Las marcas son las de todo lo que se lista, no sólo las de lo buscado.
			marcas: marcasDe(visibles)
				.map((m) => ({ m, n: porMarca[m] ?? 0 }))
				.filter((x) => x.n > 0 || f.marcas.includes(x.m)),
			precio: {
				n: precios.length,
				min: precios.length ? minimo(precios) : 0,
				max: precios.length ? maximo(precios) : 0,
				positivos: positivos.length ? [minimo(positivos), maximo(positivos)] : []
			},
			beneficios: Object.fromEntries(
				BENEFICIOS.map((b) => [b, base.filter((p) => pasa(p, b) && cumple[b](p)).length])
			) as Record<Beneficio, number>,
			hayEnvioGratis: gratisDesde > 0 && resultados.some((p) => p.precio >= gratisDesde),
			marcasDeResultados: [...new Set(resultados.map((p) => p.marca).filter(Boolean))].slice(0, 4)
		}
	};
}

/** Un número de la dirección, entre dos topes. Lo que no es un número vale `siNo`. */
export function acotar(texto: string | null, min: number, max: number, siNo: number): number {
	const n = Math.floor(Number(texto));
	if (texto === null || texto.trim() === '' || !Number.isFinite(n)) return siNo;
	return Math.max(min, Math.min(max, n));
}

// ─── Las sugerencias del buscador del encabezado ───

/** Desde cuántas letras se sugiere, y cuántos productos. */
export const SUGERIR_DESDE = 2;
export const SUGERIDOS = 5;

export function sugerir(visibles: Producto[], consulta: string): Producto[] {
	return consulta.trim().length >= SUGERIR_DESDE
		? buscar(visibles, consulta).slice(0, SUGERIDOS)
		: [];
}

// ─── Las tiras del inicio ───

export type Tiras = {
	ofertas: Producto[];
	nuevos: Producto[];
	mayoristas: Producto[];
	outlet: Producto[];
	/** Hay algún producto con precio por cantidad (para anunciarlo entre los beneficios). */
	hayMayoristas: boolean;
};

export function tirasDeInicio(visibles: Producto[]): Tiras {
	const normales = visibles.filter((p) => !p.outlet && !p.liquidacion);
	return {
		// Las que terminan antes, primero.
		ofertas: normales
			.filter((p) => pctOferta(p))
			.sort((a, b) => (a.oferta?.hasta ?? '').localeCompare(b.oferta?.hasta ?? ''))
			.slice(0, 8),
		// El catálogo viene del más nuevo al más viejo.
		nuevos: normales.slice(0, 8),
		mayoristas: normales.filter((p) => p.niveles?.length).slice(0, 4),
		outlet: visibles.filter((p) => p.outlet || p.liquidacion).slice(0, 4),
		hayMayoristas: normales.some((p) => p.niveles?.length)
	};
}

// ─── Los relacionados de la ficha ───

/** Cuántos relacionados muestra la ficha. */
export const RELACIONADOS = 4;

/**
 * Otros productos para quien mira ése: primero los de su misma subcategoría (un taladro al lado
 * de un taladro, no de una amoladora) y, si no alcanzan, los del resto de su categoría. Dentro de
 * cada grupo, los de precio más parecido: son los que de verdad compiten con el que se mira.
 */
export function relacionadosDe(
	visibles: Producto[],
	p: Pick<Producto, 'slug' | 'categoria'> & Partial<Pick<Producto, 'sub' | 'precio'>>
): Producto[] {
	const otros = visibles.filter((x) => x.categoria === p.categoria && x.slug !== p.slug);
	const cerca = (l: Producto[]) =>
		p.precio
			? [...l].sort((a, b) => Math.abs(a.precio - p.precio!) - Math.abs(b.precio - p.precio!))
			: l;
	const mismos = p.sub ? otros.filter((x) => x.sub === p.sub) : [];
	const resto = otros.filter((x) => !mismos.includes(x));
	return [...cerca(mismos), ...cerca(resto)].slice(0, RELACIONADOS);
}

// ─── Las páginas de marca ───

/**
 * Las marcas de lo que se lista, con cuántos productos tiene cada una, de la A a la Z. Una por
 * dirección: «Black+Decker» y «Black & Decker» son la misma página (se muestra el nombre con más
 * productos), y una marca que no da dirección no figura.
 */
export function marcasConCantidad(
	visibles: Producto[]
): { marca: string; slug: string; n: number }[] {
	const porSlug = new Map<string, Map<string, number>>();
	for (const p of visibles) {
		const slug = p.marca ? slugMarca(p.marca) : '';
		if (!slug) continue;
		const nombres = porSlug.get(slug) ?? new Map<string, number>();
		nombres.set(p.marca, (nombres.get(p.marca) ?? 0) + 1);
		porSlug.set(slug, nombres);
	}
	return [...porSlug]
		.map(([slug, nombres]) => ({
			slug,
			marca: [...nombres].sort((a, b) => b[1] - a[1])[0][0],
			n: [...nombres.values()].reduce((s, x) => s + x, 0)
		}))
		.sort((a, b) => a.marca.localeCompare(b.marca, 'es'));
}

// ─── Pedir productos por su dirección (carrito, vistos) ───

/** Cuántos productos se pueden pedir de una vez. */
export const MAXIMO_SLUGS = 60;

/** Los slugs de `?slugs=a,b,c`: sin vacíos ni repetidos, y hasta el tope. */
export function leerSlugs(texto: string | null): string[] {
	const vistos = new Set<string>();
	for (const s of (texto ?? '').split(',')) {
		const slug = s.trim();
		if (slug && slug.length <= 200) vistos.add(slug);
		if (vistos.size >= MAXIMO_SLUGS) break;
	}
	return [...vistos];
}
