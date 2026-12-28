// ─── Lo que la ficha de producto dice, fuera de la pantalla ───
//
// Textos y datos estructurados de la ficha, puros para poder probarlos: lo que Google lee de un
// producto (schema.org) y un par de frases que dependen de los datos.
import type { Producto } from './datos';
import { skuPublico } from './sku';

const sinSignos = (t: string) =>
	t
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();

/**
 * La bajada que va debajo del título. Un resumen que empieza repitiendo el título (los de antes
 * se armaban así) se muestra sin esa parte: el título ya está arriba, en grande.
 */
export function bajadaDe(resumen: string | null | undefined, titulo: string): string {
	const r = (resumen ?? '').trim();
	const t = titulo.trim();
	if (!r || !t) return r;
	if (sinSignos(r) === sinSignos(t)) return '';
	if (!r.toLowerCase().startsWith(t.toLowerCase())) return r;
	// Sólo si el título termina ahí: «Taladro 13» no es el comienzo de «Taladro 13mm…».
	if (!/^[\s.,;:·—–-]/.test(r.slice(t.length))) return r;
	const resto = r.slice(t.length).replace(/^[\s.,;:·—–-]+/, '');
	return resto ? resto.charAt(0).toUpperCase() + resto.slice(1) : '';
}

/** Cuánto queda, dicho como se dice: «Última unidad», «Quedan 3 unidades». */
export function textoPocoStock(disponible: number): string {
	return disponible === 1 ? '¡Última unidad!' : `¡Quedan ${disponible} unidades!`;
}

/** Si lo cargado ya habla de la garantía («Sin garantía», «Garantía de fábrica»): va tal cual. */
export const nombraGarantia = (garantia: string | null | undefined) =>
	/garant[ií]a/i.test(garantia ?? '');

/** La garantía de un producto que no tiene una cargada (pedido del dueño). */
export const GARANTIA_POR_DEFECTO = '24 meses';

/**
 * «24 Meses» → «de 24 meses»; lo que ya dice «garantía» o no es un plazo queda como está. Sin
 * garantía cargada vale la de fábrica de la tienda, salvo en una unidad de outlet (`outlet`), que
 * tiene la suya: ahí no se promete un plazo que nadie cargó.
 */
export function textoGarantia(garantia: string | null | undefined, outlet = false): string {
	const g = ((garantia ?? '').trim() || (outlet ? '' : GARANTIA_POR_DEFECTO)).replace(
		/[.\s]+$/,
		''
	);
	if (!g) return 'Garantía oficial';
	if (nombraGarantia(g)) return g;
	if (/^\d/.test(g) || /^(de|por)\s/i.test(g))
		return `Garantía ${/^\d/.test(g) ? 'de ' : ''}${g.toLowerCase()}`;
	return `Garantía: ${g}`;
}

/** Días para cambios que promete la tienda (lo dice la ficha). */
export const DIAS_DE_CAMBIO = 30;
/**
 * Lo que se le declara a Google como devolución: los 10 días del arrepentimiento, que es lo
 * único que vale siempre y con reintegro. Los cambios a 30 días son un cambio, no una devolución.
 */
export const DIAS_DE_DEVOLUCION = 10;

/** Cómo le dice schema.org a cada estado del outlet (una caja abierta no es un usado). */
const CONDICION: Record<string, string> = {
	'Caja abierta': 'NewCondition',
	Reacondicionado: 'RefurbishedCondition',
	'Detalle estético': 'DamagedCondition',
	'Le falta una pieza': 'DamagedCondition'
};

/** Hasta cuándo vale el precio: el fin de la oferta o, sin oferta, el último día del mes que viene. */
export function precioValidoHasta(p: Pick<Producto, 'oferta'>, ahora: number): string {
	// El día en que termina, en la Argentina (a las 23:59 de acá, en UTC ya es el día siguiente).
	if (p.oferta?.hasta)
		return new Date(p.oferta.hasta).toLocaleDateString('en-CA', {
			timeZone: 'America/Argentina/Buenos_Aires'
		});
	const d = new Date(ahora);
	return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
}

export type ContextoDeFicha = {
	/** La dirección completa de la ficha. */
	direccion: string;
	/** Las fotos, con dirección completa. */
	fotos: string[];
	/** La descripción corta de la página. */
	bajada: string;
	/** El nombre de su categoría, como lo ve el cliente («Eléctricas > Taladros»). */
	categoria?: string;
	/** Si este producto solo ya alcanza el envío gratis (la etiqueta «Envío gratis» de la tarjeta). */
	envioGratis?: boolean;
	ahora: number;
};

/**
 * El producto como lo entiende Google (schema.org/Product): nombre, fotos, marca, modelo, la
 * ficha técnica, precio con su vigencia, si hay stock y la devolución. No se declara nada que la
 * tienda no cumpla siempre: el envío depende del código postal y de la forma de entrega, así que
 * sólo se declara cuando es gratis (`envioGratis`); y una unidad de outlet no declara devolución.
 * La devolución es la del arrepentimiento: por correo y sin costo para el cliente (lo paga la
 * tienda, ley 24.240 art. 34).
 */
export function datosDeProducto(p: Producto, c: ContextoDeFicha): Record<string, unknown> {
	const modelo = skuPublico(p.sku);
	const propiedades = (p.specs ?? [])
		.filter(([k, v]) => k?.trim() && v?.trim())
		.slice(0, 25)
		.map(([k, v]) => ({ '@type': 'PropertyValue', name: k.trim(), value: v.trim() }));
	return {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: p.titulo,
		description: c.bajada,
		image: c.fotos,
		sku: modelo,
		...(p.gtin ? { gtin: p.gtin } : {}),
		...(p.marca ? { brand: { '@type': 'Brand', name: p.marca } } : {}),
		...(c.categoria ? { category: c.categoria } : {}),
		...(propiedades.length ? { additionalProperty: propiedades } : {}),
		offers: {
			'@type': 'Offer',
			url: c.direccion,
			priceCurrency: 'ARS',
			price: p.precio,
			priceValidUntil: precioValidoHasta(p, c.ahora),
			availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
			itemCondition: `https://schema.org/${
				p.outlet ? (CONDICION[p.outlet.estado] ?? 'UsedCondition') : 'NewCondition'
			}`,
			seller: { '@type': 'Organization', name: 'Herramientas Litoral' },
			...(p.outlet
				? {}
				: {
						hasMerchantReturnPolicy: {
							'@type': 'MerchantReturnPolicy',
							applicableCountry: 'AR',
							returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
							merchantReturnDays: DIAS_DE_DEVOLUCION,
							returnMethod: 'https://schema.org/ReturnByMail',
							returnFees: 'https://schema.org/FreeReturn'
						}
					}),
			...(c.envioGratis
				? {
						shippingDetails: {
							'@type': 'OfferShippingDetails',
							shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'ARS' },
							shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'AR' }
						}
					}
				: {})
		}
	};
}
