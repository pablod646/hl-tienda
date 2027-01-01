// ─── Las direcciones de las categorías y de los productos ───
//
//   /herramientas-manuales                    una categoría
//   /herramientas-manuales/martillos          una subcategoría
//   /martillos/martillo-galponero-ingco-…     un producto, bajo su subcategoría (o su categoría)
//
// Cada tramo sale del NOMBRE de la categoría, que es lo que lee la gente. El identificador que
// guarda HL (`herramientas-manuales-martillos`, que además queda viejo cuando una subcategoría se
// muda de madre) sigue valiendo como tramo, pero redirige al del nombre.
//
// Por dentro no cambia nada: una categoría es el listado de `/buscar` con `cat` y `sub`, y un
// producto es la página `/p/[slug]`. `src/hooks.ts` le dice a SvelteKit cuál de las dos dibujar
// para cada dirección, y acá está la única tabla que lo decide, la misma en el servidor y en el
// navegador.
import type { Categoria } from './datos';

/**
 * Los primeros tramos que son del sitio: una categoría no puede llamarse así, y lo que cuelga de
 * ellos no es un producto. `rutas.spec.ts` controla que estén todas las carpetas de `src/routes`.
 */
export const RESERVADAS = new Set([
	'_app',
	'api',
	'arrepentimiento',
	'avisos',
	'ayuda',
	'buscar',
	'carrito',
	'categorias',
	'cuenta',
	'envio',
	'favoritos',
	'feed.xml',
	'fotos',
	'home',
	'listado',
	'marca',
	'marcas',
	'p',
	'pago',
	'pedido',
	'privacidad',
	'robots.txt',
	'sitemap.xml',
	'terminos'
]);

/** Un nombre como va en una dirección: «Prensas / Sargento» → `prensas-sargento`. */
export const tramoDe = (texto: string) =>
	texto
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

type Hija = {
	/** El identificador de HL. */
	slug: string;
	/** Su tramo después del de la madre. */
	tramo: string;
	/** Su tramo delante de un producto (casi siempre el mismo). */
	tramoProducto: string;
};
type Madre = {
	slug: string;
	tramo: string;
	/** Por identificador de HL. */
	hijas: Map<string, Hija>;
	/** Por tramo (el del nombre y, si está libre, el identificador de HL). */
	porTramo: Map<string, Hija>;
};
type Tabla = {
	/** Por identificador de HL. */
	madres: Map<string, Madre>;
	/** Por tramo (el del nombre y, si está libre, el identificador de HL). */
	porTramo: Map<string, Madre>;
};

let tabla: Tabla | null = null;

/** Arma la tabla con las categorías de hoy. La llaman el catálogo del servidor y el del navegador. */
export function fijarCategorias(categorias: Categoria[]) {
	if (categorias.length === 0) {
		// Sin categorías (la base no contesta) se sigue con las que se conocían.
		return;
	}
	const madres = new Map<string, Madre>();
	const porTramo = new Map<string, Madre>();
	for (const c of categorias) {
		// El nombre; si no sirve (vacío, de una sección del sitio o repetido), el identificador.
		let tramo = tramoDe(c.nombre);
		if (!tramo || RESERVADAS.has(tramo) || porTramo.has(tramo)) tramo = c.slug;
		if (RESERVADAS.has(tramo) || porTramo.has(tramo)) tramo = `c-${c.slug}`;
		const madre: Madre = { slug: c.slug, tramo, hijas: new Map(), porTramo: new Map() };
		for (const s of c.subs) {
			let t = tramoDe(s.nombre);
			if (!t || madre.porTramo.has(t)) t = s.slug;
			const hija: Hija = { slug: s.slug, tramo: t, tramoProducto: RESERVADAS.has(t) ? s.slug : t };
			madre.hijas.set(s.slug, hija);
			madre.porTramo.set(t, hija);
		}
		// El identificador de HL también lleva a la subcategoría, si no es el tramo de otra.
		for (const h of madre.hijas.values())
			if (!madre.porTramo.has(h.slug)) madre.porTramo.set(h.slug, h);
		madres.set(c.slug, madre);
		porTramo.set(tramo, madre);
	}
	for (const m of madres.values())
		if (!porTramo.has(m.slug) && !RESERVADAS.has(m.slug)) porTramo.set(m.slug, m);
	tabla = { madres, porTramo };
}

/** Si ya se conocen las categorías. */
export const hayCategorias = () => tabla !== null;

/** Sólo para las pruebas. */
export const olvidarCategorias = () => (tabla = null);

/** La dirección de una categoría o subcategoría, por sus identificadores de HL. */
export function rutaCategoria(cat: string, sub?: string): string {
	const madre = tabla?.madres.get(cat);
	const hija = sub ? madre?.hijas.get(sub) : undefined;
	// Una que no se conoce (un enlace viejo, los datos de ejemplo): la forma de siempre.
	if (!madre || (sub && !hija))
		return `/buscar?cat=${encodeURIComponent(cat)}${sub ? `&sub=${encodeURIComponent(sub)}` : ''}`;
	return hija ? `/${madre.tramo}/${hija.tramo}` : `/${madre.tramo}`;
}

