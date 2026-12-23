// El sitio todavía no tiene vitest instalado: sin esta línea, `npm run check` falla por este
// archivo. Cuando se instale, se saca.
// @ts-ignore
import { describe, expect, it } from 'vitest';
import {
	acotar,
	leerFiltros,
	leerSlugs,
	listables,
	listar,
	MAXIMO_SLUGS,
	ordenDe,
	proximoFin,
	marcasConCantidad,
	relacionadosDe,
	resumenDe,
	resumir,
	sugerir,
	tirasDeInicio,
	type Orden
} from './busqueda';
import { CATEGORIAS_DEMO, PRODUCTOS_DEMO, type Producto } from './datos';
import { entraEnRango, leerRango } from './filtroPrecio';
import { conOfertaVigente, pctOferta } from './precio';
import { buscar } from './sku';

const AHORA = Date.now();
const visibles = listables(PRODUCTOS_DEMO, AHORA);
const slugs = (l: Producto[]) => l.map((p) => p.slug);

// ─── La cuenta de antes ───
// Lo que hacía /buscar en el navegador, recorriendo el catálogo entero, copiado tal cual: los
// resultados, su orden y las cantidades de cada filtro tienen que seguir dando lo mismo.
function comoAntes(direccion: string, orden: string, gratisDesde: number) {
	const sp = new URLSearchParams(direccion);
	const q = sp.get('q') ?? '';
	const cat = sp.get('cat') ?? '';
	const subs = cat ? sp.getAll('sub') : [];
	const marcas = sp.getAll('marca');
	const rango = leerRango(sp.get('precio') ?? '');
	const marca = (clave: string) => sp.get(clave) === '1';
	const todos = PRODUCTOS_DEMO.map((p) => conOfertaVigente(p, AHORA)).filter((p) => p.stock > 0);
	const base = buscar(todos, q);
	const BENEFICIOS = {
		ofertas: (p: Producto) => pctOferta(p) !== null,
		mayorista: (p: Producto) => (p.niveles?.length ?? 0) > 0,
		gratis: (p: Producto) => !gratisDesde || p.precio >= gratisDesde,
		outlet: (p: Producto) => !!p.outlet || !!p.liquidacion
	};
	type Beneficio = keyof typeof BENEFICIOS;
	const pasa = (p: Producto, sin?: string) =>
		(sin === 'categoria' || !cat || p.categoria === cat) &&
		(sin === 'sub' || sin === 'categoria' || subs.length === 0 || subs.includes(p.sub ?? '')) &&
		(sin === 'marca' || marcas.length === 0 || marcas.includes(p.marca)) &&
		(sin === 'precio' || entraEnRango(p.precio, rango)) &&
		(Object.keys(BENEFICIOS) as Beneficio[]).every(
			(b) => sin === b || !marca(b) || BENEFICIOS[b](p)
		);
	const lista = base.filter((p) => pasa(p));
	const resultados =
		orden === 'menor'
			? [...lista].sort((a, b) => a.precio - b.precio)
			: orden === 'mayor'
				? [...lista].sort((a, b) => b.precio - a.precio)
				: orden === 'vendidos'
					? [...lista].sort((a, b) => b.vendidos - a.vendidos)
					: lista;
	const paraCategoria = base.filter((p) => pasa(p, 'categoria'));
	const paraMarca = base.filter((p) => pasa(p, 'marca'));
	const paraSub = base.filter((p) => pasa(p, 'sub'));
	const precios = base.filter((p) => pasa(p, 'precio')).map((p) => p.precio);
	const todasLasMarcas = [...new Set(todos.map((p) => p.marca).filter(Boolean))].sort();
	return {
		resultados: slugs(resultados),
		categoriasTodas: paraCategoria.length,
		categorias: CATEGORIAS_DEMO.map(
			(c) => [c.slug, paraCategoria.filter((p) => p.categoria === c.slug).length] as const
		),
		subs: CATEGORIAS_DEMO.flatMap((c) =>
			c.subs.map((s) => [s.slug, paraSub.filter((p) => p.sub === s.slug).length] as const)
		),
		marcas: todasLasMarcas
			.map((m) => ({ m, n: paraMarca.filter((p) => p.marca === m).length }))
			.filter((x) => x.n > 0 || marcas.includes(x.m)),
		precios,
		beneficios: Object.fromEntries(
			(Object.keys(BENEFICIOS) as Beneficio[]).map((b) => [
				b,
				base.filter((p) => pasa(p, b) && BENEFICIOS[b](p)).length
			])
		),
		hayEnvioGratis: gratisDesde > 0 && resultados.some((p) => p.precio >= gratisDesde),
		marcasDeResultados: [...new Set(resultados.map((p) => p.marca).filter(Boolean))].slice(0, 4)
	};
}

