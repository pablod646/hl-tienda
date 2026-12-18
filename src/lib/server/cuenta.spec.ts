import { describe, expect, it } from 'vitest';
import { volverSeguro } from './cuenta';

describe('volverSeguro', () => {
	it('deja una página del sitio, con su búsqueda', () => {
		expect(volverSeguro('/pago')).toBe('/pago');
		expect(volverSeguro('/buscar?cat=a&sub=b')).toBe('/buscar?cat=a&sub=b');
	});
	it('no deja salir del sitio', () => {
		for (const v of [
			'//malo.com',
			'/\\malo.com',
			'/\t/malo.com',
			'/\n/malo.com',
			'https://malo.com',
			'malo.com',
			'',
			null,
			undefined
		])
			expect(volverSeguro(v)).toBe('/cuenta');
	});
	it('no vuelve a ingresar ni a crear la cuenta', () => {
		expect(volverSeguro('/cuenta/ingresar?volver=/pago')).toBe('/cuenta');
		expect(volverSeguro('/cuenta/registro')).toBe('/cuenta');
	});
});
