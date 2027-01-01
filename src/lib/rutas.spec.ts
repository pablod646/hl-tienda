// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
import { readdirSync } from 'node:fs';
// @ts-ignore
import { beforeEach, describe, expect, it } from 'vitest';
import type { Categoria } from './datos';
import {
	caminoCorrecto,
	direccionDe,
	direccionLimpia,
	fijarCategorias,
	filtrosDe,
	leerRuta,
	olvidarCategorias,
	paginaDe,
	RESERVADAS,
	rutaCategoria,
	rutaProducto
} from './rutas';

const cat = (slug: string, nombre: string, subs: [string, string][] = []): Categoria => ({
	slug,
	nombre,
	icono: 'wrench',
	subs: subs.map(([s, n]) => ({ slug: s, nombre: n }))
});

const CATS = [
	cat('herramientas-manuales', 'Herramientas manuales', [
		['herramientas-manuales-martillos', 'Martillos'],
		['herramientas-manuales-prensas-sargento', 'Prensas / Sargento'],
		['herramientas-manuales-sets', 'Sets']
	]),
	// Cambió de nombre en HL: el identificador quedó con el anterior.
	cat('testers-y-equipos-de-medicion', 'Medición', [['seguridad-laboral-niveles', 'Niveles']]),
	cat('accesorios', 'Accesorios', [
		['merceria-barras-de-silicona', 'Barras de silicona'],
		['accesorios-sets', 'Sets'],
		['accesorios-ayuda', 'Ayuda']
	]),
	// Se llama como una sección del sitio.
	cat('ayuda-tecnica', 'Ayuda')
];
const url = (s: string) => new URL(s, 'https://tienda.test');

beforeEach(() => fijarCategorias(CATS));

describe('las direcciones', () => {
	it('salen del nombre, no del identificador de HL', () => {
		expect(rutaCategoria('herramientas-manuales')).toBe('/herramientas-manuales');
		expect(rutaCategoria('herramientas-manuales', 'herramientas-manuales-martillos')).toBe(
			'/herramientas-manuales/martillos'
		);
		expect(rutaCategoria('testers-y-equipos-de-medicion', 'seguridad-laboral-niveles')).toBe(
			'/medicion/niveles'
		);
		expect(rutaCategoria('accesorios', 'merceria-barras-de-silicona')).toBe(
			'/accesorios/barras-de-silicona'
		);
	});
	it('una categoría que se llama como una sección del sitio usa su identificador', () => {
		expect(rutaCategoria('ayuda-tecnica')).toBe('/ayuda-tecnica');
		expect(leerRuta('/ayuda')).toBeNull();
	});
	it('una que no se conoce queda con la forma de siempre', () => {
		expect(rutaCategoria('nada', 'x')).toBe('/buscar?cat=nada&sub=x');
	});
	it('el producto va bajo su subcategoría, o su categoría si no tiene', () => {
		const p = { slug: 'martillo-ingco-hch', categoria: 'herramientas-manuales' };
		expect(rutaProducto({ ...p, sub: 'herramientas-manuales-martillos' })).toBe(
			'/martillos/martillo-ingco-hch'
		);
		expect(rutaProducto(p)).toBe('/herramientas-manuales/martillo-ingco-hch');
		expect(rutaProducto({ slug: 'x', categoria: 'nada' })).toBe('/p/x');
	});
	it('el tramo de un producto nunca es una sección del sitio', () => {
		expect(rutaProducto({ slug: 'x', categoria: 'accesorios', sub: 'accesorios-ayuda' })).toBe(
			'/accesorios-ayuda/x'
		);
	});
	it('si el producto se llama como una subcategoría de ese tramo, queda en /p/', () => {
		expect(rutaProducto({ slug: 'martillos', categoria: 'herramientas-manuales' })).toBe(
			'/p/martillos'
		);
	});
});

