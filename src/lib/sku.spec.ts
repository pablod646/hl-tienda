// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import { idsDeFeed } from './feed';
import { buscar, skuPublico } from './sku';

describe('skuPublico', () => {
	it('saca el prefijo interno y el asterisco del final', () => {
		expect(skuPublico('30-id7118-4')).toBe('ID7118-4');
		expect(skuPublico('DOG17690*')).toBe('DOG17690');
		expect(skuPublico('36-dog17690*')).toBe('DOG17690');
		expect(skuPublico('')).toBe('');
	});
	it('se encuentra con el asterisco o sin él', () => {
		const p = [{ sku: 'DOG17690*', titulo: 'Máscara', marca: 'DOGO' }] as Parameters<
			typeof buscar
		>[0];
		expect(buscar(p, 'dog17690')).toHaveLength(1);
		expect(buscar(p, 'DOG17690*')).toHaveLength(1);
	});
	it('no cambia el identificador que ya conoce Google', () => {
		expect(idsDeFeed([{ sku: 'DOG17690*', slug: 'mascara' }])).toEqual(['DOG17690*']);
	});
});