const DIRECCIONES = [
	'',
	'q=taladro',
	'q=id7118',
	'q=INGCO+pinza',
	'q=zzzz',
	'cat=electricas',
	'cat=electricas&sub=taladros',
	'cat=electricas&sub=taladros&sub=amoladoras',
	'sub=taladros',
	'marca=Ingco',
	'marca=Ingco&marca=Duff',
	'marca=NoExiste',
	'ofertas=1',
	'mayorista=1',
	'outlet=1',
	'gratis=1',
	'precio=10000-60000',
	'precio=-20000',
	'precio=100000-',
	'cat=manuales&marca=Bahco',
	'mayorista=1&precio=10000-60000',
	'q=taladro&cat=electricas&ofertas=1',
	'cat=taller&marca=Duff&gratis=1&precio=90000-'
];
const ORDENES_A_PROBAR: Orden[] = ['relevancia', 'vendidos', 'menor', 'mayor'];

describe('listar: lo mismo que hacía /buscar en el navegador', () => {
	for (const gratisDesde of [0, 120000])
		for (const direccion of DIRECCIONES)
			for (const orden of ORDENES_A_PROBAR)
				it(`«${direccion}» · ${orden} · envío gratis desde ${gratisDesde}`, () => {
					const antes = comoAntes(direccion, orden, gratisDesde);
					const { resultados, filtros } = listar(
						visibles,
						leerFiltros(new URLSearchParams(direccion)),
						orden,
						gratisDesde
					);
					expect(slugs(resultados)).toEqual(antes.resultados);
					expect(filtros.categorias.todas).toBe(antes.categoriasTodas);
					for (const [slug, n] of antes.categorias)
						expect(filtros.categorias.por[slug] ?? 0).toBe(n);
					for (const [slug, n] of antes.subs) expect(filtros.subs[slug] ?? 0).toBe(n);
					expect(filtros.marcas).toEqual(antes.marcas);
					expect(filtros.beneficios).toEqual(antes.beneficios);
					expect(filtros.hayEnvioGratis).toBe(antes.hayEnvioGratis);
					expect(filtros.marcasDeResultados).toEqual(antes.marcasDeResultados);
					// Del precio llegan las puntas, no la lista: las mismas que daba la lista entera.
					expect(filtros.precio.n).toBe(antes.precios.length);
					expect(filtros.precio.min).toBe(antes.precios.length ? Math.min(...antes.precios) : 0);
					expect(filtros.precio.max).toBe(antes.precios.length ? Math.max(...antes.precios) : 0);
					const positivos = antes.precios.filter((n) => n > 0);
					expect(filtros.precio.positivos).toEqual(
						positivos.length ? [Math.min(...positivos), Math.max(...positivos)] : []
					);
				});

	it('el catálogo de ejemplo entero: 18 productos, en el orden en que llegan', () => {
		const { resultados } = listar(visibles, leerFiltros(new URLSearchParams()), 'relevancia', 0);
		expect(slugs(resultados)).toEqual(slugs(PRODUCTOS_DEMO));
		expect(resultados).toHaveLength(18);
	});

	it('el filtro de precio mira el precio con transferencia, el que destaca la tarjeta', () => {
		const p = { ...PRODUCTOS_DEMO[0], precio: 2700, oferta: undefined };
		const f = leerFiltros(new URLSearchParams('precio=-2600'));
		expect(listar([p], f, 'relevancia', 0).resultados).toHaveLength(0);
		const { resultados, filtros } = listar([p], f, 'relevancia', 0, 8);
		expect(resultados).toHaveLength(1);
		expect(filtros.precio.min).toBe(2484);
	});

	it('no lista lo que no tiene stock', () => {
		const sinStock = PRODUCTOS_DEMO.map((p, i) => (i === 0 ? { ...p, stock: 0 } : p));
		expect(slugs(listables(sinStock, AHORA))).not.toContain(PRODUCTOS_DEMO[0].slug);
	});
});

