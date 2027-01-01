// ─── El feed de productos para Google Merchant Center ───
//
// Lo que Google necesita para mostrar los productos en la pestaña Shopping y en las fichas
// gratuitas: un XML (RSS 2.0 con el espacio de nombres `g:`) con un ítem por producto publicado, con stock o
// sin él (el agotado va como `out_of_stock`: así Google no lo da de baja y lo retoma al volver).
// Sale del mismo catálogo que el sitio, así que precio y stock son los que se ven en la ficha
// (Google compara las dos cosas y rechaza el producto si no coinciden).
//
// El costo de envío no va acá: depende del destino y se configura en la cuenta de Merchant Center.
import { rutaProducto } from './rutas';
import type { Categoria, Producto } from './datos';
import { skuParaGoogle, skuPublico } from './sku';

const xml = (s: string) =>
	s
		.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

const cortar = (s: string, max: number) =>
	s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;

/** «84990.00 ARS»: como pide Google. */
const precio = (n: number) => `${n.toFixed(2)} ARS`;

/** El estado para Google: sólo conoce nuevo, reacondicionado y usado. */
function condicion(p: Pick<Producto, 'outlet'>): 'new' | 'refurbished' | 'used' {
	if (!p.outlet) return 'new';
	return p.outlet.estado === 'Reacondicionado' ? 'refurbished' : 'used';
}

/**
 * Un identificador por producto, estable y de hasta 50 caracteres: el modelo. Si se repite (el
 * mismo producto publicado normal y en outlet), el segundo lleva su dirección.
 */
export function idsDeFeed(productos: Pick<Producto, 'sku' | 'slug'>[]): string[] {
	const usados = new Set<string>();
	return productos.map((p) => {
		let id = skuParaGoogle(p.sku).slice(0, 50);
		if (!id || usados.has(id.toLowerCase())) id = p.slug.slice(0, 50);
		usados.add(id.toLowerCase());
		return id;
	});
}

export type ContextoDeFeed = {
	/** El dominio definitivo, sin barra al final. */
	sitio: string;
	categorias: Categoria[];
	ahora: number;
};

/** Los campos de un producto, en orden. Un valor vacío no se escribe. */
export function itemDeFeed(p: Producto, id: string, c: ContextoDeFeed): [string, string][] {
	const madre = c.categorias.find((x) => x.slug === p.categoria);
	const hija = p.sub ? madre?.subs.find((s) => s.slug === p.sub) : undefined;
	const fotos = (p.imagenes ?? []).map((f) => new URL(f, c.sitio).href);
	const descripcion = [p.resumen, ...p.descripcion].filter(Boolean).join('\n') || p.titulo;
	// Con una oferta vigente: el precio de siempre y, aparte, el de oferta con su vigencia.
	const enOferta = !!p.oferta && p.precioNormal !== undefined && p.precioNormal > p.precio;
	const campos: [string, string][] = [
		['g:id', id],
		['g:title', cortar(p.titulo, 150)],
		['g:description', cortar(descripcion, 5000)],
		['g:link', c.sitio + rutaProducto(p)],
		['g:image_link', fotos[0] ?? ''],
		...fotos.slice(1, 11).map((f): [string, string] => ['g:additional_image_link', f]),
		['g:availability', p.stock > 0 ? 'in_stock' : 'out_of_stock'],
		['g:price', precio(enOferta ? p.precioNormal! : p.precio)],
		['g:sale_price', enOferta ? precio(p.precio) : ''],
		[
			'g:sale_price_effective_date',
			enOferta
				? `${new Date(c.ahora).toISOString().slice(0, 16)}Z/${new Date(p.oferta!.hasta).toISOString().slice(0, 16)}Z`
				: ''
		],
		['g:condition', condicion(p)],
		['g:brand', p.marca],
		// El código de barras, cuando HL tiene uno válido: es lo que mejor identifica el producto.
		['g:gtin', p.gtin ?? ''],
		['g:mpn', skuPublico(p.sku)],
		// Sin código de barras, con marca y modelo Google igual lo identifica.
		['g:identifier_exists', p.gtin || (p.marca && skuPublico(p.sku)) ? '' : 'no'],
		['g:product_type', [madre?.nombre, hija?.nombre].filter(Boolean).join(' > ')],
		['g:shipping_weight', p.peso > 0 ? `${p.peso} kg` : '']
	];
	return campos.filter(([, v]) => v !== '');
}

/** El feed entero. Sólo entran los productos con foto: sin foto Google los rechaza. */
export function feedDeProductos(publicados: Producto[], c: ContextoDeFeed): string {
	const conFoto = publicados.filter((p) => (p.imagenes?.length ?? 0) > 0 && p.precio > 0);
	const ids = idsDeFeed(conFoto);
	const items = conFoto.map((p, i) => {
		const campos = itemDeFeed(p, ids[i], c)
			.map(([k, v]) => `\t\t\t<${k}>${xml(v)}</${k}>`)
			.join('\n');
		return `\t\t<item>\n${campos}\n\t\t</item>`;
	});
	return (
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
		'\t<channel>\n' +
		'\t\t<title>Herramientas Litoral</title>\n' +
		`\t\t<link>${xml(c.sitio)}</link>\n` +
		'\t\t<description>Herramientas con envío a todo el país</description>\n' +
		items.join('\n') +
		'\n\t</channel>\n</rss>\n'
	);
}
