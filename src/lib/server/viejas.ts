// ─── Las direcciones de la tienda anterior (Mercado Shops) ───
//
// Este dominio tuvo antes una tienda de Mercado Shops, y Google y los enlaces guardados siguen
// trayendo visitas a sus direcciones:
//   /listado/herramientas/herramientas-manuales/fijacion/llaves/francesa/marca-bahco/_PriceRange_0-9000
//   /MLA-1143304409-cuchillo-bahco-2444-sierra-serrucho-_JM
//   /hidrolavadora-alta-presion-nexus-1400w/up/MLAU153292183  (y /p/MLA…)
// Cada una va a lo más parecido que hoy tenga productos. Una publicación vieja que no se parece a
// nada sigue siendo «no encontrada»: mandarla a cualquier lado confunde al cliente y a Google.
import { direccionDe, rutaProducto } from '$lib/rutas';
import { leerFiltros, listar } from '$lib/busqueda';
import type { Producto } from '$lib/datos';
import { skuPublico } from '$lib/sku';
import { leerVigente } from './busqueda';

const plano = (s: string) =>
	s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');

type Vieja = { tipo: 'listado' | 'publicacion'; texto: string };

/** Qué decía la dirección vieja, en palabras separadas por guiones; null si no es de aquéllas. */
export function leerVieja(pathname: string): Vieja | null {
	let ruta: string;
	try {
		ruta = plano(decodeURIComponent(pathname));
	} catch {
		return null;
	}
	if (/^\/listado(\/|$)/.test(ruta)) {
		// Lo que sigue a un guion bajo son filtros (precio, envío, orden): no dicen qué se buscaba.
		const partes = ruta
			.split('/')
			.slice(2)
			.map((p) => p.split('_')[0]);
		return { tipo: 'listado', texto: partes.filter(Boolean).join('-') };
	}
	// Los listados sueltos: una búsqueda con sus filtros pegados (`/llave_PriceRange_4500-6000`).
	const suelto =
		/^\/([a-z0-9-]+)_(?:pricerange|costoenvio|envio|envioespecial|discount|installments|orderid|desde|brand|noindex)_/.exec(
			ruta
		);
	if (suelto) return { tipo: 'listado', texto: suelto[1] };
	const publicacion =
		/^\/mla-?\d+-(.+?)(?:-?_jm)?\/?$/.exec(ruta) ?? /^\/([^/]+)\/u?p\/mlau?\d+(?:\/|$)/.exec(ruta);
	return publicacion ? { tipo: 'publicacion', texto: publicacion[1] } : null;
}

const MANUALES = 'cat=herramientas-manuales';
const MEDICION = 'cat=testers-y-equipos-de-medicion';
const CAJAS = 'cat=cajas-y-organizadores';
const enManuales = (sub: string) => `${MANUALES}&sub=herramientas-manuales-${sub}`;
const enMedicion = (sub: string) => `${MEDICION}&sub=testers-y-equipos-de-medicion-${sub}`;

type Tema = [patron: RegExp, categoria: string | null, busqueda: string | null];

// Qué se buscaba → la categoría de hoy y la búsqueda más precisa. Vale el primer tema que
// coincide con la dirección entera (`sets-herramientas-sets-llaves-…`): van de lo más puntual a lo
// más general. Son los que más llegan.
const TEMAS: Tema[] = [
	[/hidrolavadora/, null, 'hidrolavadora'],
	[/remachadora/, null, 'remachadora'],
	[/engrampadora|clavadora/, null, 'engrampadora'],
	[/caballete/, null, 'caballete'],
	[/torquimetro/, null, 'torquimetro'],
	[/tijera/, null, 'tijera'],
	[/extractor/, enManuales('extraccion'), 'extractor'],
	[/impacto/, null, 'llave impacto'],
	[/mecha/, null, 'mecha'],
	[/martillo/, enManuales('martillos'), 'martillo'],
	[/cartuchera|porta-herramientas/, CAJAS, 'cartuchera'],
	[/sets/, enManuales('sets-de-herramientas'), null],
	[/destornillador/, null, 'destornillador'],
	[/crique/, enManuales('fijacion'), 'llave crique'],
	[/juego.*llave|combinadas/, enManuales('sets-de-herramientas'), 'llave'],
	[/francesa|llaves?-ajustable/, enManuales('fijacion'), 'llave francesa'],
	[/loro/, enManuales('pinzas'), 'pico de loro'],
	[/alicate/, enManuales('pinzas'), 'alicate'],
	[/pinza/, enManuales('pinzas'), 'pinza'],
	[/sargento/, enManuales('prensas-sargento'), 'sargento'],
	[/espatula|albanileria/, enManuales('albanileria'), 'espatula'],
	[/cuchillo/, null, 'cuchillo'],
	[/cuchilla/, enManuales('corte-y-desbaste'), 'cuchilla'],
	[/escuadra/, enMedicion('medidores-de-longitud'), 'escuadra'],
	[/nivel/, enMedicion('niveles'), 'nivel'],
	[/medidores-longitud|cintas-metricas/, enMedicion('medidores-de-longitud'), 'cinta metrica'],
	[/testers|medicion/, MEDICION, 'tester'],
	[/neumatic/, null, 'neumatica'],
	[/llave|fijacion/, enManuales('fijacion'), 'llave'],
	[/herramientas-manuales/, MANUALES, null],
	[/jardin/, 'cat=herramientas-para-jardin', null],
	[/vehiculo/, 'cat=herramientas-para-vehiculos', null]
];

/** El mismo producto: su modelo está escrito en la dirección, junto a su marca. */
function mismoProducto(texto: string, productos: Producto[]): Producto | null {
	const palabras = `-${texto}-`;
	const iguales = productos.filter((p) => {
		const modelo = plano(skuPublico(p.sku)).replace(/[^a-z0-9]+/g, '-');
		const marca = plano(p.marca).replace(/[^a-z0-9]+/g, '-');
		if (modelo.length < 4 || !marca) return false;
		return palabras.includes(`-${modelo}-`) && palabras.includes(`-${marca}-`);
	});
	return iguales.length === 1 ? iguales[0] : null;
}

/** Adónde va una dirección de la tienda anterior; null si no es una, o si no hay nada parecido. */
export async function destinoDeVieja(pathname: string): Promise<string | null> {
	// La portada de la tienda anterior.
	if (/^\/home\/?$/i.test(pathname)) return '/';
	const vieja = leerVieja(pathname);
	if (!vieja) return null;
	const v = await leerVigente();
	// Sin catálogo no se sabe adónde va: la página contesta 503 y se vuelve a probar más tarde.
	if (v.caido) return null;

	const { tipo, texto } = vieja;
	if (tipo === 'publicacion') {
		const igual = mismoProducto(texto, v.visibles);
		if (igual) return rutaProducto(igual);
	}

	const tema = TEMAS.find(([patron]) => patron.test(texto));
	const categoria = tema?.[1] ?? null;
	const busqueda = tema?.[2] ? `q=${encodeURIComponent(tema[2])}` : null;
	// Un listado va a la categoría, que es lo que Google puede mostrar (las búsquedas llevan
	// «noindex»). Una publicación, a la búsqueda, que es más parecida a lo que se quería ver.
	const destinos = tipo === 'listado' ? [categoria, busqueda] : [busqueda, categoria];
	const destino = destinos.find(
		(d) =>
			d &&
			listar(v.visibles, leerFiltros(new URLSearchParams(d)), 'relevancia', 0).resultados.length
	);
	if (destino) return direccionDe(new URLSearchParams(destino));
	return tipo === 'listado' ? '/categorias' : null;
}
