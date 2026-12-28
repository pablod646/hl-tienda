// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import { PRODUCTOS_DEMO } from './datos';
import {
	bajadaDe,
	datosDeProducto,
	precioValidoHasta,
	textoGarantia,
	textoPocoStock
} from './ficha';
import { rutaMarca, slugMarca } from './sitio';

describe('bajadaDe', () => {
	it('saca el título repetido adelante y deja lo demás', () => {
		expect(bajadaDe('Taladro 20 V INGCO. Tipo de pila ion de litio.', 'Taladro 20 V INGCO')).toBe(
			'Tipo de pila ion de litio.'
		);
		expect(bajadaDe('Taladro 20 V INGCO.', 'Taladro 20 V INGCO')).toBe('');
		expect(bajadaDe('Perforá sin cables.', 'Taladro 20 V INGCO')).toBe('Perforá sin cables.');
		expect(bajadaDe(null, 'Taladro')).toBe('');
		expect(bajadaDe('Taladro 13mm percutor', 'Taladro 13')).toBe('Taladro 13mm percutor');
	});
});

describe('textos de la ficha', () => {
	it('el stock y la garantía se dicen como se dicen', () => {
		expect(textoPocoStock(1)).toBe('¡Última unidad!');
		expect(textoPocoStock(3)).toBe('¡Quedan 3 unidades!');
		expect(textoGarantia('24 Meses')).toBe('Garantía de 24 meses');
		expect(textoGarantia('Garantía de fábrica.')).toBe('Garantía de fábrica');
		expect(textoGarantia('De por vida')).toBe('Garantía de por vida');
		expect(textoGarantia('Oficial INGCO')).toBe('Garantía: Oficial INGCO');
		expect(textoGarantia('')).toBe('Garantía de 24 meses');
		expect(textoGarantia(null)).toBe('Garantía de 24 meses');
		expect(textoGarantia('', true)).toBe('Garantía oficial');
		expect(textoGarantia('Sin garantía')).toBe('Sin garantía');
	});
});

describe('datosDeProducto', () => {
	const p = PRODUCTOS_DEMO[0];
	const c = {
		direccion: 'https://tienda.test/p/x',
		fotos: ['https://tienda.test/f.jpg'],
		bajada: 'Una bajada',
		categoria: 'Eléctricas > Taladros',
		ahora: Date.UTC(2026, 11, 22)
	};

	it('lleva modelo, ficha técnica, vigencia del precio y la política de cambios', () => {
		const d = datosDeProducto(
			{ ...p, oferta: undefined, specs: [['Potencia', '710 W']] },
			c
		) as any;
		expect(d.category).toBe('Eléctricas > Taladros');
		expect(d.additionalProperty).toEqual([
			{ '@type': 'PropertyValue', name: 'Potencia', value: '710 W' }
		]);
		expect(d.offers.priceValidUntil).toBe('2027-01-31');
		expect(d.offers.hasMerchantReturnPolicy.merchantReturnDays).toBe(10);
		expect(d.offers.hasMerchantReturnPolicy.returnMethod).toBe('https://schema.org/ReturnByMail');
		expect(d.offers.hasMerchantReturnPolicy.returnFees).toBe('https://schema.org/FreeReturn');
		expect(d.offers.itemCondition).toBe('https://schema.org/NewCondition');
		expect(d.offers.shippingDetails).toBeUndefined();
	});

	it('declara el envío sólo cuando es gratis', () => {
		const d = datosDeProducto({ ...p, oferta: undefined }, { ...c, envioGratis: true }) as any;
		expect(d.offers.shippingDetails.shippingRate).toEqual({
			'@type': 'MonetaryAmount',
			value: 0,
			currency: 'ARS'
		});
		expect(d.offers.shippingDetails.shippingDestination.addressCountry).toBe('AR');
	});

	it('con oferta el precio vale hasta el día en que termina (de la Argentina)', () => {
		const hasta = '2026-12-31T02:59:59Z';
		expect(precioValidoHasta({ oferta: { pct: 10, hasta, precio: 1 } as any }, c.ahora)).toBe(
			'2026-12-30'
		);
	});

	it('el outlet dice su estado y no declara devolución', () => {
		const outlet = { estado: 'Caja abierta' as const, detalle: '', garantia: '6 meses' };
		const d = datosDeProducto({ ...p, outlet }, c) as any;
		expect(d.offers.itemCondition).toBe('https://schema.org/NewCondition');
		expect(d.offers.hasMerchantReturnPolicy).toBeUndefined();
		const r = datosDeProducto({ ...p, outlet: { ...outlet, estado: 'Reacondicionado' } }, c) as any;
		expect(r.offers.itemCondition).toBe('https://schema.org/RefurbishedCondition');
	});
});

describe('la dirección de una marca', () => {
	it('sin tildes, espacios ni signos', () => {
		expect(slugMarca('Black & Decker')).toBe('black-decker');
		expect(slugMarca('INGCO')).toBe('ingco');
		expect(rutaMarca('Würth Ñandú')).toBe('/marca/wurth-nandu');
		expect(rutaMarca('★')).toBe('');
	});
});