describe('listables: la oferta vale mientras dura', () => {
	const conOferta = PRODUCTOS_DEMO.find((p) => p.oferta)!;
	it('con la oferta vigente, el precio es el de la oferta', () => {
		const p = listables([conOferta], AHORA)[0];
		expect(p.precio).toBe(conOferta.oferta!.precio);
		expect(p.precioNormal).toBe(conOferta.precio);
	});
	it('terminada la oferta, vuelve al precio normal y sale del filtro de ofertas', () => {
		const despues = new Date(conOferta.oferta!.hasta).getTime() + 1;
		const p = listables([conOferta], despues)[0];
		expect(p.precio).toBe(conOferta.precio);
		expect(p.oferta).toBeUndefined();
		const f = leerFiltros(new URLSearchParams('ofertas=1'));
		expect(listar([p], f, 'relevancia', 0).resultados).toHaveLength(0);
	});
	it('proximoFin: cuándo termina la primera oferta que sigue vigente', () => {
		const fines = PRODUCTOS_DEMO.filter((p) => p.oferta).map((p) =>
			new Date(p.oferta!.hasta).getTime()
		);
		expect(proximoFin(PRODUCTOS_DEMO, AHORA)).toBe(Math.min(...fines));
		expect(proximoFin(PRODUCTOS_DEMO, Math.max(...fines))).toBe(Infinity);
	});
});

describe('resumir', () => {
	it('saca lo pesado y lo dice', () => {
		const completo: Producto = {
			...PRODUCTOS_DEMO[0],
			descripcionHtml: '<p>Hola</p>',
			videos: ['v.mp4']
		};
		const r = resumir(completo);
		expect(r.resumido).toBe(true);
		expect(r.descripcion).toEqual([]);
		expect(r.specs).toEqual([]);
		expect('descripcionHtml' in r).toBe(false);
		expect('videos' in r).toBe(false);
		// Lo que usan la tarjeta y el carrito queda igual.
		expect(r.precio).toBe(completo.precio);
		expect(r.oferta).toEqual(completo.oferta);
		expect(r.niveles).toEqual(completo.niveles);
		expect(r.stock).toBe(completo.stock);
		expect(r.peso).toBe(completo.peso);
		// Y el original no se toca.
		expect(completo.descripcion.length).toBeGreaterThan(0);
	});
});

describe('resumenDe: lo que saben el encabezado, el menú y el pie', () => {
	const r = resumenDe(visibles);
	it('cuenta por categoría y por subcategoría', () => {
		expect(r.total).toBe(visibles.length);
		for (const c of CATEGORIAS_DEMO) {
			expect(r.porCategoria[c.slug] ?? 0).toBe(
				visibles.filter((p) => p.categoria === c.slug).length
			);
			for (const s of c.subs)
				expect(r.porSub[`${c.slug}/${s.slug}`] ?? 0).toBe(
					visibles.filter((p) => p.categoria === c.slug && p.sub === s.slug).length
				);
		}
	});
	it('las marcas, en orden, y si hay ofertas y outlet', () => {
		expect(r.marcas).toEqual(['Bahco', 'Duff', 'Ingco']);
		expect(r.hayOfertas).toBe(true);
		expect(r.hayOutlet).toBe(true);
		const sinNada = resumenDe(visibles.filter((p) => !p.oferta && !p.outlet && !p.liquidacion));
		expect(sinNada.hayOfertas).toBe(false);
		expect(sinNada.hayOutlet).toBe(false);
	});
	it('la foto de la categoría es la del producto más nuevo que tiene una y no es outlet', () => {
		const conFotos = visibles.map((p, i) => ({ ...p, imagenes: [`foto-${i}.webp`] }));
		const fotos = resumenDe(conFotos).fotoDeCategoria;
		for (const c of CATEGORIAS_DEMO) {
			const primero = conFotos.find((p) => p.categoria === c.slug && !p.outlet);
			expect(fotos[c.slug]).toBe(primero?.imagenes[0]);
		}
		expect(r.fotoDeCategoria).toEqual({});
	});
});

describe('tirasDeInicio', () => {
	const t = tirasDeInicio(visibles);
	const normales = visibles.filter((p) => !p.outlet && !p.liquidacion);
	it('ofertas: las que terminan antes, primero, y sin el outlet', () => {
		const esperadas = normales
			.filter((p) => pctOferta(p))
			.sort((a, b) => (a.oferta?.hasta ?? '').localeCompare(b.oferta?.hasta ?? ''))
			.slice(0, 8);
		expect(slugs(t.ofertas)).toEqual(slugs(esperadas));
		expect(slugs(t.ofertas)).toEqual([
			'sierra-circular-185mm',
			'taladro-percutor-13mm',
			'hidrolavadora-1800w'
		]);
	});
	it('recién llegados, precio por cantidad y outlet', () => {
		expect(slugs(t.nuevos)).toEqual(slugs(normales.slice(0, 8)));
		expect(slugs(t.mayoristas)).toEqual(
			slugs(normales.filter((p) => p.niveles?.length).slice(0, 4))
		);
		expect(slugs(t.outlet)).toEqual([
			'caja-herramientas-19',
			'lijadora-orbital-240w',
			'bordeadora-1000w'
		]);
		expect(t.hayMayoristas).toBe(true);
	});
});

