// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { describe, expect, it } from 'vitest';
import {
	avisoDeUnion,
	conFavorito,
	deHl,
	leerGuardados,
	sinFavorito,
	TOPE_FAVORITOS,
	type Favorito
} from './favoritos';

const f = (slug: string): Favorito => ({ slug, titulo: slug, guardado: '2026-12-28T12:00:00Z' });

describe('leerGuardados', () => {
	it('sin nada, o con algo roto, empieza de cero', () => {
		expect(leerGuardados(null)).toEqual([]);
		expect(leerGuardados('{no es json')).toEqual([]);
		expect(leerGuardados('{"slug":"a"}')).toEqual([]);
	});
	it('saca lo que no es una dirección y los repetidos', () => {
		const texto = JSON.stringify([
			f('taladro-18v'),
			{ slug: 'Con Espacios' },
			null,
			f('taladro-18v'),
			{ slug: 'amoladora', titulo: 7 }
		]);
		expect(leerGuardados(texto).map((x) => x.slug)).toEqual(['taladro-18v', 'amoladora']);
		expect(leerGuardados(texto)[1].titulo).toBe('');
	});
	it('no pasa del tope', () => {
		const muchos = Array.from({ length: TOPE_FAVORITOS + 30 }, (_, i) => f(`p-${i}`));
		expect(leerGuardados(JSON.stringify(muchos))).toHaveLength(TOPE_FAVORITOS);
	});
});

describe('deHl', () => {
	it('lee los de la cuenta y si siguen publicados', () => {
		expect(
			deHl([
				{ slug: 'a', titulo: 'A', disponible: true, guardado_en: '2026-12-01T00:00:00Z' },
				{ slug: 'b', titulo: 'B', disponible: false, guardado_en: '2026-11-01T00:00:00Z' },
				{ slug: 'MAL' }
			])
		).toEqual([
			{ slug: 'a', titulo: 'A', guardado: '2026-12-01T00:00:00Z', disponible: true },
			{ slug: 'b', titulo: 'B', guardado: '2026-11-01T00:00:00Z', disponible: false }
		]);
		expect(deHl(null)).toEqual([]);
	});
});

describe('conFavorito y sinFavorito', () => {
	it('el nuevo queda primero y no se repite', () => {
		const lista = [f('a')];
		expect(conFavorito(lista, f('b'))?.map((x) => x.slug)).toEqual(['b', 'a']);
		expect(conFavorito(lista, f('a'))).toBe(lista);
	});
	it('en el tope no entra uno nuevo, pero uno que ya estaba no es un error', () => {
		const llena = Array.from({ length: TOPE_FAVORITOS }, (_, i) => f(`p-${i}`));
		expect(conFavorito(llena, f('otro'))).toBeNull();
		expect(conFavorito(llena, f('p-3'))).toBe(llena);
	});
	it('quitar uno que no estaba no cambia nada', () => {
		const lista = [f('a'), f('b')];
		expect(sinFavorito(lista, 'a').map((x) => x.slug)).toEqual(['b']);
		expect(sinFavorito(lista, 'z')).toBe(lista);
	});
});

describe('avisoDeUnion', () => {
	it('sólo avisa si alguno quedó afuera', () => {
		expect(avisoDeUnion(5, 0)).toBeNull();
		expect(avisoDeUnion(1, 1)).toBe(
			'Sumamos 1 favorito a tu cuenta. 1 no entró: el máximo es 200.'
		);
		expect(avisoDeUnion(12, 3)).toBe(
			'Sumamos 12 favoritos a tu cuenta. 3 no entraron: el máximo es 200.'
		);
	});
});
