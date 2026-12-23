// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import { sinImpuestos } from './precio';

describe('sinImpuestos', () => {
	it('saca el IVA del precio final, al 21 y al 10,5 %', () => {
		expect(sinImpuestos(2484, 21)).toBe(2053);
		expect(sinImpuestos(2484, 10.5)).toBe(2248);
	});
	it('un producto exento queda igual', () => expect(sinImpuestos(1000, 0)).toBe(1000));
	it('sin la alícuota no inventa', () => {
		expect(sinImpuestos(2484, undefined)).toBeNull();
		expect(sinImpuestos(2484, NaN)).toBeNull();
	});
});