describe('relacionadosDe', () => {
	const p = PRODUCTOS_DEMO.find((x) => x.slug === 'taladro-percutor-13mm')!;
	const r = relacionadosDe(visibles, p);

	it('hasta cuatro de su categoría, sin el propio', () => {
		expect(r).toHaveLength(4);
		expect(r.every((x) => x.categoria === p.categoria && x.slug !== p.slug)).toBe(true);
	});

	it('primero los de su misma subcategoría, y dentro de cada grupo los de precio más parecido', () => {
		const mismos = visibles.filter(
			(x) => x.categoria === p.categoria && x.sub === p.sub && x.slug !== p.slug
		);
		const n = Math.min(4, p.sub ? mismos.length : 0);
		expect(r.slice(0, n).every((x) => x.sub === p.sub)).toBe(true);
		expect(r.slice(n).every((x) => x.sub !== p.sub || !p.sub)).toBe(true);
		const lejos = (x: Producto) => Math.abs(x.precio - p.precio);
		for (const grupo of [r.slice(0, n), r.slice(n)])
			expect(grupo.map(lejos)).toEqual([...grupo.map(lejos)].sort((a, b) => a - b));
	});
});

describe('marcasConCantidad', () => {
	it('cada marca con sus productos, de la A a la Z, y la suma da todo lo que tiene marca', () => {
		const m = marcasConCantidad(visibles);
		expect(m.map((x) => x.marca)).toEqual(
			[...m.map((x) => x.marca)].sort((a, b) => a.localeCompare(b, 'es'))
		);
		expect(m.reduce((s, x) => s + x.n, 0)).toBe(visibles.filter((x) => x.marca).length);
	});
});

describe('sugerir', () => {
	it('con menos de dos letras no sugiere', () => {
		expect(sugerir(visibles, '')).toEqual([]);
		expect(sugerir(visibles, ' t ')).toEqual([]);
	});
	it('hasta cinco, con la búsqueda de /buscar', () => {
		expect(slugs(sugerir(visibles, 'tal'))).toEqual(slugs(buscar(visibles, 'tal').slice(0, 5)));
		expect(sugerir(visibles, 'ingco').length).toBe(5);
	});
});

describe('lo que llega en la dirección', () => {
	it('ordenDe: el de la dirección, si no el recordado, si no el de siempre', () => {
		expect(ordenDe('menor', 'mayor')).toBe('menor');
		expect(ordenDe(null, 'mayor')).toBe('mayor');
		expect(ordenDe(null, null)).toBe('relevancia');
		expect(ordenDe(null, 'cualquiera')).toBe('relevancia');
		// Uno que no existe en la dirección no cae al recordado: antes tampoco.
		expect(ordenDe('cualquiera', 'mayor')).toBe('relevancia');
	});
	it('acotar', () => {
		expect(acotar(null, 0, 100, 12)).toBe(12);
		expect(acotar('', 0, 100, 12)).toBe(12);
		expect(acotar('abc', 0, 100, 12)).toBe(12);
		expect(acotar('-5', 0, 100, 12)).toBe(0);
		expect(acotar('5000', 0, 100, 12)).toBe(100);
		expect(acotar('24.9', 0, 100, 12)).toBe(24);
	});
	it('leerSlugs: sin vacíos ni repetidos, y hasta el tope', () => {
		expect(leerSlugs(null)).toEqual([]);
		expect(leerSlugs('a, b,,a ,c')).toEqual(['a', 'b', 'c']);
		const cien = Array.from({ length: 100 }, (_, i) => `p-${i}`).join(',');
		expect(leerSlugs(cien)).toHaveLength(MAXIMO_SLUGS);
	});
	it('leerFiltros: las subcategorías sólo valen con su categoría', () => {
		expect(leerFiltros(new URLSearchParams('sub=taladros')).subs).toEqual([]);
		expect(leerFiltros(new URLSearchParams('cat=electricas&sub=taladros')).subs).toEqual([
			'taladros'
		]);
		expect(leerFiltros(new URLSearchParams('ofertas=1&outlet=0')).ofertas).toBe(true);
		expect(leerFiltros(new URLSearchParams('ofertas=1&outlet=0')).outlet).toBe(false);
	});
});
