// @ts-ignore: vitest no está instalado en este repo; las pruebas se corren con el de HL.
import { describe, expect, it } from 'vitest';
import { chica, chicaDeGrande, grande, original } from './foto';

const ALMACEN = 'https://abc.supabase.co/storage/v1/object/public/tienda/';
const FOTO = `${ALMACEN}publicaciones/1/ml-1%20a.jpg`;

describe('las copias de una foto', () => {
	it('se piden al dominio de la tienda', () => {
		expect(chica(FOTO)).toBe('/fotos/chicas/publicaciones/1/ml-1%20a.jpg.avif');
		expect(grande(FOTO)).toBe('/fotos/grandes/publicaciones/1/ml-1%20a.jpg.avif');
	});

	it('de una copia se vuelve a la original, en el almacenamiento', () => {
		expect(original(chica(FOTO))).toBe(FOTO);
		expect(original(grande(FOTO))).toBe(FOTO);
		expect(original(FOTO)).toBe(FOTO);
	});

	it('la miniatura de una grande es su chica', () => {
		expect(chicaDeGrande(grande(FOTO))).toBe(chica(FOTO));
		expect(chicaDeGrande(FOTO)).toBe(FOTO);
	});

	it('lo que no es del almacenamiento queda igual', () => {
		expect(chica('/img/demo/taladro-1.svg')).toBe('/img/demo/taladro-1.svg');
		expect(original('/img/demo/taladro-1.svg')).toBe('/img/demo/taladro-1.svg');
	});
});
