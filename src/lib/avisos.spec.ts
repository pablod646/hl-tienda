// @ts-ignore: vitest no está instalado en el sitio; se corre con `npx vitest run`.
import { describe, expect, it } from 'vitest';
import { conAviso, leerRecordados, resultadoDe, sinAviso, slugsDeHl } from './avisos';

describe('avisos de stock', () => {
	it('lee lo guardado y descarta lo que no es una dirección', () => {
		expect(leerRecordados('["taladro-13mm","taladro-13mm","No Válido",7]')).toEqual([
			'taladro-13mm'
		]);
		expect(leerRecordados('{"a":1}')).toEqual([]);
		expect(leerRecordados('roto')).toEqual([]);
		expect(leerRecordados(null)).toEqual([]);
	});
	it('lo de HL: sólo direcciones', () => {
		expect(slugsDeHl(['a-b', null, 'c'])).toEqual(['a-b', 'c']);
		expect(slugsDeHl('a-b')).toEqual([]);
	});
	it('suma y quita sin repetir', () => {
		expect(conAviso(['a', 'b'], 'b')).toEqual(['b', 'a']);
		expect(sinAviso(['a', 'b'], 'a')).toEqual(['b']);
	});
	it('el resultado: sólo los motivos conocidos', () => {
		expect(resultadoDe(200, { ok: true })).toBe('ok');
		expect(resultadoDe(409, { ok: false, motivo: 'con_stock' })).toBe('con_stock');
		expect(resultadoDe(500, { ok: false, motivo: 'otra' })).toBe('error');
		expect(resultadoDe(0, {})).toBe('error');
	});
});
