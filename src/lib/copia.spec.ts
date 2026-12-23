// El sitio todavía no tiene vitest instalado (ver `busqueda.spec.ts`).
// @ts-ignore
import { beforeEach, describe, expect, it, vi } from 'vitest';

const guardado = new Map<string, unknown>();
const escritos: string[] = [];
vi.mock('@vercel/functions', () => ({
	waitUntil: () => {},
	getCache: () => ({
		get: async (k: string) => guardado.get(k),
		set: async (k: string, v: unknown) => {
			guardado.set(k, structuredClone(v));
			escritos.push(k);
		},
		delete: async (k: string) => guardado.delete(k)
	})
}));

/** Cada servidor de Vercel tiene su propia memoria. */
async function servidor() {
	vi.resetModules();
	return import('./server/copia');
}
const lectura = (en: number, stock: number, precio = 100) => ({
	en,
	filas: [{ id: 1, precio, stock }],
	cats: [{ id: 'a' }]
});
const contenidos = () => escritos.filter((k) => !k.endsWith(':marca')).length;

beforeEach(() => {
	guardado.clear();
	escritos.length = 0;
});

describe('copia compartida entre servidores', () => {
	it('otro servidor lee lo último y el contenido se escribe una sola vez', async () => {
		const [a, b] = [await servidor(), await servidor()];
		await a.guardarCopia(lectura(1, 5));
		expect(await b.leerCopia()).toEqual(lectura(1, 5));
		await a.guardarCopia(lectura(2, 4));
		await b.guardarCopia(lectura(3, 3));
		expect(await a.leerCopia()).toEqual(lectura(3, 3));
		expect(await (await servidor()).leerCopia()).toEqual(lectura(3, 3));
		expect(contenidos()).toBe(1);
	});

	it('un cambio de precio llega a todos', async () => {
		const [a, b] = [await servidor(), await servidor()];
		await a.guardarCopia(lectura(1, 5));
		await b.leerCopia();
		await a.guardarCopia(lectura(2, 5, 120));
		expect(await b.leerCopia()).toEqual(lectura(2, 5, 120));
		expect(contenidos()).toBe(2);
	});

	it('si Vercel descarta el contenido, se vuelve a escribir', async () => {
		await (await servidor()).guardarCopia(lectura(1, 5));
		for (const k of guardado.keys()) if (!k.endsWith(':marca')) guardado.delete(k);
		const b = await servidor();
		expect(await b.leerCopia()).toBeNull();
		await b.guardarCopia(lectura(2, 5));
		expect(await (await servidor()).leerCopia()).toEqual(lectura(2, 5));
	});
});