describe('leerRuta', () => {
	it('reconoce categorías, subcategorías y productos', () => {
		expect(leerRuta('/medicion')).toEqual({
			tipo: 'listado',
			cat: 'testers-y-equipos-de-medicion'
		});
		expect(leerRuta('/medicion/niveles')).toEqual({
			tipo: 'listado',
			cat: 'testers-y-equipos-de-medicion',
			sub: 'seguridad-laboral-niveles'
		});
		expect(leerRuta('/martillos/martillo-ingco-hch')).toEqual({
			tipo: 'producto',
			slug: 'martillo-ingco-hch'
		});
		// La categoría de adelante es decorativa: la ficha redirige a la correcta.
		expect(leerRuta('/cualquiera/martillo-ingco-hch')?.tipo).toBe('producto');
	});
	it('deja en paz lo que es del sitio y lo que no conoce', () => {
		for (const r of ['/', '/carrito', '/cuenta/ingresar', '/marca/ingco', '/p/x', '/a/b/c'])
			expect(leerRuta(r)).toBeNull();
		expect(leerRuta('/MLA-123-cuchillo-_JM')).toBeNull();
		expect(leerRuta('/%E0%A4%A')).toBeNull();
	});
	it('el identificador de HL también vale, y va al del nombre', () => {
		expect(leerRuta('/testers-y-equipos-de-medicion/seguridad-laboral-niveles')?.tipo).toBe(
			'listado'
		);
		expect(caminoCorrecto(url('/testers-y-equipos-de-medicion/seguridad-laboral-niveles'))).toBe(
			'/medicion/niveles'
		);
	});
	it('dice qué página dibuja cada una', () => {
		expect(paginaDe('/medicion/niveles')).toBe('/buscar');
		expect(paginaDe('/niveles/nivel-total')).toBe('/p/nivel-total');
		expect(paginaDe('/carrito')).toBeNull();
	});
	it('sin categorías conocidas no decide: la página avisa que hay un problema', () => {
		olvidarCategorias();
		expect(paginaDe('/medicion')).toBe('/buscar');
		expect(paginaDe('/niveles/nivel-total')).toBe('/p/nivel-total');
		expect(paginaDe('/favicon.ico')).toBeNull();
		expect(paginaDe('/cuenta/ingresar')).toBeNull();
	});
});

describe('los filtros', () => {
	it('se leen del camino y de lo que sigue al «?»', () => {
		const f = filtrosDe(url('/herramientas-manuales/martillos?marca=INGCO'));
		expect(f.get('cat')).toBe('herramientas-manuales');
		expect(f.getAll('sub')).toEqual(['herramientas-manuales-martillos']);
		expect(f.get('marca')).toBe('INGCO');
		expect(filtrosDe(url('/buscar?q=llave')).toString()).toBe('q=llave');
	});
	it('se escriben de vuelta en la misma dirección', () => {
		for (const d of [
			'/herramientas-manuales',
			'/herramientas-manuales/martillos',
			'/herramientas-manuales/martillos?marca=INGCO&orden=menor',
			'/herramientas-manuales?sub=herramientas-manuales-martillos&sub=herramientas-manuales-sets',
			'/buscar?q=llave',
			'/buscar'
		]) {
			expect(direccionDe(filtrosDe(url(d)))).toBe(d);
			expect(caminoCorrecto(url(d))).toBeNull();
		}
	});
	it('la forma anterior va a la nueva, con sus otros filtros', () => {
		expect(caminoCorrecto(url('/buscar?cat=herramientas-manuales'))).toBe('/herramientas-manuales');
		expect(
			caminoCorrecto(
				url('/buscar?cat=herramientas-manuales&sub=herramientas-manuales-martillos&marca=INGCO')
			)
		).toBe('/herramientas-manuales/martillos?marca=INGCO');
		expect(caminoCorrecto(url('/herramientas-manuales?sub=herramientas-manuales-sets'))).toBe(
			'/herramientas-manuales/sets'
		);
		// Una categoría que no existe se queda donde está (el listado dice que no hay nada).
		expect(caminoCorrecto(url('/buscar?cat=nada'))).toBeNull();
		// Una búsqueda no se toca, venga escrita como venga.
		expect(caminoCorrecto(url('/buscar?q=llave%20crique'))).toBeNull();
	});
});

describe('direccionLimpia', () => {
	const productos = new Map([
		['nivel-total', { slug: 'nivel-total', categoria: 'testers-y-equipos-de-medicion' }]
	]);
	const buscar = (s: string) => productos.get(s);
	it('pasa los enlaces que arma HL a la forma de hoy', () => {
		expect(direccionLimpia('/p/nivel-total', buscar)).toBe('/medicion/nivel-total');
		expect(direccionLimpia('/buscar?cat=accesorios&sub=accesorios-sets', buscar)).toBe(
			'/accesorios/sets'
		);
		expect(direccionLimpia('/buscar?ofertas=1', buscar)).toBe('/buscar?ofertas=1');
		expect(direccionLimpia('/buscar?marca=INGCO', buscar)).toBe('/buscar?marca=INGCO');
	});
	it('deja como vino lo que no reconoce', () => {
		expect(direccionLimpia('/p/otro', buscar)).toBe('/p/otro');
		expect(direccionLimpia('https://otro.sitio/x', buscar)).toBe('https://otro.sitio/x');
	});
});

describe('RESERVADAS', () => {
	it('tiene todas las secciones del sitio', () => {
		const carpetas = readdirSync(new URL('../routes', import.meta.url), { withFileTypes: true })
			.filter((d) => d.isDirectory())
			.map((d) => d.name);
		expect(carpetas.filter((c) => !RESERVADAS.has(c))).toEqual([]);
	});
});