/** La dirección de un producto: bajo su subcategoría o, si no tiene, bajo su categoría. */
export function rutaProducto(p: { slug: string; categoria: string; sub?: string }): string {
	const slug = encodeURIComponent(p.slug);
	const madre = tabla?.madres.get(p.categoria);
	if (!madre) return `/p/${slug}`;
	const hija = p.sub ? madre.hijas.get(p.sub) : undefined;
	const tramo = hija ? hija.tramoProducto : madre.tramo;
	// Si bajo ese tramo hay una subcategoría que se llama como el producto, gana la subcategoría.
	if (tabla?.porTramo.get(tramo)?.porTramo.has(p.slug)) return `/p/${slug}`;
	return `/${tramo}/${slug}`;
}

export type Ruta =
	| { tipo: 'listado'; cat: string; sub?: string }
	| { tipo: 'producto'; slug: string }
	/** Sin categorías conocidas no se sabe qué es: la página dice que la tienda tiene un problema. */
	| { tipo: 'sin-datos' };

/** Qué es una dirección: una categoría, un producto o ninguna de las dos (null). */
export function leerRuta(pathname: string): Ruta | null {
	let tramos: string[];
	try {
		tramos = pathname.split('/').filter(Boolean).map(decodeURIComponent);
	} catch {
		return null;
	}
	if (tramos.length < 1 || tramos.length > 2) return null;
	const [a, b] = tramos;
	if (RESERVADAS.has(a.toLowerCase())) return null;
	if (!tabla) {
		if (b !== undefined) return { tipo: 'producto', slug: b };
		// Un archivo suelto (`/favicon.ico`) no es una categoría.
		return a.includes('.') ? null : { tipo: 'sin-datos' };
	}
	const madre = tabla.porTramo.get(a);
	if (b === undefined) return madre ? { tipo: 'listado', cat: madre.slug } : null;
	const hija = madre?.porTramo.get(b);
	if (madre && hija) return { tipo: 'listado', cat: madre.slug, sub: hija.slug };
	return { tipo: 'producto', slug: b };
}

/** La página que dibuja esa dirección (`/buscar` o `/p/…`); null si es una dirección común. */
export function paginaDe(pathname: string): string | null {
	const r = leerRuta(pathname);
	if (!r) return null;
	return r.tipo === 'producto' ? `/p/${encodeURIComponent(r.slug)}` : '/buscar';
}

/**
 * Los filtros de un listado, como los entiende `/buscar`: los de la dirección más la categoría y
 * la subcategoría que vengan en el camino.
 */
export function filtrosDe(url: URL): URLSearchParams {
	const sp = new URLSearchParams(url.searchParams);
	const r = leerRuta(url.pathname);
	if (r?.tipo !== 'listado') return sp;
	const subs = sp.getAll('sub').filter((s) => s !== r.sub);
	sp.delete('cat');
	sp.delete('sub');
	sp.set('cat', r.cat);
	for (const s of r.sub ? [r.sub, ...subs] : subs) sp.append('sub', s);
	return sp;
}

/**
 * La dirección de un listado con esos filtros: la categoría y su única subcategoría van en el
 * camino y lo demás, después del «?». Sin categoría (o con una que no existe), `/buscar`.
 */
export function direccionDe(filtros: URLSearchParams): string {
	const sp = new URLSearchParams(filtros);
	const cat = sp.get('cat') ?? '';
	const subs = sp.getAll('sub');
	const madre = tabla?.madres.get(cat);
	let camino = '/buscar';
	if (madre) {
		sp.delete('cat');
		const una = subs.length === 1 ? madre.hijas.get(subs[0]) : undefined;
		if (una) sp.delete('sub');
		camino = una ? `/${madre.tramo}/${una.tramo}` : `/${madre.tramo}`;
	}
	const resto = sp.toString();
	return resto ? `${camino}?${resto}` : camino;
}

/**
 * Si un listado se pidió por una dirección que no es la suya (`/buscar?cat=…`, o el identificador
 * de HL en vez del nombre), su camino correcto; si ya es ése, null.
 */
export function caminoCorrecto(url: URL): string | null {
	const destino = direccionDe(filtrosDe(url));
	return destino.split('?')[0] === url.pathname.replace(/(.)\/$/, '$1') ? null : destino;
}

/**
 * Un enlace que viene armado de HL con la forma vieja (`/p/…`, `/buscar?cat=…`), con la de hoy.
 * `producto` busca un producto por su slug. Lo que no se reconoce queda como vino.
 */
export function direccionLimpia(
	enlace: string,
	producto: (slug: string) => { slug: string; categoria: string; sub?: string } | undefined
): string {
	const ficha = /^\/p\/([^/?#]+)$/.exec(enlace);
	if (ficha) {
		let slug = ficha[1];
		try {
			slug = decodeURIComponent(slug);
		} catch {
			return enlace;
		}
		const p = producto(slug);
		return p ? rutaProducto(p) : enlace;
	}
	if (/^\/buscar\?/.test(enlace) && !enlace.includes('#'))
		return direccionDe(new URLSearchParams(enlace.slice('/buscar?'.length)));
	return enlace;
}
