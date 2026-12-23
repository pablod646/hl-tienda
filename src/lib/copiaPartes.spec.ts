// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import { hayQueEscribir, partir, unir, type Filas } from './server/copiaPartes';

const lectura = (stock: number[], precio = 100): Filas => ({
	en: 1000,
	filas: stock.map((s, i) => ({ id: i, precio, stock: s, titulo: `P${i}` })),
	cats: [{ id: 'a' }]
});

describe('copia compartida del catálogo', () => {
	it('partir y unir devuelve lo mismo', () => {
		const v = lectura([3, 0, 7]);
		const { contenido, stock } = partir(v);
		expect(contenido.filas[0]).not.toHaveProperty('stock');
		expect(unir({ en: v.en, escrito: 1, huella: contenido.huella, stock }, contenido)).toEqual(v);
	});

	it('una venta no cambia el contenido; un precio, sí', () => {
		const a = partir(lectura([3, 0])).contenido.huella;
		expect(partir(lectura([2, 0])).contenido.huella).toBe(a);
		expect(partir(lectura([3, 0], 101)).contenido.huella).not.toBe(a);
	});

	it('no mezcla el stock de una lectura con los productos de otra', () => {
		const { contenido, stock } = partir(lectura([3, 0]));
		expect(unir({ en: 1, escrito: 1, huella: 'otra', stock }, contenido)).toBeNull();
		const corta = { en: 1, escrito: 1, huella: contenido.huella, stock: [3] };
		expect(unir(corta, contenido)).toBeNull();
	});

	it('escribe el contenido si no hay, si cambió o si está por vencer', () => {
		const m = { en: 0, escrito: 0, huella: 'a', stock: [] };
		expect(hayQueEscribir(null, 'a', 10, 100)).toBe(true);
		expect(hayQueEscribir(m, 'b', 10, 100)).toBe(true);
		expect(hayQueEscribir(m, 'a', 10, 100)).toBe(false);
		expect(hayQueEscribir(m, 'a', 51, 100)).toBe(true);
	});
});
