// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import { listables } from './busqueda';
import { CATEGORIAS_DEMO, PRODUCTOS_DEMO, type Producto } from './datos';
import { feedDeProductos, idsDeFeed, itemDeFeed } from './feed';

const AHORA = Date.UTC(2026, 11, 22, 12);
const c = { sitio: 'https://tienda.test', categorias: CATEGORIAS_DEMO, ahora: AHORA };
const base: Producto = {
	...PRODUCTOS_DEMO[0],
	slug: 'taladro-x',
	sku: '30-id7118-4',
	marca: 'Ingco',
	titulo: 'Taladro & atornillador <20 V>',
	imagenes: ['/img/a.webp', 'https://cdn.test/b.webp'],
	precio: 84990,
	precioNormal: undefined,
	oferta: undefined,
	outlet: undefined,
	stock: 3
};
const campo = (p: Producto, k: string) =>
	itemDeFeed(p, 'ID', c)
		.filter(([n]) => n === k)
		.map(([, v]) => v);

describe('itemDeFeed', () => {
	it('precio, stock, fotos y enlace como los pide Google', () => {
		expect(campo(base, 'g:price')).toEqual(['84990.00 ARS']);
		expect(campo(base, 'g:availability')).toEqual(['in_stock']);
		expect(campo(base, 'g:link')).toEqual(['https://tienda.test/p/taladro-x']);
		expect(campo(base, 'g:image_link')).toEqual(['https://tienda.test/img/a.webp']);
		expect(campo(base, 'g:additional_image_link')).toEqual(['https://cdn.test/b.webp']);
		expect(campo(base, 'g:mpn')).toEqual(['ID7118-4']);
		expect(campo(base, 'g:condition')).toEqual(['new']);
		expect(campo(base, 'g:sale_price')).toEqual([]);
		expect(campo(base, 'g:identifier_exists')).toEqual([]);
		expect(campo(base, 'g:gtin')).toEqual([]);
	});

	it('el agotado va como sin stock y el código de barras, cuando lo hay', () => {
		expect(campo({ ...base, stock: 0 }, 'g:availability')).toEqual(['out_of_stock']);
		expect(campo({ ...base, gtin: '7790001000019' }, 'g:gtin')).toEqual(['7790001000019']);
		const sinMarca = { ...base, marca: '' };
		expect(campo(sinMarca, 'g:identifier_exists')).toEqual(['no']);
		expect(campo({ ...sinMarca, gtin: '7790001000019' }, 'g:identifier_exists')).toEqual([]);
	});

	it('con oferta: el precio de siempre, el de oferta y hasta cuándo', () => {
		const p = {
			...base,
			precio: 70000,
			precioNormal: 84990,
			oferta: { pct: 18, precio: 70000, hasta: '2026-12-31T02:59:00Z' }
		};
		expect(campo(p, 'g:price')).toEqual(['84990.00 ARS']);
		expect(campo(p, 'g:sale_price')).toEqual(['70000.00 ARS']);
		expect(campo(p, 'g:sale_price_effective_date')).toEqual([
			'2026-12-22T12:00Z/2026-12-31T02:59Z'
		]);
	});

	it('sin marca no hay identificador; el outlet es usado o reacondicionado', () => {
		expect(campo({ ...base, marca: '' }, 'g:identifier_exists')).toEqual(['no']);
		const outlet = { estado: 'Caja abierta' as const, detalle: '', garantia: '' };
		expect(campo({ ...base, outlet }, 'g:condition')).toEqual(['used']);
		expect(
			campo({ ...base, outlet: { ...outlet, estado: 'Reacondicionado' } }, 'g:condition')
		).toEqual(['refurbished']);
	});
});

describe('envío y ficha técnica', () => {
	const con = (extra: object, p: Producto = base) =>
		Object.fromEntries(itemDeFeed(p, 'ID', { ...c, ...extra }).map(([k, v]) => [k, v]));
	it('sin datos de HL no declara envío ni preparación', () => {
		const x = con({});
		expect(x['g:shipping']).toBeUndefined();
		expect(x['g:free_shipping_threshold']).toBeUndefined();
		expect(x['g:min_handling_time']).toBeUndefined();
	});
	it('envío gratis sólo desde el importe de HL; el umbral va en todos', () => {
		const caro = con({ envioGratisDesde: 50000 });
		expect(caro['g:shipping']).toEqual([
			['g:country', 'AR'],
			['g:price', '0.00 ARS']
		]);
		const barato = con({ envioGratisDesde: 100000 });
		expect(barato['g:shipping']).toBeUndefined();
		expect(barato['g:free_shipping_threshold']).toEqual([
			['g:country', 'AR'],
			['g:price_threshold', '100000.00 ARS']
		]);
	});
	it('los días de preparación, también si son cero', () => {
		expect(con({ preparacionDias: 0 })['g:min_handling_time']).toBe('0');
		expect(con({ preparacionDias: 2 })['g:max_handling_time']).toBe('2');
	});
	it('la ficha técnica va dato por dato, sin lo que ya tiene su campo', () => {
		const p = {
			...base,
			specs: [
				['Marca', 'INGCO'],
				['Voltaje', '20 V'],
				['Potencia', ' '],
				['Garantía', '24 meses'],
				['Mandril', '13 mm <metal>']
			] as [string, string][]
		};
		const detalles = itemDeFeed(p, 'ID', c).filter(([k]) => k === 'g:product_detail');
		expect(detalles.map(([, v]) => (v as [string, string][])[0][1])).toEqual([
			'Voltaje',
			'Mandril'
		]);
		const x = feedDeProductos([p], c);
		expect(x).toContain(
			'<g:product_detail><g:attribute_name>Voltaje</g:attribute_name><g:attribute_value>20 V</g:attribute_value></g:product_detail>'
		);
		expect(x).toContain('13 mm &lt;metal&gt;');
	});
});

describe('feedDeProductos', () => {
	it('un ítem por producto con foto, con el texto escapado y los ids sin repetir', () => {
		const sinFoto = { ...base, slug: 'sin-foto', imagenes: [] };
		const repetido = { ...base, slug: 'taladro-x-outlet' };
		const x = feedDeProductos([base, sinFoto, repetido], c);
		expect(x.match(/<item>/g)).toHaveLength(2);
		expect(x).toContain('<g:title>Taladro &amp; atornillador &lt;20 V&gt;</g:title>');
		expect(idsDeFeed([base, repetido])).toEqual(['ID7118-4', 'taladro-x-outlet']);
	});

	it('los productos de ejemplo dan un XML con todos los que tienen foto', () => {
		const visibles = listables(PRODUCTOS_DEMO, AHORA);
		const x = feedDeProductos(visibles, c);
		expect(x.startsWith('<?xml')).toBe(true);
		expect(x.match(/<item>/g)?.length ?? 0).toBe(
			visibles.filter((p) => (p.imagenes?.length ?? 0) > 0).length
		);
	});
});
